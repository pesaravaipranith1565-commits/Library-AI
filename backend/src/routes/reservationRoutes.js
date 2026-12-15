// Reservation & Waitlist routes
const express = require('express');
const router = express.Router();
const { BookModel, StudentModel, ReservationModel, WaitlistModel, NotificationModel, runTransaction } = require('../models/database');
const waitlistService = require('../services/waitlistService');

// POST /api/reservations — reserve a book
router.post('/', (req, res) => {
  try {
    const { studentId, bookId } = req.body;
    if (!studentId || !bookId) {
      return res.status(400).json({ error: 'studentId and bookId are required' });
    }

    const student = StudentModel.findById(studentId);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const book = BookModel.findById(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    // Check if already reserved
    const existing = ReservationModel.findAll({ studentId, bookId, status: 'active' });
    if (existing.length > 0) {
      return res.status(409).json({ error: 'You already have an active reservation for this book' });
    }

    if (book.availableCopies <= 0) {
      return res.status(409).json({
        error: 'No copies available. Would you like to join the waitlist?',
        canWaitlist: true,
        bookId: book.id,
      });
    }

    // Decrement available copies
    const success = BookModel.decrementAvailable(bookId);
    if (!success) {
      return res.status(409).json({ error: 'Book became unavailable, please try again' });
    }

    const reservation = ReservationModel.create({ studentId, bookId, bookTitle: book.title, studentName: student.name });

    // Update student's reservedBooks
    const reservedBooks = [...(student.reservedBooks || []), bookId];
    StudentModel.update(studentId, { reservedBooks });
    StudentModel.addToReadingHistory(studentId, bookId);

    res.status(201).json({
      message: `"${book.title}" reserved successfully!`,
      reservation,
      dueDate: reservation.dueDate,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reservations/student/:studentId — student's reservations
router.get('/student/:studentId', (req, res) => {
  try {
    const reservations = ReservationModel.findAll({ studentId: req.params.studentId });
    const enriched = reservations.map(r => ({
      ...r,
      book: BookModel.findById(r.bookId),
    }));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/reservations/:id — cancel reservation
router.delete('/:id', (req, res) => {
  try {
    const reservation = ReservationModel.findById(req.params.id);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found' });
    if (reservation.status === 'cancelled') {
      return res.status(400).json({ error: 'Reservation is already cancelled' });
    }

    ReservationModel.cancel(req.params.id);
    const releaseResult = waitlistService.releaseCopyAndOffer(reservation.bookId);

    let waitlistNotice = null;
    if (releaseResult.offer) {
      waitlistNotice = `${releaseResult.offer.studentName || 'Next student'} has been sent a 24-hour waitlist offer.`;
    }

    res.json({
      message: 'Reservation cancelled',
      ...(waitlistNotice && { waitlistNotice }),
      offer: releaseResult.offer || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reservations/waitlist — join waitlist
router.post('/waitlist', (req, res) => {
  try {
    const { studentId, bookId } = req.body;
    if (!studentId || !bookId) {
      return res.status(400).json({ error: 'studentId and bookId are required' });
    }

    const student = StudentModel.findById(studentId);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const book = BookModel.findById(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    if (book.availableCopies > 0) {
      return res.status(400).json({ error: 'Book is currently available — you can reserve it directly' });
    }

    const existing = WaitlistModel.getForBook(bookId).find(w => w.studentId === studentId);
    if (existing) {
      return res.status(409).json({ error: `You are already on the waitlist at position #${existing.position}` });
    }

    const entry = WaitlistModel.add({ studentId, bookId, studentName: student.name, bookTitle: book.title });
    const waitlistSize = WaitlistModel.getForBook(bookId).length;
    const estimatedWait = waitlistSize * 14; // ~14 days per person

    res.status(201).json({
      message: `Added to waitlist for "${book.title}"`,
      position: entry.position,
      estimatedWaitDays: estimatedWait,
      entry,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reservations/waitlist/:bookId — book's waitlist
router.get('/waitlist/:bookId', (req, res) => {
  try {
    const book = BookModel.findById(req.params.bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const waitlist = WaitlistModel.getForBook(req.params.bookId);
    res.json({ book: book.title, waitlistSize: waitlist.length, waitlist });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/reservations/waitlist/:bookId/:studentId — leave waitlist
router.delete('/waitlist/:bookId/:studentId', (req, res) => {
  try {
    const { bookId, studentId } = req.params;
    const entry = WaitlistModel.getForBook(bookId).find(w => w.studentId === studentId);
    if (!entry) {
      return res.status(404).json({ error: 'You are not on the waitlist for this book' });
    }
    WaitlistModel.remove(entry.id);
    res.json({ message: 'Removed from waitlist' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reservations/waitlist/:id/claim — claim an active waitlist offer
router.post('/waitlist/:id/claim', (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return res.status(400).json({ error: 'studentId is required' });
    const result = waitlistService.claimOffer(req.params.id, studentId);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/reservations/waitlist/:id/decline — decline an active waitlist offer
router.post('/waitlist/:id/decline', (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return res.status(400).json({ error: 'studentId is required' });
    const result = waitlistService.declineOffer(req.params.id, studentId);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/reservations/notifications/:studentId — student's waitlist notifications & active offers
router.get('/notifications/:studentId', (req, res) => {
  try {
    waitlistService.processExpiredOffers();
    const notifications = NotificationModel.findForStudent(req.params.studentId);
    const waitlistEntries = WaitlistModel.getForStudent(req.params.studentId);
    res.json({ notifications, waitlistEntries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
