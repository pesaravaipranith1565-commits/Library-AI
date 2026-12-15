import React, { useState, useEffect, useCallback } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { librarianAPI, bookAPI } from '../services/api';

export default function LibrarianPage() {
  const { currentStudent } = useLibrary();
  const [demandData, setDemandData] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState(null);

  const loadDemand = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await librarianAPI.getDemand({
        ...(subject && { subject }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      });
      setDemandData(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load librarian demand dashboard');
      setDemandData(null);
    } finally {
      setLoading(false);
    }
  }, [subject, startDate, endDate]);

  useEffect(() => {
    bookAPI.getSubjects().then(r => setSubjects(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadDemand();
  }, [loadDemand]);

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      <h1>📊 Librarian Demand Dashboard</h1>
      <p style={{ color: '#64748b', marginBottom: '16px' }}>
        Aggregate collection demand across reading plans, active waitlists, and reservations. Student PII is excluded.
      </p>

      {error && (
        <div style={{ padding: '16px', background: '#fee2e2', color: '#991b1b', borderRadius: '8px', marginBottom: '16px' }}>
          <strong>Access Denied / Error:</strong> {error}
          {currentStudent?.role !== 'librarian' && (
            <div style={{ marginTop: '6px', fontSize: '13px' }}>
              Select the Librarian profile (Dr. Elena Vance) on the Students page to access this dashboard.
            </div>
          )}
        </div>
      )}

      {!error && (
        <>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <select value={subject} onChange={e => setSubject(e.target.value)} style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
            <button className="btn btn-secondary btn-sm" onClick={() => { setSubject(''); setStartDate(''); setEndDate(''); }}>Reset</button>
          </div>

          {demandData?.dataNotice && (
            <div style={{ padding: '10px 14px', background: '#f1f5f9', borderRadius: '8px', fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
              ℹ️ {demandData.dataNotice}
            </div>
          )}

          {loading ? (
            <p>Loading demand metrics...</p>
          ) : demandData?.titles?.length === 0 ? (
            <p>No titles match the selected filters.</p>
          ) : (
            <div style={{ overflowX: 'auto', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', background: '#f8fafc' }}>
                    <th style={{ padding: '12px' }}>Title</th>
                    <th style={{ padding: '12px' }}>Subject</th>
                    <th style={{ padding: '12px' }}>Avail / Total</th>
                    <th style={{ padding: '12px' }}>Plan Assigns</th>
                    <th style={{ padding: '12px' }}>Waitlist</th>
                    <th style={{ padding: '12px' }}>Reservations</th>
                    <th style={{ padding: '12px' }}>Seeded Borrows</th>
                    <th style={{ padding: '12px' }}>Suggestion</th>
                  </tr>
                </thead>
                <tbody>
                  {(demandData?.titles || []).map(row => (
                    <tr key={row.bookId} style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }} onClick={() => setSelectedTitle(row)}>
                      <td style={{ padding: '12px' }}><strong>{row.title}</strong> ({row.edition})</td>
                      <td style={{ padding: '12px' }}>{row.subject}</td>
                      <td style={{ padding: '12px' }}>{row.availableCopies} / {row.totalCopies}</td>
                      <td style={{ padding: '12px' }}>{row.counts.readingPlanAssignments}</td>
                      <td style={{ padding: '12px', fontWeight: row.counts.activeWaitlistCount > 0 ? 700 : 400 }}>{row.counts.activeWaitlistCount}</td>
                      <td style={{ padding: '12px' }}>{row.counts.reservationActivityCount}</td>
                      <td style={{ padding: '12px', color: '#64748b' }}>{row.counts.seededBorrowBaseline}</td>
                      <td style={{ padding: '12px' }}>
                        {row.purchaseSuggestion ? (
                          <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '10px', fontSize: '12px' }}>
                            +{row.purchaseSuggestion.recommendedAdditionalCopies} copies
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedTitle && (
            <div style={{ marginTop: '16px', padding: '16px', background: '#fff', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h3>Drill-Down: {selectedTitle.title}</h3>
                <button className="btn btn-secondary btn-sm" onClick={() => setSelectedTitle(null)}>Close</button>
              </div>
              <p><strong>Demand Score:</strong> {selectedTitle.demandScore}</p>
              <p><strong>Counts:</strong> {selectedTitle.counts.readingPlanAssignments} plan assignments, {selectedTitle.counts.activeWaitlistCount} active waitlist, {selectedTitle.counts.reservationActivityCount} reservations, {selectedTitle.counts.seededBorrowBaseline} seeded borrows.</p>
              {selectedTitle.purchaseSuggestion && (
                <p><strong>Purchase Suggestion:</strong> Add {selectedTitle.purchaseSuggestion.recommendedAdditionalCopies} copy/copies — {selectedTitle.purchaseSuggestion.reason}</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
