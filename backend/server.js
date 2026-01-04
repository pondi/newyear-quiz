const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const { initDatabase, getDatabase } = require('./config/database');
const errorHandler = require('./middleware/errorHandler');
const contestantRoutes = require('./routes/contestant');
const gamemasterRoutes = require('./routes/gamemaster');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(cookieParser());

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../frontend/public')));

// API routes
app.use('/api/contestant', contestantRoutes);
app.use('/api/gamemaster', gamemasterRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('SELECT 1').get();
    res.status(200).json({ status: 'healthy' });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(503).json({ status: 'unhealthy', error: err.message });
  }
});

// Root endpoint - serve index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

// Error handler (must be last)
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`🎆 New Year's Eve Quiz Server running on port ${PORT}`);
      console.log(`📱 Contestant interface: http://localhost:${PORT}/`);
      console.log(`🎮 Gamemaster dashboard: http://localhost:${PORT}/gamemaster.html`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
