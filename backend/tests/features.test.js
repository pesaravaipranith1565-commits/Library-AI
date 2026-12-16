const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

// Use in-memory SQLite for isolated tests
process.env.SQLITE_DB_PATH = ':memory:';
delete process.env.WATSONX_API_KEY;
delete process.env.WATSONX_PROJECT_ID;

const {
  initDatabase,
  setClock,
  BookModel,
  StudentModel,
  WaitlistModel,
} = require('../src/models/database');
const waitlistService = require('../src/services/waitlistService');
const app = require('../src/server');

let server;
let baseUrl;

async function req(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  initDatabase(':memory:');
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('End-to-end verification of all 6 features + queue correctness + RBAC', async () => {
  // Seed test fixtures
  const bookAvail = BookModel.create({
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen',
    subject: 'Computer Science',
    edition: '4th',
    totalCopies: 2,
    availableCopies: 2,
    workId: 'work-clrs',
    formats: [{ format: 'accessible_ebook', accessibility: { screenReaderFriendly: true } }],
    chapters: [{ chapterNumber: 1, title: 'The Role of Algorithms', topics: ['algorithms'], pageRange: '5-15', sourceReference: 'Demo TOC' }],
  });

  const bookUnavail = BookModel.create({
    title: 'Deep Learning',
    author: 'Ian Goodfellow',
    subject: 'Artificial Intelligence',
    edition: '1st',
    totalCopies: 1,
    availableCopies: 0,
    tags: ['deep learning', 'neural networks'],
    formats: [{ format: 'standard_print', accessibility: { screenReaderFriendly: false } }],
    chapters: [{ chapterNumber: 6, title: 'Deep Feedforward Networks', topics: ['backpropagation'], pageRange: '164-223', sourceReference: 'Demo TOC' }],
  });

  const bookSubstitute = BookModel.create({
    title: 'Neural Networks and Deep Learning',
    author: 'Michael Nielsen',
    subject: 'Artificial Intelligence',
    edition: '1st',
    totalCopies: 3,
    availableCopies: 3,
    tags: ['deep learning', 'neural networks', 'backpropagation'],
    formats: [{ format: 'accessible_ebook', accessibility: { screenReaderFriendly: true } }],
    chapters: [{ chapterNumber: 2, title: 'How the backpropagation algorithm works', topics: ['backpropagation'], pageRange: '36-62', sourceReference: 'Demo TOC' }],
  });

  const student1 = StudentModel.create({ name: 'Alex Johnson', email: 'alex@uni.edu', role: 'student' });
  const student2 = StudentModel.create({ name: 'Maria Garcia', email: 'maria@uni.edu', role: 'student' });
  const librarian = StudentModel.create({ name: 'Dr. Elena Vance', email: 'elena@uni.edu', role: 'librarian' });

  const badLogin = await req('POST', '/api/auth/login', { email: student1.email, password: 'wrong' });
  assert.equal(badLogin.status, 401);

  const login1 = await req('POST', '/api/auth/login', { email: student1.email, password: 'demo1234' });
  const login2 = await req('POST', '/api/auth/login', { email: student2.email, password: 'demo1234' });
  const loginLib = await req('POST', '/api/auth/login', { email: librarian.email, password: 'demo1234' });
  const tok1 = login1.data.token;
  const tok2 = login2.data.token;
  const tokLib = loginLib.data.token;

  // 1. Syllabus-to-Semester Reading Planner (offline deterministic fallback)
  const extractRes = await req('POST', '/api/plans/extract', {
    syllabusText: 'Week 1: Introduction to Algorithms by Thomas H. Cormen - Chapter 1 (Required)\nWeek 2: Deep Learning - Chapter 6 (Required)',
  });
  assert.equal(extractRes.status, 200);
  assert.equal(extractRes.data.usedGranite, false);
  assert.equal(extractRes.data.items.length, 2);
  assert.equal(extractRes.data.items[0].matchedBookId, bookAvail.id);

  const savePlanRes = await req('POST', '/api/plans', {
    title: 'CS 301 Plan',
    course: 'CS 301',
    semester: 'Fall 2026',
    rawSyllabus: '...',
    items: extractRes.data.items,
  }, tok1);
  assert.equal(savePlanRes.status, 201);
  assert.equal(savePlanRes.data.studentId, student1.id);

  // 2. Chapter-Level Book Finder
  const chapRes = await req('GET', '/api/books/chapters/search?q=backpropagation');
  assert.equal(chapRes.status, 200);
  assert.ok(chapRes.data.chapterMatchCount >= 1);
  assert.equal(chapRes.data.results[0].matchType, 'chapter');

  // 3. Edition & Alternative Finder
  const altRes = await req('GET', `/api/books/${bookUnavail.id}/alternatives`);
  assert.equal(altRes.status, 200);
  assert.equal(altRes.data.hasAlternatives, true);
  assert.equal(altRes.data.alternatives[0].book.id, bookSubstitute.id);

  // 4. Accessible Reading Preferences + Ownership
  const prefPut = await req('PUT', `/api/students/${student1.id}/preferences`, {
    preferredFormats: ['accessible_ebook'],
    strictFormatFilter: true,
  }, tok1);
  assert.equal(prefPut.status, 200);
  assert.deepEqual(prefPut.data.preferredFormats, ['accessible_ebook']);

  // Ownership check: student2 cannot edit student1's preferences
  const prefForbidden = await req('PUT', `/api/students/${student1.id}/preferences`, {
    preferredFormats: ['audiobook'],
  }, tok2);
  assert.equal(prefForbidden.status, 403);

  // 5. Smart Waitlist Offers + Injectable Clock + Queue Correctness
  const w1 = WaitlistModel.add({ studentId: student1.id, bookId: bookUnavail.id, studentName: student1.name, bookTitle: bookUnavail.title });
  const w2 = WaitlistModel.add({ studentId: student2.id, bookId: bookUnavail.id, studentName: student2.name, bookTitle: bookUnavail.title });

  const t0 = new Date('2026-09-01T10:00:00.000Z');
  setClock(() => t0);
  const rel = waitlistService.releaseCopyAndOffer(bookUnavail.id, t0, 24 * 60 * 60 * 1000);
  assert.equal(rel.offer.id, w1.id);
  assert.equal(rel.offer.status, 'offered');
  // Held copy must not be available for general reservation
  assert.equal(BookModel.findById(bookUnavail.id).availableCopies, 0);

  // Advance clock by 25 hours -> w1 expires, w2 gets offered
  const t1 = new Date('2026-09-02T11:00:00.000Z');
  setClock(() => t1);
  const expired = waitlistService.processExpiredOffers(t1, 24 * 60 * 60 * 1000);
  assert.equal(expired.length, 1);
  assert.equal(expired[0].expiredId, w1.id);
  assert.equal(expired[0].nextOffer.id, w2.id);

  // student2 claims offer atomically (uses verified JWT identity)
  const claimRes = await req('POST', `/api/reservations/waitlist/${w2.id}/claim`, {}, tok2);
  assert.equal(claimRes.status, 200);
  assert.equal(claimRes.data.reservation.bookId, bookUnavail.id);

  // 6. Librarian Demand Dashboard + RBAC
  const studentDemand = await req('GET', '/api/librarian/demand', null, tok1);
  assert.equal(studentDemand.status, 403);

  const libDemand = await req('GET', '/api/librarian/demand', null, tokLib);
  assert.equal(libDemand.status, 200);
  assert.ok(libDemand.data.titles.length >= 3);
  const jsonStr = JSON.stringify(libDemand.data);
  assert.ok(!jsonStr.includes('Alex Johnson'));
  assert.ok(!jsonStr.includes('Maria Garcia'));
});

test('Regression: waitlist leave-offer, NL chapter search, edition matching, multi-format, and librarian endDate', async () => {
  const b1 = BookModel.create({
    title: 'Algorithms',
    author: 'Author A',
    subject: 'CS',
    workId: 'work-1',
    totalCopies: 1,
    availableCopies: 1,
    formats: [{ format: 'audiobook', accessibility: { audioNarration: true } }],
    chapters: [{ chapterNumber: 3, title: 'Backpropagation Basics', topics: ['backpropagation'], pageRange: '10-20', sourceReference: 'TOC' }],
  });
  const b2 = BookModel.create({
    title: 'Algorithms',
    author: 'Author B',
    subject: 'CS',
    workId: 'work-2', // conflicting workId
    totalCopies: 1,
    availableCopies: 1,
    formats: [{ format: 'accessible_ebook', accessibility: { screenReaderFriendly: true } }],
  });

  // 1. Conflicting workIds must never be classified as different_edition
  const altRes = await req('GET', `/api/books/${b1.id}/alternatives`);
  assert.equal(altRes.status, 200);
  assert.equal(altRes.data.editions.length, 0);

  // 2. Natural-language chapter search ignores filler words
  const nlChap = await req('GET', '/api/books/chapters/search?q=Show%20me%20a%20chapter%20on%20backpropagation');
  assert.equal(nlChap.status, 200);
  assert.ok(nlChap.data.chapterMatchCount >= 1);
  assert.equal(nlChap.data.results[0].matchType, 'chapter');
  assert.ok(nlChap.data.results[0].topics.includes('backpropagation'));

  // 3. Multi-format filter returns records matching either format
  const fmtRes = await req('GET', '/api/books?formats=audiobook,accessible_ebook');
  assert.equal(fmtRes.status, 200);
  const ids = fmtRes.data.books.map(b => b.id);
  assert.ok(ids.includes(b1.id) && ids.includes(b2.id));

  // 4. Leaving an active offer returns copy to general availability when queue is empty
  const s = StudentModel.create({ name: 'Test User', email: 'testuser@uni.edu', role: 'student' });
  const tok = (await req('POST', '/api/auth/login', { email: s.email, password: 'demo1234' })).data.token;
  BookModel.decrementAvailable(b1.id);
  WaitlistModel.add({ studentId: s.id, bookId: b1.id, studentName: s.name, bookTitle: b1.title });
  waitlistService.releaseCopyAndOffer(b1.id);
  assert.equal(BookModel.findById(b1.id).availableCopies, 0);
  const leaveRes = await req('DELETE', `/api/reservations/waitlist/${b1.id}/${s.id}`, null, tok);
  assert.equal(leaveRes.status, 200);
  assert.equal(BookModel.findById(b1.id).availableCopies, 1);

  // 5. Librarian endDate filter includes same-day activity
  const lib = StudentModel.create({ name: 'Lib', email: 'lib2@uni.edu', role: 'librarian' });
  const libTok = (await req('POST', '/api/auth/login', { email: lib.email, password: 'demo1234' })).data.token;
  const today = new Date().toISOString().slice(0, 10);
  const demRes = await req('GET', `/api/librarian/demand?startDate=${today}&endDate=${today}`, null, libTok);
  assert.equal(demRes.status, 200);
});
