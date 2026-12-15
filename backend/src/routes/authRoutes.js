const express = require('express');
const router = express.Router();
const { StudentModel, verifyPassword } = require('../models/database');
const { signUserToken, requireAuth } = require('../middleware/auth');

// POST /api/auth/login — verify email & password and issue a signed JWT
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const user = StudentModel.findByEmailWithAuth(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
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
