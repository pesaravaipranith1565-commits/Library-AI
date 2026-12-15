const express = require('express');
const router = express.Router();
const { StudentModel } = require('../models/database');
const { signUserToken, requireAuth } = require('../middleware/auth');

// POST /api/auth/login — issue a signed JWT for a registered user (student or librarian)
router.post('/login', (req, res) => {
  try {
    const { userId, email } = req.body;
    if (!userId && !email) {
      return res.status(400).json({ error: 'userId or email is required' });
    }
    const user = userId ? StudentModel.findById(userId) : StudentModel.findByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const token = signUserToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role || 'student',
        studentId: user.studentId,
        preferences: user.preferences,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me — return the authenticated user
router.get('/me', requireAuth, (req, res) => {
  res.json({
    id: req.user.id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role || 'student',
    studentId: req.user.studentId,
    preferences: req.user.preferences,
  });
});

module.exports = router;
