const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db = null;

async function initDatabase() {
  if (db) {
    return db;
  }

  const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../data/db/quiz.db');

  // Ensure directory exists
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // Open database connection
  db = new Database(dbPath);

  // Enable WAL mode for better concurrency
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS contestants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      session_id TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      current_question INTEGER DEFAULT 1,
      completed_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contestant_id INTEGER NOT NULL,
      question_number INTEGER NOT NULL,
      answer_text TEXT NOT NULL,
      points_awarded INTEGER DEFAULT NULL,
      answered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contestant_id) REFERENCES contestants(id) ON DELETE CASCADE,
      UNIQUE(contestant_id, question_number)
    );

    CREATE INDEX IF NOT EXISTS idx_session_id ON contestants(session_id);
    CREATE INDEX IF NOT EXISTS idx_contestant_answers ON answers(contestant_id);
    CREATE INDEX IF NOT EXISTS idx_points_awarded ON answers(points_awarded);
  `);

  console.log('Database initialized successfully at:', dbPath);
  return db;
}

function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

module.exports = {
  initDatabase,
  getDatabase
};
