const {
  getDb,
  runTransaction,
  getNow,
  BookModel,
  StudentModel,
  ReservationModel,
  WaitlistModel,
  NotificationModel,
} = require('../models/database');

const DEFAULT_OFFER_WINDOW_MS = parseInt(process.env.WAITLIST_OFFER_WINDOW_MS || String(24 * 60 * 60 * 1000), 10);

function advanceOfferInTx(conn, bookId, now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  const book = BookModel.findById(bookId);
  if (!book || book.availableCopies <= 0) return null;

  const nextWaiting = conn.prepare(
    `SELECT * FROM waitlists WHERE bookId = ? AND status = 'waiting' ORDER BY joinedAt ASC LIMIT 1`
  ).get(bookId);

  if (!nextWaiting) {
    // No one left in queue; copy remains in general availability
    return null;
  }

  // Hold the copy so general reservations cannot take it
  const decremented = conn.prepare(
    `UPDATE books SET availableCopies = availableCopies - 1 WHERE id = ? AND availableCopies > 0`
  ).run(bookId);

  if (decremented.changes === 0) return null;

  const offeredAt = now.toISOString();
  const offerExpiresAt = new Date(now.getTime() + windowMs).toISOString();

  conn.prepare(
    `UPDATE waitlists SET status = 'offered', offeredAt = ?, offerExpiresAt = ? WHERE id = ?`
  ).run(offeredAt, offerExpiresAt, nextWaiting.id);

  NotificationModel.create({
    studentId: nextWaiting.studentId,
    type: 'waitlist_offer',
    bookId,
    waitlistId: nextWaiting.id,
    title: `Copy available: ${book.title}`,
    message: `A copy of "${book.title}" is being held for you until ${offerExpiresAt}. Claim or decline your offer before it expires.`,
    expiresAt: offerExpiresAt,
  });

  return WaitlistModel.findById(nextWaiting.id);
}

function processExpiredOffers(now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  const nowIso = now.toISOString();
  return runTransaction((conn) => {
    const expired = conn.prepare(
      `SELECT * FROM waitlists WHERE status = 'offered' AND offerExpiresAt IS NOT NULL AND offerExpiresAt <= ?`
    ).all(nowIso);

    const results = [];
    for (const entry of expired) {
      conn.prepare(`UPDATE waitlists SET status = 'expired' WHERE id = ? AND status = 'offered'`).run(entry.id);
      NotificationModel.markStatusByWaitlist(entry.id, 'expired');
      // Release the held copy back to the pool, then advance to next student
      BookModel.incrementAvailable(entry.bookId);
      const nextOffer = advanceOfferInTx(conn, entry.bookId, now, windowMs);
      results.push({ expiredId: entry.id, bookId: entry.bookId, nextOffer });
    }
    return results;
  });
}

function releaseCopyAndOffer(bookId, now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  processExpiredOffers(now, windowMs);
  return runTransaction((conn) => {
    BookModel.incrementAvailable(bookId);
    const offer = advanceOfferInTx(conn, bookId, now, windowMs);
    return {
      offer,
      book: BookModel.findById(bookId),
    };
  });
}

function claimOffer(waitlistId, studentId, now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  processExpiredOffers(now, windowMs);
  return runTransaction((conn) => {
    const entry = WaitlistModel.findById(waitlistId);
    if (!entry) {
      const err = new Error('Waitlist entry not found');
      err.status = 404;
      throw err;
    }
    if (entry.studentId !== studentId) {
      const err = new Error('Forbidden: You do not own this waitlist offer');
      err.status = 403;
      throw err;
    }
    if (entry.status === 'claimed') {
      const existingRes = ReservationModel.findAll({ studentId, bookId: entry.bookId, status: 'active' })[0];
      return { alreadyClaimed: true, reservation: existingRes, waitlist: entry };
    }
    if (entry.status !== 'offered') {
      const err = new Error(`Offer is no longer active (status: ${entry.status})`);
      err.status = 409;
      throw err;
    }

    const book = BookModel.findById(entry.bookId);
    const student = StudentModel.findById(studentId);
    if (!book || !student) {
      const err = new Error('Book or student not found');
      err.status = 404;
      throw err;
    }

    // Mark waitlist claimed
    const updated = conn.prepare(
      `UPDATE waitlists SET status = 'claimed' WHERE id = ? AND status = 'offered'`
    ).run(waitlistId);
    if (updated.changes === 0) {
      const err = new Error('Offer could not be claimed');
      err.status = 409;
      throw err;
    }

    // Increment borrowedCount (availableCopies was already held when offered)
    conn.prepare(`UPDATE books SET borrowedCount = borrowedCount + 1 WHERE id = ?`).run(book.id);

    const reservation = ReservationModel.create({
      studentId,
      bookId: book.id,
      bookTitle: book.title,
      studentName: student.name,
    });

    const reservedBooks = [...(student.reservedBooks || []), book.id];
    StudentModel.update(studentId, { reservedBooks });
    StudentModel.addToReadingHistory(studentId, book.id);
    NotificationModel.markStatusByWaitlist(waitlistId, 'actioned');

    return {
      alreadyClaimed: false,
      reservation,
      waitlist: WaitlistModel.findById(waitlistId),
      book: BookModel.findById(book.id),
    };
  });
}

function declineOffer(waitlistId, studentId, now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  processExpiredOffers(now, windowMs);
  return runTransaction((conn) => {
    const entry = WaitlistModel.findById(waitlistId);
    if (!entry) {
      const err = new Error('Waitlist entry not found');
      err.status = 404;
      throw err;
    }
    if (entry.studentId !== studentId) {
      const err = new Error('Forbidden: You do not own this waitlist offer');
      err.status = 403;
      throw err;
    }
    if (entry.status !== 'offered') {
      const err = new Error(`Offer is not active (status: ${entry.status})`);
      err.status = 409;
      throw err;
    }

    conn.prepare(`UPDATE waitlists SET status = 'declined' WHERE id = ?`).run(waitlistId);
    NotificationModel.markStatusByWaitlist(waitlistId, 'actioned');
    BookModel.incrementAvailable(entry.bookId);

    const nextOffer = advanceOfferInTx(conn, entry.bookId, now, windowMs);
    return {
      declined: true,
      nextOffer,
      book: BookModel.findById(entry.bookId),
    };
  });
}

function leaveWaitlist(bookId, studentId, now = getNow(), windowMs = DEFAULT_OFFER_WINDOW_MS) {
  processExpiredOffers(now, windowMs);
  return runTransaction((conn) => {
    const entry = conn.prepare(
      `SELECT * FROM waitlists WHERE bookId = ? AND studentId = ? AND status IN ('waiting', 'offered')`
    ).get(bookId, studentId);

    if (!entry) {
      const err = new Error('You are not on the waitlist for this book');
      err.status = 404;
      throw err;
    }

    const wasOffered = entry.status === 'offered';
    conn.prepare(`UPDATE waitlists SET status = 'cancelled' WHERE id = ?`).run(entry.id);

    let nextOffer = null;
    if (wasOffered) {
      NotificationModel.markStatusByWaitlist(entry.id, 'actioned');
      BookModel.incrementAvailable(bookId);
      nextOffer = advanceOfferInTx(conn, bookId, now, windowMs);
    }

    return {
      removed: true,
      wasOffered,
      nextOffer,
      book: BookModel.findById(bookId),
    };
  });
}

module.exports = {
  DEFAULT_OFFER_WINDOW_MS,
  processExpiredOffers,
  releaseCopyAndOffer,
  claimOffer,
  declineOffer,
  leaveWaitlist,
};
