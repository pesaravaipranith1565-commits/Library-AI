const { BookModel } = require('../models/database');

/**
 * Feature 2: Chapter-Level Book Finder
 * Searches structured chapter metadata first, then falls back to broad book-level matches.
 * Ranks relevant chapter matches ahead of broad book-level matches.
 * Never invents page numbers or chapter contents.
 */
const STOP_WORDS = new Set([
  'show', 'me', 'a', 'an', 'the', 'chapter', 'chapters', 'on', 'about',
  'for', 'in', 'of', 'to', 'find', 'book', 'books', 'with', 'and', 'or', 'is', 'that', 'covers',
]);

function searchChapters(query, { availableOnly = false, format = null, formats = null } = {}) {
  const q = (query || '').trim().toLowerCase();
  const activeFormats = Array.isArray(formats) && formats.length > 0 ? formats : (format ? [format] : null);
  let books = BookModel.findAll({
    available: availableOnly,
    formats: activeFormats || undefined,
  });

  if (!q) {
    // Return books that have chapter data
    const withChapters = [];
    for (const book of books) {
      for (const ch of (book.chapters || [])) {
        withChapters.push({
          matchType: 'chapter',
          bookId: book.id,
          bookTitle: book.title,
          author: book.author,
          edition: ch.edition || book.edition || 'Unknown',
          availableCopies: book.availableCopies,
          totalCopies: book.totalCopies,
          formats: book.formats || [],
          chapterNumber: ch.chapterNumber,
          chapterTitle: ch.title,
          topics: ch.topics || [],
          pageRange: ch.pageRange || null,
          sourceReference: ch.sourceReference || null,
          reason: 'Cataloged chapter entry',
          score: 1,
        });
      }
    }
    return {
      query: '',
      total: withChapters.length,
      results: withChapters,
      hasChapterData: withChapters.length > 0,
    };
  }

  const rawTerms = q.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
  const filteredTerms = rawTerms.filter(t => !STOP_WORDS.has(t));
  const terms = filteredTerms.length > 0 ? filteredTerms : rawTerms;
  const chapterResults = [];
  const bookResults = [];

  for (const book of books) {
    let bookHasChapterMatch = false;
    for (const ch of (book.chapters || [])) {
      let score = 0;
      const reasons = [];
      const chTitle = (ch.title || '').toLowerCase();
      const chTopics = (ch.topics || []).map(t => t.toLowerCase());

      if (chTitle.includes(q)) {
        score += 10;
        reasons.push(`Chapter title matches "${query}"`);
      }
      for (const term of terms) {
        if (chTitle.includes(term)) {
          score += 4;
          if (!reasons.length) reasons.push(`Chapter title contains "${term}"`);
        }
        const matchedTopic = chTopics.find(t => t.includes(term));
        if (matchedTopic) {
          score += 5;
          reasons.push(`Chapter topic "${matchedTopic}" matches "${term}"`);
        }
      }

      if (score > 0) {
        bookHasChapterMatch = true;
        chapterResults.push({
          matchType: 'chapter',
          bookId: book.id,
          bookTitle: book.title,
          author: book.author,
          edition: ch.edition || book.edition || 'Unknown',
          availableCopies: book.availableCopies,
          totalCopies: book.totalCopies,
          formats: book.formats || [],
          chapterNumber: ch.chapterNumber,
          chapterTitle: ch.title,
          topics: ch.topics || [],
          pageRange: ch.pageRange || null,
          sourceReference: ch.sourceReference || null,
          reason: [...new Set(reasons)].join('; '),
          score: score + 100, // Rank chapter matches ahead of broad book-level matches
        });
      }
    }

    if (!bookHasChapterMatch) {
      let bookScore = 0;
      const bookReasons = [];
      const titleLower = book.title.toLowerCase();
      const descLower = (book.description || '').toLowerCase();
      const tagsLower = (book.tags || []).map(t => t.toLowerCase());

      for (const term of terms) {
        if (titleLower.includes(term)) {
          bookScore += 3;
          bookReasons.push(`Book title contains "${term}"`);
        }
        if (tagsLower.some(t => t.includes(term))) {
          bookScore += 2;
          bookReasons.push(`Book tag matches "${term}"`);
        }
        if (descLower.includes(term)) {
          bookScore += 1;
          bookReasons.push(`Book description mentions "${term}"`);
        }
      }

      if (bookScore > 0) {
        bookResults.push({
          matchType: 'book',
          bookId: book.id,
          bookTitle: book.title,
          author: book.author,
          edition: book.edition || 'Unknown',
          availableCopies: book.availableCopies,
          totalCopies: book.totalCopies,
          formats: book.formats || [],
          chapterNumber: null,
          chapterTitle: null,
          topics: [],
          pageRange: null,
          sourceReference: null,
          reason: [...new Set(bookReasons)].join('; ') + ((book.chapters || []).length === 0 ? ' (No chapter TOC data available)' : ''),
          score: bookScore,
        });
      }
    }
  }

  const combined = [...chapterResults, ...bookResults].sort((a, b) => b.score - a.score);
  return {
    query,
    total: combined.length,
    chapterMatchCount: chapterResults.length,
    bookMatchCount: bookResults.length,
    results: combined,
    hasChapterData: chapterResults.length > 0,
  };
}

