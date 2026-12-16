const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { BookModel, ReadingPlanModel } = require('../models/database');
const granite = require('../services/graniteService');
const { requireAuth, requireOwnerOrLibrarian } = require('../middleware/auth');

function deterministicExtractSyllabus(syllabusText) {
  const lines = String(syllabusText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 3);

  const items = [];
  for (const line of lines) {
    // Extract week number if present (e.g. "Week 1:", "Wk 2 -")
    const weekMatch = line.match(/\b(?:week|wk)\s*(\d+)\b/i);
    const weekNumber = weekMatch ? parseInt(weekMatch[1], 10) : null;

    // Extract date if present (e.g. "2026-09-10" or "Sep 10")
    const dateMatch = line.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const dueDate = dateMatch ? dateMatch[1] : null;

    // Extract chapter if present
    const chMatch = line.match(/\b(?:chapter|ch\.?)\s*(\d+(?:\s*[-–]\s*\d+)?)\b/i);
    const chapter = chMatch ? `Chapter ${chMatch[1]}` : null;

    // Required vs optional
    const isOptional = /\b(optional|recommended|supplemental)\b/i.test(line);
    const isRequired = /\b(required|mandatory)\b/i.test(line) ? true : (isOptional ? false : null);

    // Clean title guess
    let clean = line
      .replace(/\b(?:week|wk)\s*\d+\s*[:\-–]?\s*/i, '')
      .replace(/\b(?:chapter|ch\.?)\s*\d+(?:\s*[-–]\s*\d+)?\s*[:\-–,]?\s*/i, '')
      .replace(/\((?:required|optional|recommended)\)/gi, '')
      .trim();

    let title = clean;
    let author = null;
    const byMatch = clean.match(/^(.+?)\s+by\s+([^-–(,]+)(?:[-–(,].*)?$/i);
    if (byMatch) {
      title = byMatch[1].trim();
      author = byMatch[2].trim();
    }

    if (title) {
      items.push({
        title,
        author,
        chapter,
        weekNumber,
        dueDate,
        required: isRequired,
      });
    }
  }
  return items;
}

function matchReadingToCatalog(reading, allBooks) {
  const rTitle = (reading.title || '').toLowerCase();
  const rAuthor = (reading.author || '').toLowerCase();

  let bestBook = null;
  let bestScore = 0;

  for (const book of allBooks) {
    let score = 0;
    const bTitle = book.title.toLowerCase();
    const bAuthor = book.author.toLowerCase();

    if (rTitle && bTitle === rTitle) score += 10;
    else if (rTitle && (bTitle.includes(rTitle) || rTitle.includes(bTitle))) score += 6;
    else if (rTitle) {
      const words = rTitle.split(/\s+/).filter(w => w.length > 3);
      const hits = words.filter(w => bTitle.includes(w)).length;
      if (hits > 0) score += hits * 2;
    }

    if (rAuthor && bAuthor.includes(rAuthor)) score += 4;

    if (score > bestScore) {
      bestScore = score;
      bestBook = book;
    }
  }

  let matchStatus = 'unmatched';
  if (bestScore >= 8) matchStatus = 'confirmed';
  else if (bestScore >= 4) matchStatus = 'uncertain';

  return {
    id: uuidv4(),
    title: reading.title || 'Untitled Reading',
    author: reading.author || null,
    chapter: reading.chapter || null,
    weekNumber: reading.weekNumber ?? null,
    dueDate: reading.dueDate || null,
    required: reading.required ?? null,
    status: 'planned',
    matchedBookId: matchStatus !== 'unmatched' && bestBook ? bestBook.id : null,
    matchStatus,
    missingDate: !reading.weekNumber && !reading.dueDate,
    notes: '',
  };
}

// POST /api/plans/extract — extract readings from syllabus text (Granite with deterministic fallback)
router.post('/extract', async (req, res) => {
  try {
    const { syllabusText } = req.body;
    if (!syllabusText || typeof syllabusText !== 'string' || !syllabusText.trim()) {
      return res.status(400).json({ error: 'syllabusText is required' });
    }

    let extracted = null;
    let usedGranite = false;

    if (process.env.WATSONX_API_KEY && process.env.WATSONX_PROJECT_ID) {
      try {
        const aiResult = await granite.analyzeSyllabus(syllabusText);
        if (aiResult) {
          const reqSource = Array.isArray(aiResult.required)
            ? aiResult.required
            : (Array.isArray(aiResult.requiredBooks) ? aiResult.requiredBooks : []);
          const recSource = Array.isArray(aiResult.recommended)
            ? aiResult.recommended
            : (Array.isArray(aiResult.recommendedBooks) ? aiResult.recommendedBooks : []);
          const reqList = reqSource.map(b => ({ ...(typeof b === 'string' ? { title: b } : b), required: true }));
          const recList = recSource.map(b => ({ ...(typeof b === 'string' ? { title: b } : b), required: false }));
          const fallbackList = Array.isArray(aiResult.books)
            ? aiResult.books.map(b => (typeof b === 'string' ? { title: b } : b))
            : [];
          const combined = [...reqList, ...recList, ...fallbackList];
          if (combined.length > 0) {
            extracted = combined.map(b => ({
              title: b.title || String(b),
              author: b.author || null,
              chapter: b.chapter || null,
              weekNumber: b.weekNumber ?? null,
              dueDate: b.dueDate || null,
              required: b.required ?? null,
            }));
            usedGranite = true;
          }
        }
      } catch (err) {
        console.warn('[Syllabus Extract] Granite fallback:', err.message);
      }
    }

    if (!extracted || extracted.length === 0) {
      extracted = deterministicExtractSyllabus(syllabusText);
    }

    const allBooks = BookModel.findAll();
    const items = extracted.map(r => matchReadingToCatalog(r, allBooks));

    res.json({
      rawSyllabus: syllabusText,
      usedGranite,
      items,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/plans/student/:studentId — get all plans for a student
router.get('/student/:studentId', requireAuth, requireOwnerOrLibrarian(req => req.params.studentId), (req, res) => {
  try {
    const plans = ReadingPlanModel.findByStudent(req.params.studentId);
    res.json(plans);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/plans — save a new reading plan
router.post('/', requireAuth, (req, res) => {
  try {
    const { title, course, semester, rawSyllabus, items } = req.body;
    if (!title) return res.status(400).json({ error: 'title is required' });
    const plan = ReadingPlanModel.create({
      studentId: req.user.id,
      title,
      course,
      semester,
      rawSyllabus,
      items: Array.isArray(items) ? items : [],
    });
    res.status(201).json(plan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/plans/:id — update a reading plan (owner or librarian)
router.put('/:id', requireAuth, (req, res) => {
  try {
    const existing = ReadingPlanModel.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Reading plan not found' });
    if (existing.studentId !== req.user.id && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: You do not own this reading plan' });
    }
    const { title, course, semester, rawSyllabus, items } = req.body;
    const updated = ReadingPlanModel.update(req.params.id, {
      ...(title !== undefined && { title }),
      ...(course !== undefined && { course }),
      ...(semester !== undefined && { semester }),
      ...(rawSyllabus !== undefined && { rawSyllabus }),
      ...(items !== undefined && { items }),
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/plans/:id — delete a reading plan (owner or librarian)
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const existing = ReadingPlanModel.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Reading plan not found' });
    if (existing.studentId !== req.user.id && req.user.role !== 'librarian') {
      return res.status(403).json({ error: 'Forbidden: You do not own this reading plan' });
    }
    ReadingPlanModel.delete(req.params.id);
    res.json({ message: 'Reading plan deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
