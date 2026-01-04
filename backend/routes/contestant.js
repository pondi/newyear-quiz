const express = require('express');
const router = express.Router();
const { validateSession } = require('../middleware/session');
const contestantController = require('../controllers/contestantController');

// Public endpoint - no session required
router.post('/register', contestantController.register);

// Protected endpoints - require valid session
router.get('/status', validateSession, contestantController.getStatus);
router.get('/question', validateSession, contestantController.getQuestion);
router.post('/answer', validateSession, contestantController.submitAnswer);

module.exports = router;
