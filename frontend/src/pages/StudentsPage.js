import React, { useState, useEffect } from 'react';
import { studentAPI } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { toast } from 'react-toastify';
import './StudentsPage.css';

const MAJORS = ['Computer Science', 'Data Science', 'Artificial Intelligence', 'Mathematics', 'Physics', 'Electrical Engineering', 'Business Administration', 'Economics', 'Information Technology', 'Other'];

export default function StudentsPage() {
  const { currentStudent, setCurrentStudent, signIn, signOut, allStudents, refreshStudents } = useLibrary();
  const [showForm, setShowForm] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', studentId: '', major: 'Computer Science', year: 1,
    currentCourses: '', interests: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [prefFormats, setPrefFormats] = useState([]);
  const [strictFilter, setStrictFilter] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (currentStudent?.preferences) {
      setPrefFormats(currentStudent.preferences.preferredFormats || []);
      setStrictFilter(Boolean(currentStudent.preferences.strictFormatFilter));
    }
  }, [currentStudent]);

  const toggleFormat = (fmt) => {
    setPrefFormats(prev => prev.includes(fmt) ? prev.filter(f => f !== fmt) : [...prev, fmt]);
  };

  const handleSavePreferences = async () => {
    if (!currentStudent) return;
    setSavingPrefs(true);
    try {
      const { data } = await studentAPI.updatePreferences(currentStudent.id, {
        preferredFormats: prefFormats,
        strictFormatFilter: strictFilter,
      });
      setCurrentStudent({ ...currentStudent, preferences: data });
      toast.success('Accessible reading preferences saved!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  useEffect(() => { refreshStudents(); }, [refreshStudents]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email) { toast.error('Name and email are required'); return; }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        year: parseInt(form.year),
        currentCourses: form.currentCourses.split(',').map(c => c.trim()).filter(Boolean),
        interests: form.interests.split(',').map(i => i.trim()).filter(Boolean),
      };
      const { data } = await studentAPI.create(payload);
      toast.success(`Welcome, ${data.name}! 🎉`);
      setCurrentStudent(data);
      setShowForm(false);
      refreshStudents();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create profile');
    } finally { setSubmitting(false); }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) return toast.error('Email and password are required');
    setLoggingIn(true);
    try {
      const user = await signIn(loginEmail, loginPassword);
      toast.success(`Signed in as ${user.name}`);
      setLoginPassword('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Sign-in failed');
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="students-page">
      <div className="card" style={{ padding: '16px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <form onSubmit={handleLogin} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <strong>Sign In:</strong>
            <input
              type="email"
              placeholder="Email (e.g. alex.johnson@university.edu)"
              value={loginEmail}
              onChange={e => setLoginEmail(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            />
            <input
              type="password"
              placeholder="Password"
              value={loginPassword}
              onChange={e => setLoginPassword(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={loggingIn}>
              {loggingIn ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          {currentStudent && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '13px', color: '#475569' }}>Signed in: <strong>{currentStudent.name}</strong> ({currentStudent.role})</span>
              <button className="btn btn-secondary btn-sm" onClick={() => { signOut(); toast.info('Signed out'); }}>Sign Out</button>
            </div>
          )}
        </div>
      </div>
      <div className="page-header">
        <div>
          <h1>👥 Student Profiles</h1>
          <p>Select your profile to get personalized book recommendations</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Cancel' : '+ New Profile'}
        </button>
      </div>

      {showForm && (
        <form className="student-form" onSubmit={handleSubmit}>
          <h2>Create Student Profile</h2>
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name *</label>
              <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Jane Smith" required />
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="jane@university.edu" required />
            </div>
            <div className="form-group">
              <label>Student ID</label>
              <input value={form.studentId} onChange={e => setForm({...form, studentId: e.target.value})} placeholder="STU12345" />
            </div>
            <div className="form-group">
              <label>Major</label>
              <select value={form.major} onChange={e => setForm({...form, major: e.target.value})}>
                {MAJORS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Academic Year</label>
              <select value={form.year} onChange={e => setForm({...form, year: e.target.value})}>
                {[1,2,3,4,5].map(y => <option key={y} value={y}>Year {y}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label>Current Courses <span className="hint">(comma-separated)</span></label>
            <input value={form.currentCourses} onChange={e => setForm({...form, currentCourses: e.target.value})} placeholder="Algorithms, Database Systems, Operating Systems" />
          </div>
          <div className="form-group">
            <label>Study Interests <span className="hint">(comma-separated, for better recommendations)</span></label>
            <input value={form.interests} onChange={e => setForm({...form, interests: e.target.value})} placeholder="machine learning, web development, data visualization" />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <span className="loading-spinner" /> : '✓ Create Profile'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="students-grid">
        {allStudents.map(student => (
          <div
            key={student.id}
            className={`student-card ${currentStudent?.id === student.id ? 'selected' : ''}`}
            onClick={() => setCurrentStudent(currentStudent?.id === student.id ? null : student)}
          >
            <div className="sc-avatar">{student.name[0]}</div>
            <div className="sc-info">
              <h3>{student.name}</h3>
              <p>{student.major} · Year {student.year}</p>
              {student.studentId && <p className="sc-sid">ID: {student.studentId}</p>}
              {student.currentCourses?.length > 0 && (
                <div className="sc-courses">
                  {student.currentCourses.slice(0, 3).map(c => <span key={c} className="tag">{c}</span>)}
                </div>
              )}
            </div>
            {currentStudent?.id === student.id && (
              <div className="sc-active-badge">✓ Active</div>
            )}
          </div>
        ))}
        {allStudents.length === 0 && (
          <div className="empty-state" style={{ gridColumn: '1/-1' }}>
            <div className="empty-icon">👤</div>
            <h3>No profiles yet</h3>
            <p>Create your student profile to get started with personalized recommendations</p>
          </div>
        )}
      </div>

      {currentStudent && (
        <div className="card" style={{ marginTop: '24px', padding: '20px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <h3>♿ Accessible Reading Preferences ({currentStudent.name})</h3>
          <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '12px' }}>
            Select your preferred reading formats. These preferences are saved to your profile and honored in the Catalog, Chapter Finder, and Alternatives.
          </p>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {[
              { id: 'accessible_ebook', label: 'Accessible E-book' },
              { id: 'audiobook', label: 'Audiobook' },
              { id: 'large_print', label: 'Large Print' },
              { id: 'standard_print', label: 'Standard Print' },
            ].map(fmt => (
              <label key={fmt.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={prefFormats.includes(fmt.id)}
                  onChange={() => toggleFormat(fmt.id)}
                />
                {fmt.label}
              </label>
            ))}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', cursor: 'pointer' }}>
            <input type="checkbox" checked={strictFilter} onChange={e => setStrictFilter(e.target.checked)} />
            Apply strict format filter by default in Catalog
          </label>
          <button className="btn btn-primary btn-sm" onClick={handleSavePreferences} disabled={savingPrefs}>
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      )}
    </div>
  );
}
