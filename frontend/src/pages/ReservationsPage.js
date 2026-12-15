import React, { useState, useEffect, useCallback } from 'react';
import { reservationAPI } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { toast } from 'react-toastify';
import './ReservationsPage.css';

export default function ReservationsPage() {
  const { currentStudent } = useLibrary();
  const [reservations, setReservations] = useState([]);
  const [waitlists, setWaitlists] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('reservations');

  const load = useCallback(async () => {
    if (!currentStudent) return;
    setLoading(true);
    try {
      const { data } = await reservationAPI.getForStudent(currentStudent.id);
      setReservations(data);

      const notifRes = await reservationAPI.getNotifications(currentStudent.id);
      setNotifications(notifRes.data.notifications || []);
      setWaitlists(notifRes.data.waitlistEntries || []);
    } catch (err) {
      toast.error('Failed to load reservations');
    } finally { setLoading(false); }
  }, [currentStudent]);

  const handleClaimOffer = async (waitlistId) => {
    try {
      await reservationAPI.claimOffer(waitlistId, currentStudent.id);
      toast.success('Offer claimed! Reservation created.');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to claim offer');
    }
  };

  const handleDeclineOffer = async (waitlistId) => {
    try {
      await reservationAPI.declineOffer(waitlistId, currentStudent.id);
      toast.info('Offer declined and passed to next student.');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to decline offer');
    }
  };

  useEffect(() => { load(); }, [load]);

  const cancelReservation = async (id) => {
    if (!window.confirm('Cancel this reservation?')) return;
    try {
      await reservationAPI.cancel(id);
      toast.success('Reservation cancelled');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to cancel');
    }
  };

  const leaveWaitlist = async (bookId) => {
    try {
      await reservationAPI.leaveWaitlist(bookId, currentStudent.id);
      toast.success('Removed from waitlist');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to leave waitlist');
    }
  };

  if (!currentStudent) {
    return (
      <div className="res-page">
        <div className="page-header">
          <h1>📋 My Reservations</h1>
        </div>
        <div className="empty-state">
          <div className="empty-icon">👤</div>
          <h3>No profile selected</h3>
          <p>Go to the Students tab and select your profile to view reservations</p>
        </div>
      </div>
    );
  }

  const active = reservations.filter(r => r.status === 'active');
  const history = reservations.filter(r => r.status !== 'active');

  return (
    <div className="res-page">
      <div className="page-header">
        <h1>📋 My Reservations</h1>
        <p>{currentStudent.name} · {active.length} active reservation(s)</p>
      </div>

      {waitlists.filter(w => w.status === 'offered').length > 0 && (
        <div style={{ marginBottom: '20px', padding: '16px', background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '10px' }}>
          <h3 style={{ margin: '0 0 10px' }}>🔔 Active Waitlist Offers</h3>
          {waitlists.filter(w => w.status === 'offered').map(offer => (
            <div key={offer.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #fde68a' }}>
              <div>
                <strong>{offer.bookTitle || offer.bookId}</strong>
                <div style={{ fontSize: '13px', color: '#92400e' }}>
                  Queue #{offer.position} · Expires: {offer.offerExpiresAt ? new Date(offer.offerExpiresAt).toLocaleString() : '24h'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn btn-primary btn-sm" onClick={() => handleClaimOffer(offer.id)}>Claim Copy</button>
                <button className="btn btn-secondary btn-sm" onClick={() => handleDeclineOffer(offer.id)}>Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {notifications.filter(n => n.status === 'unread').length > 0 && (
        <div style={{ marginBottom: '16px', padding: '12px', background: '#eff6ff', borderRadius: '8px', fontSize: '13px' }}>
          <strong>Notifications:</strong> {notifications.filter(n => n.status === 'unread').map(n => n.message).join(' | ')}
        </div>
      )}

      <div className="res-tabs">
        <button className={`tab-btn ${tab === 'reservations' ? 'active' : ''}`} onClick={() => setTab('reservations')}>
          Active ({active.length})
        </button>
        <button className={`tab-btn ${tab === 'waitlists' ? 'active' : ''}`} onClick={() => setTab('waitlists')}>
          Waitlists ({waitlists.length})
        </button>
        <button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          History ({history.length})
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48 }}><span className="loading-spinner" style={{ width: 32, height: 32 }} /></div>
      ) : tab === 'reservations' ? (
        active.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No active reservations</h3>
            <p>Browse the catalog and reserve a book to get started</p>
          </div>
        ) : (
          <div className="res-list">
            {active.map(r => (
              <div key={r.id} className="res-card">
                <div className="res-book-info">
                  <div className="res-book-cover">{(r.book?.title || r.bookTitle || '?')[0]}</div>
                  <div>
                    <h3>{r.book?.title || r.bookTitle}</h3>
                    <p>{r.book?.author}</p>
                    <p className="res-meta">Reserved: {new Date(r.reservedAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="res-right">
                  <div className="due-date">
                    <span className="due-label">Due date</span>
                    <span className="due-value">{new Date(r.dueDate).toLocaleDateString()}</span>
                  </div>
                  <button className="btn btn-danger btn-sm" onClick={() => cancelReservation(r.id)}>
                    ✕ Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'waitlists' ? (
        waitlists.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">⏳</div>
            <h3>Not on any waitlists</h3>
            <p>When you join a waitlist for an unavailable book, it will appear here</p>
          </div>
        ) : (
          <div className="res-list">
            {waitlists.map(w => (
              <div key={w.id} className="res-card">
                <div className="res-book-info">
                  <div className="res-book-cover">{(w.book?.title || '?')[0]}</div>
                  <div>
                    <h3>{w.book?.title}</h3>
                    <p className="res-meta">Joined: {new Date(w.joinedAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="res-right">
                  <div className="due-date">
                    <span className="due-label">Position</span>
                    <span className="due-value" style={{ fontSize: 22, color: 'var(--ibm-orange)' }}>#{w.position}</span>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => leaveWaitlist(w.bookId)}>
                    Leave
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        history.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📜</div>
            <h3>No history yet</h3>
          </div>
        ) : (
          <div className="res-list">
            {history.map(r => (
              <div key={r.id} className="res-card res-card-muted">
                <div className="res-book-info">
                  <div className="res-book-cover">{(r.book?.title || r.bookTitle || '?')[0]}</div>
                  <div>
                    <h3>{r.book?.title || r.bookTitle}</h3>
                    <p className="res-meta">
                      {r.status === 'cancelled' ? '🚫 Cancelled' : '✅ Returned'} · {new Date(r.reservedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
