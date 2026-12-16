import React, { useState, useEffect, useCallback } from 'react';
import { bookAPI, reservationAPI } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { toast } from 'react-toastify';
import './CatalogPage.css';

function BookCard({ book, studentId, onReserved, onFindAlternatives }) {
  const [reserving, setReserving] = useState(false);
  const [waitlisting, setWaitlisting] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const avail = book.availableCopies;
  const availClass = avail === 0 ? 'badge-unavailable' : avail <= 2 ? 'badge-low' : 'badge-available';
  const availText = avail === 0 ? '📕 Unavailable' : avail === 1 ? '⚠️ 1 copy left' : `✅ ${avail} available`;

  const handleReserve = async () => {
    if (!studentId) { toast.warning('Select a student profile first'); return; }
    setReserving(true);
    try {
      const { data } = await reservationAPI.create(studentId, book.id);
      toast.success(data.message);
      onReserved?.();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Reservation failed');
    } finally { setReserving(false); }
  };

  const handleWaitlist = async () => {
    if (!studentId) { toast.warning('Select a student profile first'); return; }
    setWaitlisting(true);
    try {
      const { data } = await reservationAPI.joinWaitlist(studentId, book.id);
      toast.info(`Joined waitlist at position #${data.position} (est. ${data.estimatedWaitDays} days)`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to join waitlist');
    } finally { setWaitlisting(false); }
  };

  return (
    <div className={`book-card ${expanded ? 'expanded' : ''}`}>
      <div className="book-card-header" onClick={() => setExpanded(!expanded)}>
        <div className="book-cover">
          <span className="book-cover-letter">{book.title[0]}</span>
        </div>
        <div className="book-info">
          <h3 className="book-title">{book.title}</h3>
          <p className="book-author">by {book.author}</p>
          {book.edition && <p className="book-edition">{book.edition} edition · {book.year}</p>}
        </div>
        <div className="book-status">
          <span className={`badge ${availClass}`}>{availText}</span>
          {book.rating && <span className="book-rating">⭐ {book.rating}</span>}
        </div>
      </div>

      <div className="book-tags">
        <span className="badge badge-subject">{book.subject}</span>
        {book.category && <span className="tag">{book.category}</span>}
        {book.level && <span className="badge badge-level">{book.level}</span>}
      </div>

      {expanded && (
        <div className="book-expanded">
          {book.description && <p className="book-description">{book.description}</p>}
          <div className="book-stats">
            <span>📦 {book.totalCopies} total copies</span>
            <span>📤 {book.borrowedCount || 0} times borrowed</span>
            {book.isbn && <span>📘 ISBN: {book.isbn}</span>}
          </div>
          {book.tags?.length > 0 && (
            <div className="book-tags-row">
              {book.tags.map(t => <span key={t} className="tag">{t}</span>)}
            </div>
          )}
        </div>
      )}

      <div className="book-actions">
        {avail > 0 ? (
          <button className="btn btn-primary btn-sm" onClick={handleReserve} disabled={reserving}>
            {reserving ? <span className="loading-spinner" /> : '📌 Reserve'}
          </button>
        ) : (
          <button className="btn btn-secondary btn-sm" onClick={handleWaitlist} disabled={waitlisting}>
            {waitlisting ? <span className="loading-spinner" /> : '📋 Join Waitlist'}
          </button>
        )}
        <button className="btn btn-secondary btn-sm" onClick={() => onFindAlternatives?.(book.id)}>
          🔄 Find Alternatives
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setExpanded(!expanded)}>
          {expanded ? '▲ Less' : '▼ Details'}
        </button>
      </div>
    </div>
  );
}