/**
 * Feature 4: Edition and Alternative Finder
 * Ranks equivalent editions and related books using verified identifiers (workId),
 * author/title, topic tags, chapter overlap, and current availability.
 */
function findAlternatives(bookId, { preferredFormats = [] } = {}) {
  const source = BookModel.findById(bookId);
  if (!source) return null;

  const allBooks = BookModel.findAll().filter(b => b.id !== source.id);
  const sourceTags = new Set((source.tags || []).map(t => t.toLowerCase()));
  const sourceChapterTopics = new Set(
    (source.chapters || []).flatMap(c => (c.topics || []).map(t => t.toLowerCase()))
  );

  const editions = [];
  const substitutes = [];

  for (const candidate of allBooks) {
    const hasConflictingWorkId = Boolean(source.workId && candidate.workId && source.workId !== candidate.workId);
    const isSameWork = Boolean(source.workId && candidate.workId && source.workId === candidate.workId);
    const sameTitle = source.title.toLowerCase() === candidate.title.toLowerCase();
    const sameAuthor = source.author && candidate.author && (
      source.author.toLowerCase() === candidate.author.toLowerCase() ||
      source.author.toLowerCase().includes(candidate.author.toLowerCase()) ||
      candidate.author.toLowerCase().includes(source.author.toLowerCase())
    );
    const corroboratedSameWork = !hasConflictingWorkId && (isSameWork || (sameTitle && sameAuthor));

    if (corroboratedSameWork) {
      const evidence = [];
      if (isSameWork) evidence.push(`Verified same work (${source.workId})`);
      else evidence.push('Matching title and author');
      if (candidate.availableCopies > 0) evidence.push(`${candidate.availableCopies} copy/copies available now`);

      editions.push({
        type: 'different_edition',
        label: 'Different Edition',
        book: candidate,
        score: 100 + (candidate.availableCopies > 0 ? 20 : 0),
        evidence,
        differences: {
          edition: `${source.edition || 'Unknown'} vs ${candidate.edition || 'Unknown'}`,
          exercises: candidate.exercisesInfo || source.exercisesInfo || 'Unknown',
          formats: (candidate.formats || []).map(f => f.format).join(', ') || 'Unknown',
        },
      });
      continue;
    }

    // Related substitute scoring
    const candTags = (candidate.tags || []).map(t => t.toLowerCase());
    const sharedTags = candTags.filter(t => sourceTags.has(t));
    const candTopics = (candidate.chapters || []).flatMap(c => (c.topics || []).map(t => t.toLowerCase()));
    const sharedTopics = [...new Set(candTopics.filter(t => sourceChapterTopics.has(t)))];
    const sameSubject = (candidate.subject || '').toLowerCase() === (source.subject || '').toLowerCase();

    let score = sharedTags.length * 10 + sharedTopics.length * 12 + (sameSubject ? 8 : 0);
    if (score >= 15) {
      if (candidate.availableCopies > 0) score += 15;
      if (preferredFormats.length > 0 && (candidate.formats || []).some(f => preferredFormats.includes(f.format))) {
        score += 10;
      }

      const evidence = [];
      if (sameSubject) evidence.push(`Same subject: ${candidate.subject}`);
      if (sharedTags.length > 0) evidence.push(`Shared tags: ${sharedTags.join(', ')}`);
      if (sharedTopics.length > 0) evidence.push(`Chapter topic overlap: ${sharedTopics.join(', ')}`);
      if (candidate.availableCopies > 0) evidence.push(`${candidate.availableCopies} copy/copies available now`);

      substitutes.push({
        type: 'related_substitute',
        label: 'Related Book (Similar Material)',
        book: candidate,
        score,
        evidence,
        differences: {
          edition: 'Different work',
          exercises: candidate.exercisesInfo || 'Unknown',
          formats: (candidate.formats || []).map(f => f.format).join(', ') || 'Unknown',
        },
      });
    }
  }

  editions.sort((a, b) => b.score - a.score);
  substitutes.sort((a, b) => b.score - a.score);

  const combined = [...editions, ...substitutes];
  return {
    sourceBook: { id: source.id, title: source.title, edition: source.edition, availableCopies: source.availableCopies },
    editions,
    substitutes,
    alternatives: combined,
    hasAlternatives: combined.length > 0,
  };
}

module.exports = {
  searchChapters,
  findAlternatives,
};
