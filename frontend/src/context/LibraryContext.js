import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { studentAPI, authAPI } from '../services/api';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const [currentStudent, setCurrentStudent] = useState(null);
  const [allStudents, setAllStudents] = useState([]);
  const [loading, setLoading] = useState(false);

  // Restore verified session on reload
  useEffect(() => {
    const token = localStorage.getItem('library_auth_token');
    if (token) {
      authAPI.me()
        .then(({ data }) => {
          setCurrentStudent(data);
          localStorage.setItem('libraryai_student_id', data.id);
        })
        .catch(() => {
          localStorage.removeItem('library_auth_token');
          localStorage.removeItem('libraryai_student_id');
          setCurrentStudent(null);
        });
    }
  }, []);

  const signIn = useCallback(async (email, password) => {
    localStorage.removeItem('library_auth_token');
    localStorage.removeItem('libraryai_student_id');
    const { data } = await authAPI.login(email, password);
    localStorage.setItem('library_auth_token', data.token);
    localStorage.setItem('libraryai_student_id', data.user.id);
    setCurrentStudent(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('library_auth_token');
    localStorage.removeItem('libraryai_student_id');
    setCurrentStudent(null);
  }, []);

  const selectStudent = useCallback(async (student) => {
    localStorage.removeItem('library_auth_token');
    localStorage.removeItem('libraryai_student_id');
    if (student) {
      try {
        const authRes = await authAPI.login(student.email, 'demo1234');
        localStorage.setItem('library_auth_token', authRes.data.token);
        localStorage.setItem('libraryai_student_id', student.id);
        setCurrentStudent(authRes.data.user);
      } catch {
        setCurrentStudent(null);
      }
    } else {
      setCurrentStudent(null);
    }
  }, []);

  const refreshStudents = useCallback(async () => {
    try {
      const { data } = await studentAPI.getAll();
      setAllStudents(data);
    } catch (err) {
      console.error('Failed to load students:', err);
    }
  }, []);

  useEffect(() => { refreshStudents(); }, [refreshStudents]);

  return (
    <LibraryContext.Provider value={{
      currentStudent,
      setCurrentStudent: selectStudent,
      signIn,
      signOut,
      allStudents,
      refreshStudents,
      loading,
      setLoading,
    }}>
      {children}
    </LibraryContext.Provider>
  );
}

export const useLibrary = () => {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
};
