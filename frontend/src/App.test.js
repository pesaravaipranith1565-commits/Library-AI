import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';
import { authAPI, studentAPI, bookAPI, planAPI, reservationAPI } from './services/api';

jest.mock('./services/api', () => ({
  __esModule: true,
  default: { interceptors: { request: { use: jest.fn() } } },
  authAPI: {
    login: jest.fn(),
    me: jest.fn(),
  },
  studentAPI: {
    getAll: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    getHistory: jest.fn(),
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
  },
  bookAPI: {
    getAll: jest.fn(),
    getById: jest.fn(),
    getPopular: jest.fn(),
    getSubjects: jest.fn(),
    searchChapters: jest.fn(),
    getAlternatives: jest.fn(),
  },
  planAPI: {
    extract: jest.fn(),
    getForStudent: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  reservationAPI: {
    create: jest.fn(),
    getForStudent: jest.fn(),
    cancel: jest.fn(),
    joinWaitlist: jest.fn(),
    getWaitlist: jest.fn(),
    leaveWaitlist: jest.fn(),
    claimOffer: jest.fn(),
    declineOffer: jest.fn(),
    getNotifications: jest.fn(),
  },
  agentAPI: {
    chat: jest.fn(),
    recommend: jest.fn(),
    analyzeSyllabus: jest.fn(),
    getChatHistory: jest.fn(),
    search: jest.fn(),
  },
}));

test('fresh session: sign in -> paste syllabus -> save plan -> reserve alternative', async () => {
  localStorage.clear();

  const alex = { id: 'stu-1', name: 'Alex Johnson', email: 'alex.johnson@university.edu', role: 'student', preferences: { preferredFormats: [] } };
  const dlBook = { id: 'book-dl', title: 'Deep Learning', author: 'Ian Goodfellow', edition: '1st', availableCopies: 0, totalCopies: 3 };
  const altBook = { id: 'book-nndl', title: 'Neural Networks and Deep Learning', author: 'Michael Nielsen', edition: '1st', availableCopies: 3, totalCopies: 4 };

  studentAPI.getAll.mockResolvedValue({ data: [alex] });
  authAPI.login.mockResolvedValue({ data: { token: 'tok-123', user: alex } });
  bookAPI.getPopular.mockResolvedValue({ data: [dlBook] });
  bookAPI.getAll.mockResolvedValue({ data: { total: 2, books: [dlBook, altBook] } });
  planAPI.getForStudent.mockResolvedValue({ data: [] });
  planAPI.extract.mockResolvedValue({
    data: {
      usedGranite: false,
      items: [{ id: 'item-1', title: 'Deep Learning', chapter: 'Chapter 6', weekNumber: 2, dueDate: null, required: true, status: 'planned', matchedBookId: dlBook.id, matchStatus: 'confirmed' }],
    },
  });
  planAPI.create.mockResolvedValue({ data: { id: 'plan-1', title: 'Fall Semester Reading Plan', items: [] } });
  bookAPI.getAlternatives.mockResolvedValue({
    data: {
      sourceBook: dlBook,
      hasAlternatives: true,
      alternatives: [{ type: 'related_substitute', label: 'Related Book (Similar Material)', book: altBook, evidence: ['Shared tags: deep learning'], differences: { exercises: 'Interactive Python', formats: 'accessible_ebook' } }],
    },
  });
  reservationAPI.create.mockResolvedValue({ data: { message: '"Neural Networks and Deep Learning" reserved successfully!' } });

  render(<App />);

  // Navigate to Students and sign in
  fireEvent.click(screen.getByText(/Students/i));
  fireEvent.change(screen.getByPlaceholderText(/Email/i), { target: { value: 'alex.johnson@university.edu' } });
  fireEvent.change(screen.getByPlaceholderText(/Password/i), { target: { value: 'demo1234' } });
  fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

  await waitFor(() => expect(authAPI.login).toHaveBeenCalledWith('alex.johnson@university.edu', 'demo1234'));

  // Navigate to Planner, extract syllabus, save plan, find & reserve alternative
  fireEvent.click(screen.getByText(/Planner/i));
  fireEvent.click(screen.getByRole('button', { name: /Extract Readings/i }));
  await waitFor(() => expect(planAPI.extract).toHaveBeenCalled());

  const saveBtn = await screen.findByRole('button', { name: /Save Semester Plan/i });
  fireEvent.click(saveBtn);
  await waitFor(() => expect(planAPI.create).toHaveBeenCalled());

  const altBtn = await screen.findByRole('button', { name: /Find Alternatives/i });
  fireEvent.click(altBtn);
  await waitFor(() => expect(bookAPI.getAlternatives).toHaveBeenCalledWith(dlBook.id, []));

  const resBtn = await screen.findByRole('button', { name: /Reserve Alternative/i });
  fireEvent.click(resBtn);
  await waitFor(() => expect(reservationAPI.create).toHaveBeenCalledWith(alex.id, altBook.id));
});
