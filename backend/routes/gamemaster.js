const express = require('express');
const router = express.Router();
const gamemasterController = require('../controllers/gamemasterController');

// All gamemaster endpoints are public (no authentication in this simple version)
// In production, you might want to add password protection
router.get('/overview', gamemasterController.getOverview);
router.get('/contestant/:id', gamemasterController.getContestantDetails);
router.post('/score', gamemasterController.scoreAnswer);

module.exports = router;
