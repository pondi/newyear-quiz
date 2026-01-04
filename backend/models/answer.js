const { getDatabase } = require('../config/database');

async function createAnswer(contestantId, questionNumber, answerText) {
  const db = getDatabase();
  const stmt = db.prepare('INSERT INTO answers (contestant_id, question_number, answer_text) VALUES (?, ?, ?)');
  const result = stmt.run(contestantId, questionNumber, answerText);
  return result.lastInsertRowid;
}

async function getAnswer(contestantId, questionNumber) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM answers WHERE contestant_id = ? AND question_number = ?');
  return stmt.get(contestantId, questionNumber);
}

async function getContestantAnswers(contestantId) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM answers WHERE contestant_id = ? ORDER BY question_number ASC');
  return stmt.all(contestantId);
}

async function updatePoints(contestantId, questionNumber, points) {
  const db = getDatabase();
  const stmt = db.prepare('UPDATE answers SET points_awarded = ? WHERE contestant_id = ? AND question_number = ?');
  stmt.run(points, contestantId, questionNumber);
}

module.exports = {
  createAnswer,
  getAnswer,
  getContestantAnswers,
  updatePoints
};
