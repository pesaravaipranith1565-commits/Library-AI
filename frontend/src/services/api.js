import axios from 'axios';

const API = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000, // 30s for AI calls
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('library_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authAPI = {
  login: (email, password) => API.post('/auth/login', { email, password }),
  me: () => API.get('/auth/me'),
};

// Book API
export const bookAPI = {
  getAll: (params = {}) => API.get('/books', { params }),
  getById: (id) => API.get(`/books/${id}`),
  getPopular: (limit = 10) => API.get('/books/popular', { params: { limit } }),
  getSubjects: () => API.get('/books/subjects'),
  create: (data) => API.post('/books', data),
  searchChapters: (params = {}) => API.get('/books/chapters/search', { params }),
  getAlternatives: (id, preferredFormats = []) =>
    API.get(`/books/${id}/alternatives`, {
      params: preferredFormats.length ? { preferredFormats: preferredFormats.join(',') } : {},
    }),
};

// Student API
export const studentAPI = {
  getAll: () => API.get('/students'),
  getById: (id) => API.get(`/students/${id}`),
  create: (data) => API.post('/students', data),
  update: (id, data) => API.put(`/students/${id}`, data),
  getHistory: (id) => API.get(`/students/${id}/history`),
  getPreferences: (id) => API.get(`/students/${id}/preferences`),
  updatePreferences: (id, data) => API.put(`/students/${id}/preferences`, data),
};

// Reservation API
export const reservationAPI = {
  create: (studentId, bookId) => API.post('/reservations', { studentId, bookId }),
  getForStudent: (studentId) => API.get(`/reservations/student/${studentId}`),
  cancel: (id) => API.delete(`/reservations/${id}`),
  joinWaitlist: (studentId, bookId) => API.post('/reservations/waitlist', { studentId, bookId }),
  getWaitlist: (bookId) => API.get(`/reservations/waitlist/${bookId}`),
  leaveWaitlist: (bookId, studentId) => API.delete(`/reservations/waitlist/${bookId}/${studentId}`),
  claimOffer: (waitlistId, studentId) => API.post(`/reservations/waitlist/${waitlistId}/claim`, { studentId }),
  declineOffer: (waitlistId, studentId) => API.post(`/reservations/waitlist/${waitlistId}/decline`, { studentId }),
  getNotifications: (studentId) => API.get(`/reservations/notifications/${studentId}`),
};

// Reading Plan API
export const planAPI = {
  extract: (syllabusText) => API.post('/plans/extract', { syllabusText }),
  getForStudent: (studentId) => API.get(`/plans/student/${studentId}`),
  create: (data) => API.post('/plans', data),
  update: (id, data) => API.put(`/plans/${id}`, data),
  delete: (id) => API.delete(`/plans/${id}`),
};

// Librarian API
export const librarianAPI = {
  getDemand: (params = {}) => API.get('/librarian/demand', { params }),
};

// AI Agent API
export const agentAPI = {
  chat: (message, studentId) => API.post('/agent/chat', { message, studentId }),
  recommend: (studentId, query) => API.post('/agent/recommend', { studentId, query }),
  analyzeSyllabus: (syllabusText, studentId) => API.post('/agent/analyze-syllabus', { syllabusText, studentId }),
  getChatHistory: (studentId) => API.get(`/agent/chat-history/${studentId}`),
  search: (q, studentId) => API.get('/agent/search', { params: { q, studentId } }),
};

// Health check
export const healthCheck = () => API.get('/health'.replace('/api', ''));

export default API;