export default function CatalogPage() {
  const { currentStudent } = useLibrary();
  const [books, setBooks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [available, setAvailable] = useState(false);
  const [sort, setSort] = useState('');
  const [formats, setFormats] = useState([]);
  const [chapterMode, setChapterMode] = useState(false);
  const [chapterResults, setChapterResults] = useState([]);
  const [alternativesModal, setAlternativesModal] = useState(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (currentStudent?.preferences?.strictFormatFilter && currentStudent?.preferences?.preferredFormats?.length > 0) {
      setFormats(currentStudent.preferences.preferredFormats);
    }
  }, [currentStudent]);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const formatParam = formats.length > 0 ? formats.join(',') : undefined;
      if (chapterMode) {
        const { data } = await bookAPI.searchChapters({
          q: search,
          ...(available && { available: 'true' }),
          ...(formatParam && { formats: formatParam }),
        });
        setChapterResults(data.results || []);
        setTotal(data.total || 0);
      } else {
        const params = {};
        if (search) params.search = search;
        if (subject) params.subject = subject;
        if (available) params.available = 'true';
        if (sort) params.sort = sort;
        if (formatParam) params.formats = formatParam;

        const { data } = await bookAPI.getAll(params);
        setBooks(data.books);
        setTotal(data.total);
      }
    } catch (err) {
      toast.error('Failed to load catalog');
    } finally { setLoading(false); }
  }, [search, subject, available, sort, formats, chapterMode]);

  useEffect(() => { loadBooks(); }, [loadBooks]);
  useEffect(() => {
    bookAPI.getSubjects().then(({ data }) => setSubjects(data));
  }, []);

  return (
    <div className="catalog-page">
      <div className="page-header">
        <h1>📖 Library Catalog</h1>
        <p>Browse and search {total} books · Use filters to narrow down results</p>
      </div>

      <div className="catalog-filters">
        <button
          className={`btn btn-sm ${chapterMode ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setChapterMode(!chapterMode)}
        >
          {chapterMode ? '📑 Chapter Finder: ON' : '📑 Chapter Finder'}
        </button>
        <input
          className="search-input"
          type="text"
          placeholder={chapterMode ? '🔍 Search chapters & topics (e.g. backpropagation, dynamic programming)...' : '🔍 Search by title, author, subject, keyword...'}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select value={formats.length === 1 ? formats[0] : ''} onChange={e => setFormats(e.target.value ? [e.target.value] : [])}>
          <option value="">{formats.length > 1 ? `Active: ${formats.join(', ')}` : 'All formats'}</option>
          <option value="standard_print">Standard Print</option>
          <option value="large_print">Large Print</option>
          <option value="accessible_ebook">Accessible E-book</option>
          <option value="audiobook">Audiobook</option>
        </select>
        <select value={subject} onChange={e => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {subjects.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="">Default sort</option>
          <option value="popular">Most Popular</option>
          <option value="rating">Highest Rated</option>
          <option value="title">A → Z</option>
        </select>
        <label className="filter-toggle">
          <input type="checkbox" checked={available} onChange={e => setAvailable(e.target.checked)} />
          Available only
        </label>
        <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setSubject(''); setFormats([]); setAvailable(false); setSort(''); }}>
          ✕ Clear / Broaden
        </button>
      </div>

      {loading ? (
        <div className="loading-state">
          <span className="loading-spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
          <p>Loading catalog...</p>
        </div>
      ) : chapterMode ? (
        chapterResults.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📑</div>
            <h3>No chapter matches found</h3>
            <p>Chapter TOC data may be unavailable for this query or format filter. Try broadening your search.</p>
          </div>
        ) : (
          <div className="books-list">
            {chapterResults.map((ch, idx) => (
              <div key={`${ch.bookId}-${ch.chapterNumber || idx}`} className="book-card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge badge-subject">{ch.matchType === 'chapter' ? 'Chapter Match' : 'Book-Level Match'}</span>
                  <span className={`badge ${ch.availableCopies > 0 ? 'badge-available' : 'badge-unavailable'}`}>
                    {ch.availableCopies > 0 ? `${ch.availableCopies} available` : 'Unavailable'}
                  </span>
                </div>
                <h3 style={{ margin: '8px 0 4px' }}>
                  {ch.chapterTitle ? `Ch. ${ch.chapterNumber}: ${ch.chapterTitle}` : ch.bookTitle}
                </h3>
                <p style={{ margin: '2px 0', color: '#475569' }}>
                  <strong>{ch.bookTitle}</strong> by {ch.author} ({ch.edition} ed.)
                </p>
                <p style={{ margin: '4px 0', fontSize: '13px', color: '#64748b' }}>
                  <strong>Reason:</strong> {ch.reason}
                  {ch.pageRange && ` · Pages: ${ch.pageRange}`}
                  {ch.sourceReference && ` · Source: ${ch.sourceReference}`}
                </p>
              </div>
            ))}
          </div>
        )
      ) : books.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <h3>No books found</h3>
          <p>Try adjusting your search or filters</p>
          {formats.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={() => setFormats([])}>Broaden Format Filter</button>
          )}
        </div>
      ) : (
        <div className="books-list">
          {books.map(book => (
            <BookCard
              key={book.id}
              book={book}
              studentId={currentStudent?.id}
              onReserved={loadBooks}
              onFindAlternatives={async (bookId) => {
                try {
                  const prefs = currentStudent?.preferences?.preferredFormats || [];
                  const { data } = await bookAPI.getAlternatives(bookId, prefs);
                  setAlternativesModal(data);
                } catch {
                  toast.error('Failed to load alternatives');
                }
              }}
            />
          ))}
        </div>
      )}

      {alternativesModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', maxWidth: '650px', width: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
            <h3>Alternatives for "{alternativesModal.sourceBook.title}"</h3>
            {!alternativesModal.hasAlternatives ? (
              <p>No useful edition or substitute matches found in the catalog.</p>
            ) : (
              alternativesModal.alternatives.map((alt, i) => (
                <div key={i} style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px', background: alt.type === 'different_edition' ? '#dbeafe' : '#fef3c7' }}>
                    {alt.label}
                  </span>
                  <h4 style={{ margin: '6px 0' }}>{alt.book.title} ({alt.book.edition || '1st'} ed.)</h4>
                  <p style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}>Evidence: {alt.evidence.join(' • ')}</p>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0' }}>
                    Exercises: {alt.differences.exercises} | Formats: {alt.differences.formats}
                  </p>
                  {alt.book.availableCopies > 0 && currentStudent && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={async () => {
                        try {
                          const { data } = await reservationAPI.create(currentStudent.id, alt.book.id);
                          toast.success(data.message);
                          setAlternativesModal(null);
                          loadBooks();
                        } catch (err) {
                          toast.error(err.response?.data?.error || 'Reservation failed');
                        }
                      }}
                    >
                      Reserve Alternative ({alt.book.availableCopies} avail)
                    </button>
                  )}
                </div>
              ))
            )}
            <button className="btn btn-secondary" onClick={() => setAlternativesModal(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
