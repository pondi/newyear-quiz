const { getDatabase } = require('../config/database');

async function createContestant(name, sessionId) {
  const db = getDatabase();
  const stmt = db.prepare('INSERT INTO contestants (name, session_id) VALUES (?, ?)');
  const result = stmt.run(name, sessionId);
  return result.lastInsertRowid;
}

async function getContestantBySessionId(sessionId) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM contestants WHERE session_id = ?');
  return stmt.get(sessionId);
}

async function getContestantById(id) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM contestants WHERE id = ?');
  return stmt.get(id);
}

async function updateCurrentQuestion(contestantId, questionNumber) {
  const db = getDatabase();
  const stmt = db.prepare('UPDATE contestants SET current_question = ? WHERE id = ?');
  stmt.run(questionNumber, contestantId);
}

async function markCompleted(contestantId) {
  const db = getDatabase();
  const stmt = db.prepare('UPDATE contestants SET completed_at = CURRENT_TIMESTAMP WHERE id = ?');
  stmt.run(contestantId);
}

async function getAllContestants() {
  const db = getDatabase();
  const stmt = db.prepare(`
    SELECT
      c.id,
      c.name,
      c.current_question,
      c.completed_at,
      COUNT(a.id) as answered_count,
      COALESCE(SUM(a.points_awarded), 0) as total_score
    FROM contestants c
    LEFT JOIN answers a ON c.id = a.contestant_id
    GROUP BY c.id
    ORDER BY c.created_at ASC
  `);
  return stmt.all();
}

module.exports = {
  createContestant,
  getContestantBySessionId,
  getContestantById,
  updateCurrentQuestion,
  markCompleted,
  getAllContestants
};
