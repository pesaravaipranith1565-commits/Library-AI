// SQLite database layer using Node.js built-in node:sqlite (DatabaseSync)
// Provides transactional persistence for books, students, reservations, waitlists,
// notifications, reading plans, and chat history.

const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !password) return false;
  const [salt, key] = String(storedHash).split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const DEFAULT_DB_PATH = process.env.SQLITE_DB_PATH || path.join(__dirname, '../data/library.sqlite');
const LEGACY_JSON_PATH = path.join(__dirname, '../data/db.json');

let db = null;
let clockFn = () => new Date();

function setClock(fn) {
  clockFn = typeof fn === 'function' ? fn : () => new Date();
}

function getNow() {
  return clockFn();
}

function getNowISO() {
  return getNow().toISOString();
}

function safeJsonParse(str, fallback) {
  if (str === null || str === undefined) return fallback;
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function initDatabase(dbPath = DEFAULT_DB_PATH) {
  if (db) {
    try { db.close(); } catch {}
  }
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT,
      workId TEXT,
      subject TEXT NOT NULL,
      category TEXT,
      description TEXT,
      tags TEXT DEFAULT '[]',
      totalCopies INTEGER NOT NULL DEFAULT 1,
      availableCopies INTEGER NOT NULL DEFAULT 1,
      borrowedCount INTEGER NOT NULL DEFAULT 0,
      reservationCount INTEGER NOT NULL DEFAULT 0,
      year INTEGER,
      edition TEXT,
      level TEXT,
      rating REAL,
      formats TEXT DEFAULT '[]',
      chapters TEXT DEFAULT '[]',
      exercisesInfo TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT,
      studentId TEXT,
      role TEXT NOT NULL DEFAULT 'student',
      major TEXT,
      year INTEGER DEFAULT 1,
      currentCourses TEXT DEFAULT '[]',
      interests TEXT DEFAULT '[]',
      readingHistory TEXT DEFAULT '[]',
      reservedBooks TEXT DEFAULT '[]',
      preferences TEXT DEFAULT '{}',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      bookId TEXT NOT NULL,
      bookTitle TEXT,
      studentName TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      reservedAt TEXT NOT NULL,
      dueDate TEXT NOT NULL,
      returnedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS waitlists (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      bookId TEXT NOT NULL,
      studentName TEXT,
      bookTitle TEXT,
      status TEXT NOT NULL DEFAULT 'waiting',
      joinedAt TEXT NOT NULL,
      position INTEGER,
      offerExpiresAt TEXT,
      offeredAt TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      type TEXT NOT NULL,
      bookId TEXT NOT NULL,
      waitlistId TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      createdAt TEXT NOT NULL,
      expiresAt TEXT
    );

    CREATE TABLE IF NOT EXISTS reading_plans (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      title TEXT NOT NULL,
      course TEXT,
      semester TEXT,
      rawSyllabus TEXT,
      items TEXT DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
  `);

  // Safe schema migration for existing SQLite databases missing passwordHash
  const studentCols = db.prepare('PRAGMA table_info(students)').all();
  if (!studentCols.some(c => c.name === 'passwordHash')) {
    db.exec('ALTER TABLE students ADD COLUMN passwordHash TEXT;');
    const existingRows = db.prepare('SELECT id FROM students WHERE passwordHash IS NULL').all();
    const updateStmt = db.prepare('UPDATE students SET passwordHash = ? WHERE id = ?');
    for (const row of existingRows) {
      updateStmt.run(hashPassword('demo1234'), row.id);
    }
  }

  return db;
}

function getDb() {
  if (!db) {
    initDatabase();
    importLegacyJsonIfNeeded();
  }
  return db;
}

function runTransaction(fn) {
  const conn = getDb();
  conn.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(conn);
    conn.exec('COMMIT;');
    return result;
  } catch (err) {
    try { conn.exec('ROLLBACK;'); } catch {}
    throw err;
  }
}

function importLegacyJsonIfNeeded(jsonPath = LEGACY_JSON_PATH) {
  const conn = getDb();
  const countRow = conn.prepare('SELECT COUNT(*) as cnt FROM books').get();
  if (countRow && countRow.cnt > 0) return false;
  if (!fs.existsSync(jsonPath)) return false;

  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const data = safeJsonParse(raw, null);
  if (!data) return false;

  runTransaction(() => {
    const insertBook = conn.prepare(`
      INSERT OR IGNORE INTO books (id, title, author, isbn, workId, subject, category, description, tags, totalCopies, availableCopies, borrowedCount, reservationCount, year, edition, level, rating, formats, chapters, exercisesInfo, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of (data.books || [])) {
      insertBook.run(
        b.id || uuidv4(),
        b.title,
        b.author,
        b.isbn || null,
        b.workId || null,
        b.subject || 'General',
        b.category || null,
        b.description || null,
        JSON.stringify(b.tags || []),
        b.totalCopies ?? 1,
        b.availableCopies ?? b.totalCopies ?? 1,
        b.borrowedCount ?? 0,
        b.reservationCount ?? 0,
        b.year ?? null,
        b.edition ?? null,
        b.level ?? null,
        b.rating ?? null,
        JSON.stringify(b.formats || [{ format: 'standard_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Standard print edition' } }]),
        JSON.stringify(b.chapters || []),
        b.exercisesInfo || null,
        b.createdAt || getNowISO()
      );
    }

    const insertStudent = conn.prepare(`
      INSERT OR IGNORE INTO students (id, name, email, studentId, role, major, year, currentCourses, interests, readingHistory, reservedBooks, preferences, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of (data.students || [])) {
      insertStudent.run(
        s.id || uuidv4(),
        s.name,
        s.email,
        s.studentId || null,
        s.role || 'student',
        s.major || null,
        s.year ?? 1,
        JSON.stringify(s.currentCourses || []),
        JSON.stringify(s.interests || []),
        JSON.stringify(s.readingHistory || []),
        JSON.stringify(s.reservedBooks || []),
        JSON.stringify(s.preferences || { preferredFormats: [], strictFormatFilter: false, accessibilityNeeds: [] }),
        s.createdAt || getNowISO()
      );
    }

    const insertRes = conn.prepare(`
      INSERT OR IGNORE INTO reservations (id, studentId, bookId, bookTitle, studentName, status, reservedAt, dueDate, returnedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of (data.reservations || [])) {
      insertRes.run(
        r.id || uuidv4(),
        r.studentId,
        r.bookId,
        r.bookTitle || null,
        r.studentName || null,
        r.status || 'active',
        r.reservedAt || getNowISO(),
        r.dueDate || getNowISO(),
        r.returnedAt || null
      );
    }

    const insertWait = conn.prepare(`
      INSERT OR IGNORE INTO waitlists (id, studentId, bookId, studentName, bookTitle, status, joinedAt, position, offerExpiresAt, offeredAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const w of (data.waitlists || [])) {
      insertWait.run(
        w.id || uuidv4(),
        w.studentId,
        w.bookId,
        w.studentName || null,
        w.bookTitle || null,
        w.status || 'waiting',
        w.joinedAt || getNowISO(),
        w.position ?? null,
        w.offerExpiresAt || null,
        w.offeredAt || null
      );
    }
  });
  return true;
}

function hydrateBook(row) {
  if (!row) return null;
  return {
    ...row,
    tags: safeJsonParse(row.tags, []),
    formats: safeJsonParse(row.formats, []),
    chapters: safeJsonParse(row.chapters, []),
  };
}

function hydrateStudent(row, includeAuth = false) {
  if (!row) return null;
  const hydrated = {
    ...row,
    currentCourses: safeJsonParse(row.currentCourses, []),
    interests: safeJsonParse(row.interests, []),
    readingHistory: safeJsonParse(row.readingHistory, []),
    reservedBooks: safeJsonParse(row.reservedBooks, []),
    preferences: safeJsonParse(row.preferences, { preferredFormats: [], strictFormatFilter: false, accessibilityNeeds: [] }),
  };
  if (!includeAuth) {
    delete hydrated.passwordHash;
  }
  return hydrated;
}

function hydratePlan(row) {
  if (!row) return null;
  return {
    ...row,
    items: safeJsonParse(row.items, []),
  };
}

// ─── BOOK OPERATIONS ──────────────────────────────────────────────────────────

const BookModel = {
  findAll(filters = {}) {
    const conn = getDb();
    let books = conn.prepare('SELECT * FROM books').all().map(hydrateBook);

    if (filters.subject) {
      const sub = filters.subject.toLowerCase();
      books = books.filter(b => (b.subject || '').toLowerCase().includes(sub));
    }
    if (filters.available) {
      books = books.filter(b => b.availableCopies > 0);
    }
    if (filters.format) {
      const fmt = filters.format.toLowerCase();
      books = books.filter(b => (b.formats || []).some(f => (f.format || '').toLowerCase() === fmt));
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      books = books.filter(b =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.subject || '').toLowerCase().includes(q) ||
        (b.tags || []).some(t => t.toLowerCase().includes(q)) ||
        (b.description || '').toLowerCase().includes(q)
      );
    }
    return books;
  },

  findById(id) {
    const conn = getDb();
    return hydrateBook(conn.prepare('SELECT * FROM books WHERE id = ?').get(id));
  },

  findByISBN(isbn) {
    const conn = getDb();
    return hydrateBook(conn.prepare('SELECT * FROM books WHERE isbn = ?').get(isbn));
  },

  create(bookData) {
    const conn = getDb();
    const id = bookData.id || uuidv4();
    const totalCopies = bookData.totalCopies ?? 1;
    const availableCopies = bookData.availableCopies ?? totalCopies;
    const formats = bookData.formats || [
      {
        format: 'standard_print',
        accessibility: {
          screenReaderFriendly: false,
          hasAltText: null,
          adjustableText: false,
          audioNarration: false,
          captionsOrTranscript: null,
          notes: 'Standard print copy',
        },
      },
    ];
    const createdAt = bookData.createdAt || getNowISO();
    conn.prepare(`
      INSERT INTO books (id, title, author, isbn, workId, subject, category, description, tags, totalCopies, availableCopies, borrowedCount, reservationCount, year, edition, level, rating, formats, chapters, exercisesInfo, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      bookData.title,
      bookData.author,
      bookData.isbn || null,
      bookData.workId || null,
      bookData.subject,
      bookData.category || null,
      bookData.description || null,
      JSON.stringify(bookData.tags || []),
      totalCopies,
      availableCopies,
      bookData.borrowedCount ?? 0,
      bookData.reservationCount ?? 0,
      bookData.year ?? null,
      bookData.edition ?? null,
      bookData.level ?? null,
      bookData.rating ?? null,
      JSON.stringify(formats),
      JSON.stringify(bookData.chapters || []),
      bookData.exercisesInfo || null,
      createdAt
    );
    return this.findById(id);
  },

  update(id, updates) {
    const conn = getDb();
    const existing = this.findById(id);
    if (!existing) return null;
    const merged = { ...existing, ...updates };
    conn.prepare(`
      UPDATE books SET
        title = ?, author = ?, isbn = ?, workId = ?, subject = ?, category = ?,
        description = ?, tags = ?, totalCopies = ?, availableCopies = ?,
        borrowedCount = ?, reservationCount = ?, year = ?, edition = ?,
        level = ?, rating = ?, formats = ?, chapters = ?, exercisesInfo = ?
      WHERE id = ?
    `).run(
      merged.title,
      merged.author,
      merged.isbn || null,
      merged.workId || null,
      merged.subject,
      merged.category || null,
      merged.description || null,
      JSON.stringify(merged.tags || []),
      merged.totalCopies,
      merged.availableCopies,
      merged.borrowedCount ?? 0,
      merged.reservationCount ?? 0,
      merged.year ?? null,
      merged.edition ?? null,
      merged.level ?? null,
      merged.rating ?? null,
      JSON.stringify(merged.formats || []),
      JSON.stringify(merged.chapters || []),
      merged.exercisesInfo || null,
      id
    );
    return this.findById(id);
  },

  decrementAvailable(id) {
    const conn = getDb();
    const info = conn.prepare(`
      UPDATE books
      SET availableCopies = availableCopies - 1,
          borrowedCount = borrowedCount + 1
      WHERE id = ? AND availableCopies > 0
    `).run(id);
    return info.changes > 0;
  },

  incrementAvailable(id) {
    const conn = getDb();
    conn.prepare(`
      UPDATE books
      SET availableCopies = MIN(availableCopies + 1, totalCopies)
      WHERE id = ?
    `).run(id);
  },

  getPopular(limit = 10) {
    const conn = getDb();
    return conn.prepare('SELECT * FROM books ORDER BY borrowedCount DESC LIMIT ?').all(limit).map(hydrateBook);
  },

  searchSemantic(keywords = []) {
    const terms = keywords.map(k => String(k).toLowerCase()).filter(Boolean);
    const all = this.findAll();
    if (terms.length === 0) return all;

    return all
      .map(book => {
        let score = 0;
        const text = `${book.title} ${book.author} ${book.subject} ${book.category || ''} ${(book.tags || []).join(' ')} ${book.description || ''}`.toLowerCase();
        terms.forEach(term => {
          if (book.title.toLowerCase().includes(term)) score += 3;
          if ((book.subject || '').toLowerCase().includes(term)) score += 2;
          if ((book.tags || []).some(t => t.toLowerCase().includes(term))) score += 2;
          if (text.includes(term)) score += 1;
        });
        return { ...book, relevanceScore: score };
      })
      .filter(b => b.relevanceScore > 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  },
};

// ─── STUDENT OPERATIONS ───────────────────────────────────────────────────────

const StudentModel = {
  findAll() {
    const conn = getDb();
    return conn.prepare('SELECT * FROM students').all().map(hydrateStudent);
  },

  findById(id) {
    const conn = getDb();
    return hydrateStudent(conn.prepare('SELECT * FROM students WHERE id = ?').get(id));
  },

  findByEmail(email) {
    const conn = getDb();
    return hydrateStudent(conn.prepare('SELECT * FROM students WHERE LOWER(email) = LOWER(?)').get(email));
  },

  findByEmailWithAuth(email) {
    const conn = getDb();
    return hydrateStudent(conn.prepare('SELECT * FROM students WHERE LOWER(email) = LOWER(?)').get(email), true);
  },

  create(studentData) {
    const conn = getDb();
    const id = studentData.id || uuidv4();
    const createdAt = studentData.createdAt || getNowISO();
    const passwordHash = studentData.passwordHash || hashPassword(studentData.password || 'demo1234');
    conn.prepare(`
      INSERT INTO students (id, name, email, passwordHash, studentId, role, major, year, currentCourses, interests, readingHistory, reservedBooks, preferences, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      studentData.name,
      studentData.email,
      passwordHash,
      studentData.studentId || null,
      studentData.role || 'student',
      studentData.major || null,
      studentData.year ?? 1,
      JSON.stringify(studentData.currentCourses || []),
      JSON.stringify(studentData.interests || []),
      JSON.stringify(studentData.readingHistory || []),
      JSON.stringify(studentData.reservedBooks || []),
      JSON.stringify(studentData.preferences || { preferredFormats: [], strictFormatFilter: false, accessibilityNeeds: [] }),
      createdAt
    );
    return this.findById(id);
  },

  update(id, updates) {
    const conn = getDb();
    const existing = this.findById(id);
    if (!existing) return null;
    const merged = { ...existing, ...updates };
    conn.prepare(`
      UPDATE students SET
        name = ?, email = ?, studentId = ?, role = ?, major = ?, year = ?,
        currentCourses = ?, interests = ?, readingHistory = ?, reservedBooks = ?, preferences = ?
      WHERE id = ?
    `).run(
      merged.name,
      merged.email,
      merged.studentId || null,
      merged.role || 'student',
      merged.major || null,
      merged.year ?? 1,
      JSON.stringify(merged.currentCourses || []),
      JSON.stringify(merged.interests || []),
      JSON.stringify(merged.readingHistory || []),
      JSON.stringify(merged.reservedBooks || []),
      JSON.stringify(merged.preferences || {}),
      id
    );
    return this.findById(id);
  },

  addToReadingHistory(studentId, bookId) {
    const student = this.findById(studentId);
    if (!student) return;
    const history = student.readingHistory || [];
    if (!history.includes(bookId)) {
      history.unshift(bookId);
      this.update(studentId, { readingHistory: history.slice(0, 50) });
    }
  },
};

// ─── RESERVATION OPERATIONS ───────────────────────────────────────────────────

const ReservationModel = {
  findAll(filters = {}) {
    const conn = getDb();
    let list = conn.prepare('SELECT * FROM reservations').all();
    if (filters.studentId) list = list.filter(r => r.studentId === filters.studentId);
    if (filters.bookId) list = list.filter(r => r.bookId === filters.bookId);
    if (filters.status) list = list.filter(r => r.status === filters.status);
    return list;
  },

  findById(id) {
    const conn = getDb();
    return conn.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  },

  create({ studentId, bookId, bookTitle, studentName }) {
    const conn = getDb();
    const id = uuidv4();
    const now = getNow();
    const reservedAt = now.toISOString();
    const dueDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
    conn.prepare(`
      INSERT INTO reservations (id, studentId, bookId, bookTitle, studentName, status, reservedAt, dueDate)
      VALUES (?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(id, studentId, bookId, bookTitle || null, studentName || null, reservedAt, dueDate);
    return this.findById(id);
  },

  cancel(id) {
    const conn = getDb();
    conn.prepare(`UPDATE reservations SET status = 'cancelled', returnedAt = ? WHERE id = ?`).run(getNowISO(), id);
    return this.findById(id);
  },

  getActiveForStudent(studentId) {
    return this.findAll({ studentId, status: 'active' });
  },
};

// ─── WAITLIST OPERATIONS ──────────────────────────────────────────────────────

const WaitlistModel = {
  findAll(filters = {}) {
    const conn = getDb();
    let list = conn.prepare('SELECT * FROM waitlists ORDER BY joinedAt ASC').all();
    if (filters.bookId) list = list.filter(w => w.bookId === filters.bookId);
    if (filters.studentId) list = list.filter(w => w.studentId === filters.studentId);
    if (filters.status) list = list.filter(w => w.status === filters.status);
    return list;
  },

  findById(id) {
    const conn = getDb();
    return conn.prepare('SELECT * FROM waitlists WHERE id = ?').get(id);
  },

  add({ studentId, bookId, studentName, bookTitle }) {
    const conn = getDb();
    const existing = conn.prepare(
      `SELECT * FROM waitlists WHERE studentId = ? AND bookId = ? AND status IN ('waiting', 'offered')`
    ).get(studentId, bookId);
    if (existing) return existing;

    const queue = conn.prepare(
      `SELECT * FROM waitlists WHERE bookId = ? AND status IN ('waiting', 'offered') ORDER BY joinedAt ASC`
    ).all(bookId);

    const id = uuidv4();
    const joinedAt = getNowISO();
    const position = queue.length + 1;
    conn.prepare(`
      INSERT INTO waitlists (id, studentId, bookId, studentName, bookTitle, status, joinedAt, position)
      VALUES (?, ?, ?, ?, ?, 'waiting', ?, ?)
    `).run(id, studentId, bookId, studentName || null, bookTitle || null, joinedAt, position);
    return this.findById(id);
  },

  getForBook(bookId) {
    const conn = getDb();
    return conn.prepare(
      `SELECT * FROM waitlists WHERE bookId = ? AND status IN ('waiting', 'offered') ORDER BY joinedAt ASC`
    ).all(bookId);
  },

  getForStudent(studentId) {
    const conn = getDb();
    return conn.prepare(
      `SELECT * FROM waitlists WHERE studentId = ? AND status IN ('waiting', 'offered') ORDER BY joinedAt ASC`
    ).all(studentId);
  },

  remove(id) {
    const conn = getDb();
    conn.prepare(`UPDATE waitlists SET status = 'cancelled' WHERE id = ?`).run(id);
  },
};

// ─── NOTIFICATION OPERATIONS ──────────────────────────────────────────────────

const NotificationModel = {
  findForStudent(studentId) {
    const conn = getDb();
    return conn.prepare('SELECT * FROM notifications WHERE studentId = ? ORDER BY createdAt DESC').all(studentId);
  },

  create({ studentId, type, bookId, waitlistId, title, message, expiresAt }) {
    const conn = getDb();
    const id = uuidv4();
    conn.prepare(`
      INSERT INTO notifications (id, studentId, type, bookId, waitlistId, title, message, status, createdAt, expiresAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'unread', ?, ?)
    `).run(id, studentId, type, bookId, waitlistId, title, message, getNowISO(), expiresAt || null);
    return conn.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  },

  markStatusByWaitlist(waitlistId, status) {
    const conn = getDb();
    conn.prepare('UPDATE notifications SET status = ? WHERE waitlistId = ?').run(status, waitlistId);
  },

  markRead(id, studentId) {
    const conn = getDb();
    conn.prepare(`UPDATE notifications SET status = 'read' WHERE id = ? AND studentId = ? AND status = 'unread'`).run(id, studentId);
  },
};

// ─── READING PLAN OPERATIONS ──────────────────────────────────────────────────

const ReadingPlanModel = {
  findAll() {
    const conn = getDb();
    return conn.prepare('SELECT * FROM reading_plans ORDER BY updatedAt DESC').all().map(hydratePlan);
  },

  findByStudent(studentId) {
    const conn = getDb();
    return conn.prepare('SELECT * FROM reading_plans WHERE studentId = ? ORDER BY updatedAt DESC').all(studentId).map(hydratePlan);
  },

  findById(id) {
    const conn = getDb();
    return hydratePlan(conn.prepare('SELECT * FROM reading_plans WHERE id = ?').get(id));
  },

  create({ studentId, title, course, semester, rawSyllabus, items }) {
    const conn = getDb();
    const id = uuidv4();
    const now = getNowISO();
    conn.prepare(`
      INSERT INTO reading_plans (id, studentId, title, course, semester, rawSyllabus, items, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, studentId, title, course || null, semester || null, rawSyllabus || '', JSON.stringify(items || []), now, now);
    return this.findById(id);
  },

  update(id, updates) {
    const conn = getDb();
    const existing = this.findById(id);
    if (!existing) return null;
    const merged = { ...existing, ...updates, updatedAt: getNowISO() };
    conn.prepare(`
      UPDATE reading_plans SET title = ?, course = ?, semester = ?, rawSyllabus = ?, items = ?, updatedAt = ?
      WHERE id = ?
    `).run(
      merged.title,
      merged.course || null,
      merged.semester || null,
      merged.rawSyllabus || '',
      JSON.stringify(merged.items || []),
      merged.updatedAt,
      id
    );
    return this.findById(id);
  },

  delete(id) {
    const conn = getDb();
    conn.prepare('DELETE FROM reading_plans WHERE id = ?').run(id);
  },
};

// ─── CHAT HISTORY ─────────────────────────────────────────────────────────────

const ChatModel = {
  getHistory(studentId, limit = 20) {
    const conn = getDb();
    const rows = conn.prepare(
      'SELECT * FROM chat_history WHERE studentId = ? ORDER BY timestamp DESC LIMIT ?'
    ).all(studentId, limit);
    return rows.reverse();
  },

  save(studentId, role, content) {
    const conn = getDb();
    const id = uuidv4();
    const timestamp = getNowISO();
    conn.prepare(
      'INSERT INTO chat_history (id, studentId, role, content, timestamp) VALUES (?, ?, ?, ?, ?)'
    ).run(id, studentId, role, content, timestamp);
    return { id, studentId, role, content, timestamp };
  },
};

module.exports = {
  initDatabase,
  getDb,
  runTransaction,
  importLegacyJsonIfNeeded,
  setClock,
  getNow,
  getNowISO,
  hashPassword,
  verifyPassword,
  BookModel,
  StudentModel,
  ReservationModel,
  WaitlistModel,
  NotificationModel,
  ReadingPlanModel,
  ChatModel,
};
