const jwt = require('jsonwebtoken');
const { StudentModel } = require('../models/database');

const JWT_SECRET = process.env.JWT_SECRET || 'library-ai-dev-secret-change-in-prod';

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role || 'student', email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Provide Bearer token.' });
  }
  const token = authHeader.slice(7).trim();
  try {
    const payload = verifyToken(token);
    const user = StudentModel.findById(payload.id);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireLibrarian(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'librarian') {
    return res.status(403).json({ error: 'Forbidden: Librarian role required' });
  }
  next();
}

function requireOwnerOrLibrarian(getTargetId) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const targetId = getTargetId(req);
    if (req.user.role === 'librarian' || req.user.id === targetId) {
      return next();
    }
    return res.status(403).json({ error: 'Forbidden: You do not own this resource' });
  };
}

module.exports = {
  JWT_SECRET,
  signUserToken,
  verifyToken,
  requireAuth,
  requireLibrarian,
  requireOwnerOrLibrarian,
};
