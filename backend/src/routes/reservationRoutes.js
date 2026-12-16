// Reservation & Waitlist routes
const express = require('express');
const router = express.Router();
const { BookModel, StudentModel, ReservationModel, WaitlistModel, NotificationModel, runTransaction } = require('../models/database');
const waitlistService = require('../services/waitlistService');
const { requireAuth } = require('../middleware/auth');

// POST /api/reservations — reserve a book (authenticated owner or librarian)
router.post('/', requireAuth, (req, res) => {
  try {
    const studentId = req.body.studentId || req.user.id;
    const { bookId } = req.body;
    if (!studentId || !bookId) {
      return res.status(400).json({ error: 'studentId and bookId are required' });
    }
    if (req.user.id !== studentId && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: Cannot reserve for another student' });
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

// GET /api/reservations/student/:studentId — student's reservations (owner or librarian)
router.get('/student/:studentId', requireAuth, (req, res) => {
  try {
    if (req.user.id !== req.params.studentId && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: Cannot view another student reservations' });
    }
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

// DELETE /api/reservations/:id — cancel reservation (owner or librarian)
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const reservation = ReservationModel.findById(req.params.id);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found' });
    if (reservation.studentId !== req.user.id && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: Cannot cancel another student reservation' });
    }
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

// DELETE /api/reservations/waitlist/:bookId/:studentId — leave waitlist (owner or librarian)
router.delete('/waitlist/:bookId/:studentId', requireAuth, (req, res) => {
  try {
    const { bookId, studentId } = req.params;
    if (req.user.id !== studentId && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: Cannot remove another student from waitlist' });
    }
    const result = waitlistService.leaveWaitlist(bookId, studentId);
    res.json({ message: 'Removed from waitlist', ...result });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/reservations/waitlist/:id/claim — claim an active waitlist offer (verified identity)
router.post('/waitlist/:id/claim', requireAuth, (req, res) => {
  try {
    const result = waitlistService.claimOffer(req.params.id, req.user.id);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/reservations/waitlist/:id/decline — decline an active waitlist offer (verified identity)
router.post('/waitlist/:id/decline', requireAuth, (req, res) => {
  try {
    const result = waitlistService.declineOffer(req.params.id, req.user.id);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/reservations/notifications/:studentId — student's waitlist notifications & active offers (owner or librarian)
router.get('/notifications/:studentId', requireAuth, (req, res) => {
  try {
    if (req.user.id !== req.params.studentId && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: Cannot view another student notifications' });
    }
    waitlistService.processExpiredOffers();
    const notifications = NotificationModel.findForStudent(req.params.studentId);
    const waitlistEntries = WaitlistModel.getForStudent(req.params.studentId);
    res.json({ notifications, waitlistEntries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
