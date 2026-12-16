const express = require('express');
const router = express.Router();
const { BookModel, ReservationModel, WaitlistModel, ReadingPlanModel } = require('../models/database');
const { requireAuth, requireLibrarian } = require('../middleware/auth');

// All librarian routes require server-verified librarian role
router.use(requireAuth, requireLibrarian);

// GET /api/librarian/demand — aggregate demand by title (no student PII)
router.get('/demand', (req, res) => {
  try {
    const { subject, startDate, endDate } = req.query;
    const startMs = startDate ? Date.parse(startDate) : null;
    let endMs = null;
    if (endDate) {
      // Include the entire endDate day when YYYY-MM-DD is provided
      endMs = /^\d{4}-\d{2}-\d{2}$/.test(String(endDate))
        ? Date.parse(`${endDate}T23:59:59.999Z`)
        : Date.parse(endDate);
    }

    let books = BookModel.findAll();
    if (subject) {
      const subLower = subject.toLowerCase();
      books = books.filter(b => (b.subject || '').toLowerCase() === subLower);
    }

    const reservations = ReservationModel.findAll().filter(r => {
      const t = Date.parse(r.reservedAt);
      if (startMs && !Number.isNaN(startMs) && t < startMs) return false;
      if (endMs && !Number.isNaN(endMs) && t > endMs) return false;
      return true;
    });

    const waitlists = WaitlistModel.findAll().filter(w => w.status === 'waiting' || w.status === 'offered');
    const plans = ReadingPlanModel.findAll();

    const rows = books.map(book => {
      const activeWaitlistCount = waitlists.filter(w => w.bookId === book.id).length;
      const reservationActivityCount = reservations.filter(r => r.bookId === book.id).length;
      let readingPlanAssignments = 0;
      for (const plan of plans) {
        const planTime = Date.parse(plan.createdAt);
        if (startMs && !Number.isNaN(startMs) && planTime < startMs) continue;
        if (endMs && !Number.isNaN(endMs) && planTime > endMs) continue;
        const matched = (plan.items || []).filter(item => item.matchedBookId === book.id).length;
        readingPlanAssignments += matched;
      }

      const seededBorrowBaseline = book.borrowedCount || 0;
      const demandScore = activeWaitlistCount * 5 + readingPlanAssignments * 3 + reservationActivityCount * 2 + (book.availableCopies === 0 ? 4 : 0);

      let purchaseSuggestion = null;
      if (activeWaitlistCount > 0 || (book.availableCopies === 0 && readingPlanAssignments > 0)) {
        const recommendedCopies = Math.max(1, Math.ceil((activeWaitlistCount + readingPlanAssignments) / 2));
        purchaseSuggestion = {
          recommendedAdditionalCopies: recommendedCopies,
          reason: `${activeWaitlistCount} active waitlist, ${readingPlanAssignments} reading-plan assignments, ${reservationActivityCount} recent reservations (${book.availableCopies}/${book.totalCopies} available).`,
        };
      }

      return {
        bookId: book.id,
        title: book.title,
        author: book.author,
        edition: book.edition || 'Unknown',
        subject: book.subject,
        totalCopies: book.totalCopies,
        availableCopies: book.availableCopies,
        counts: {
          readingPlanAssignments,
          activeWaitlistCount,
          reservationActivityCount,
          seededBorrowBaseline,
        },
        demandScore,
        purchaseSuggestion,
      };
    });

    rows.sort((a, b) => b.demandScore - a.demandScore || b.counts.seededBorrowBaseline - a.counts.seededBorrowBaseline);

    res.json({
      totalTitles: rows.length,
      filters: { subject: subject || null, startDate: startDate || null, endDate: endDate || null },
      dataNotice: 'seededBorrowBaseline reflects seeded demo data; readingPlanAssignments, activeWaitlistCount, and reservationActivityCount reflect live database records.',
      titles: rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
