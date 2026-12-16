import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { useLibrary } from '../context/LibraryContext';
import { planAPI, bookAPI, reservationAPI } from '../services/api';

const SAMPLE_SYLLABUS = `Week 1: Introduction to Algorithms by Thomas H. Cormen - Chapter 1 (Required)
Week 2: Deep Learning by Ian Goodfellow - Chapter 6 (Required)
Week 4: Clean Code by Robert C. Martin - Chapter 2 (Optional)
Unscheduled Reading: Quantum Computing Basics by Unknown Author`;

export default function PlannerPage() {
  const { currentStudent } = useLibrary();
  const [syllabusText, setSyllabusText] = useState(SAMPLE_SYLLABUS);
  const [planTitle, setPlanTitle] = useState('Fall Semester Reading Plan');
  const [course, setCourse] = useState('CS 301');
  const [semester, setSemester] = useState('Fall 2026');
  const [items, setItems] = useState([]);
  const [allBooks, setAllBooks] = useState([]);
  const [savedPlans, setSavedPlans] = useState([]);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alternativesModal, setAlternativesModal] = useState(null);

  const loadBooksAndPlans = useCallback(async () => {
    try {
      const { data } = await bookAPI.getAll();
      setAllBooks(data.books || []);
      if (currentStudent) {
        const res = await planAPI.getForStudent(currentStudent.id);
        setSavedPlans(res.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [currentStudent]);

  useEffect(() => {
    loadBooksAndPlans();
  }, [loadBooksAndPlans]);

  const handleExtract = async () => {
    if (!syllabusText.trim()) return toast.error('Please paste a syllabus first');
    setExtracting(true);
    try {
      const { data } = await planAPI.extract(syllabusText);
      setItems(data.items || []);
      toast.success(
        data.usedGranite
          ? `Extracted ${data.items.length} readings with IBM Granite`
          : `Extracted ${data.items.length} readings (deterministic parser)`
      );
    } catch (err) {
      toast.error(err.response?.data?.error || 'Extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const updateItem = (idx, patch) => {
    setItems(prev => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSavePlan = async () => {
    if (!currentStudent) return toast.error('Please select a student profile first');
    if (!planTitle.trim()) return toast.error('Plan title is required');
    setSaving(true);
    try {
      if (editingPlanId) {
        await planAPI.update(editingPlanId, { title: planTitle, course, semester, rawSyllabus: syllabusText, items });
        toast.success('Reading plan updated!');
      } else {
        const { data } = await planAPI.create({ title: planTitle, course, semester, rawSyllabus: syllabusText, items });
        setEditingPlanId(data.id);
        toast.success('Reading plan saved!');
      }
      loadBooksAndPlans();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save plan');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPlan = (plan) => {
    setEditingPlanId(plan.id);
    setPlanTitle(plan.title);
    setCourse(plan.course || '');
    setSemester(plan.semester || '');
    setSyllabusText(plan.rawSyllabus || '');
    setItems(plan.items || []);
  };

  const handleReserve = async (bookId) => {
    if (!currentStudent) return toast.error('Select a student profile first');
    try {
      const { data } = await reservationAPI.create(currentStudent.id, bookId);
      toast.success(data.message);
      loadBooksAndPlans();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Reservation failed');
    }
  };

  const handleWaitlist = async (bookId) => {
    if (!currentStudent) return toast.error('Select a student profile first');
    try {
      const { data } = await reservationAPI.joinWaitlist(currentStudent.id, bookId);
      toast.success(`${data.message} (#${data.position})`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not join waitlist');
    }
  };

  const handleFindAlternatives = async (bookId) => {
    try {
      const prefs = currentStudent?.preferences?.preferredFormats || [];
      const { data } = await bookAPI.getAlternatives(bookId, prefs);
      setAlternativesModal(data);
    } catch (err) {
      toast.error('Failed to load alternatives');
    }
  };

  const groupedByWeek = items.reduce((acc, item, idx) => {
    const key = item.weekNumber ? `Week ${item.weekNumber}` : 'Unscheduled / Missing Date';
    if (!acc[key]) acc[key] = [];
    acc[key].push({ ...item, _idx: idx });
    return acc;
  }, {});

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      <h1>📅 Syllabus-to-Semester Reading Planner</h1>
      <p style={{ color: '#64748b', marginBottom: '20px' }}>
        Paste your course syllabus, review &amp; confirm catalog matches, and manage your week-by-week reading schedule.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '24px' }}>
        <div className="card" style={{ padding: '16px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <h3>1. Paste Syllabus</h3>
          <textarea
            rows={6}
            value={syllabusText}
            onChange={(e) => setSyllabusText(e.target.value)}
            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontFamily: 'inherit' }}
            placeholder="Paste syllabus lines..."
          />
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button className="btn btn-primary" onClick={handleExtract} disabled={extracting}>
              {extracting ? 'Extracting...' : 'Extract Readings'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setItems(prev => [...prev, { id: Date.now().toString(), title: 'New Reading', author: '', chapter: '', weekNumber: null, dueDate: '', required: true, status: 'planned', matchedBookId: null, matchStatus: 'unmatched', missingDate: true }])}
            >
              + Add Manual Reading
            </button>
          </div>
        </div>

        <div className="card" style={{ padding: '16px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <h3>Saved Plans ({savedPlans.length})</h3>
          {savedPlans.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '14px' }}>No saved plans yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {savedPlans.map(p => (
                <li key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{p.title}</strong>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{p.course} • {p.items?.length || 0} items</div>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleOpenPlan(p)}>Open</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <div className="card" style={{ padding: '16px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <input value={planTitle} onChange={e => setPlanTitle(e.target.value)} placeholder="Plan Title" style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', flex: 1 }} />
            <input value={course} onChange={e => setCourse(e.target.value)} placeholder="Course" style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', width: '120px' }} />
            <input value={semester} onChange={e => setSemester(e.target.value)} placeholder="Semester" style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', width: '120px' }} />
            <button className="btn btn-primary" onClick={handleSavePlan} disabled={saving}>
              {saving ? 'Saving...' : editingPlanId ? 'Update Plan' : 'Save Semester Plan'}
            </button>
          </div>

          {Object.entries(groupedByWeek).map(([weekLabel, weekItems]) => (
            <div key={weekLabel} style={{ marginBottom: '18px' }}>
              <h4 style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', color: '#1e293b' }}>{weekLabel}</h4>
              {weekItems.map(item => {
                const matchedBook = allBooks.find(b => b.id === item.matchedBookId);
                return (
                  <div key={item.id || item._idx} style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '8px', background: item.status === 'completed' ? '#f0fdf4' : '#f8fafc' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <strong>{item.title}</strong> {item.chapter && <span style={{ color: '#475569' }}>({item.chapter})</span>}
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                          Match: <span style={{ fontWeight: 600, color: item.matchStatus === 'confirmed' ? '#16a34a' : item.matchStatus === 'uncertain' ? '#d97706' : '#dc2626' }}>
                            {item.matchStatus.toUpperCase()}
                          </span>
                          {!item.weekNumber && !item.dueDate && <span style={{ marginLeft: '10px', color: '#dc2626' }}>⚠ Missing date/week</span>}
                          {item.required !== null && <span style={{ marginLeft: '10px' }}>{item.required ? 'Required' : 'Optional'}</span>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                          type="number"
                          min="1"
                          placeholder="Wk"
                          value={item.weekNumber || ''}
                          onChange={(e) => {
                            const wk = e.target.value ? parseInt(e.target.value, 10) : null;
                            updateItem(item._idx, { weekNumber: wk, missingDate: !wk && !item.dueDate });
                          }}
                          style={{ width: '58px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                          title="Week number"
                        />
                        <input
                          type="date"
                          value={item.dueDate || ''}
                          onChange={(e) => {
                            const dt = e.target.value || null;
                            updateItem(item._idx, { dueDate: dt, missingDate: !item.weekNumber && !dt });
                          }}
                          style={{ padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                          title="Due date"
                        />
                        <select
                          value={item.matchedBookId || ''}
                          onChange={(e) => {
                            const val = e.target.value || null;
                            updateItem(item._idx, { matchedBookId: val, matchStatus: val ? 'confirmed' : 'unmatched' });
                          }}
                          style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', maxWidth: '220px' }}
                        >
                          <option value="">-- Unmatched / Clear --</option>
                          {allBooks.map(b => (
                            <option key={b.id} value={b.id}>{b.title} ({b.edition || '1st'})</option>
                          ))}
                        </select>

                        {matchedBook && (
                          <>
                            <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '12px', background: matchedBook.availableCopies > 0 ? '#dcfce7' : '#fee2e2' }}>
                              {matchedBook.availableCopies > 0 ? `${matchedBook.availableCopies} avail` : 'Unavailable'}
                            </span>
                            {matchedBook.availableCopies > 0 ? (
                              <button className="btn btn-primary btn-sm" onClick={() => handleReserve(matchedBook.id)}>Reserve</button>
                            ) : (
                              <button className="btn btn-secondary btn-sm" onClick={() => handleWaitlist(matchedBook.id)}>Waitlist</button>
                            )}
                            <button className="btn btn-secondary btn-sm" onClick={() => handleFindAlternatives(matchedBook.id)}>Find Alternatives</button>
                          </>
                        )}

                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => updateItem(item._idx, { status: item.status === 'completed' ? 'planned' : 'completed' })}
                        >
                          {item.status === 'completed' ? '✓ Completed' : 'Mark Complete'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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
                  {alt.book.availableCopies > 0 && (
                    <button className="btn btn-primary btn-sm" onClick={() => { handleReserve(alt.book.id); setAlternativesModal(null); }}>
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
