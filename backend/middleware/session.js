const crypto = require('crypto');
const { getDatabase } = require('../config/database');

function generateSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

async function validateSession(req, res, next) {
  const sessionId = req.cookies.quiz_session;

  if (!sessionId) {
    return res.status(401).json({ error: 'No session found. Please register first.' });
  }

  try {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM contestants WHERE session_id = ?');
    const contestant = stmt.get(sessionId);

    if (!contestant) {
      return res.status(401).json({ error: 'Invalid session. Please register again.' });
    }

    // Attach contestant info to request
    req.contestant = contestant;
    next();
  } catch (err) {
    console.error('Session validation error:', err);
    res.status(500).json({ error: 'Session validation failed' });
  }
}

module.exports = {
  generateSessionId,
  validateSession
};
