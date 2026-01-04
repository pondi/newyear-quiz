const contestantModel = require('../models/contestant');
const answerModel = require('../models/answer');
const path = require('path');
const fs = require('fs');

// Load questions from JSON
const questionsPath = path.join(__dirname, '../../data/questions.json');
const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));
const TOTAL_QUESTIONS = questions.length;

async function getOverview(req, res, next) {
  try {
    const contestants = await contestantModel.getAllContestants();

    const formattedContestants = contestants.map(c => ({
      id: c.id,
      name: c.name,
      progress: `${c.answered_count}/${TOTAL_QUESTIONS}`,
      answeredCount: c.answered_count,
      totalScore: c.total_score || 0,
      isComplete: c.completed_at !== null
    }));

    // Check if all contestants have completed
    const allComplete = formattedContestants.length > 0 &&
      formattedContestants.every(c => c.isComplete);

    // Find winner (highest score among completed contestants)
    let winner = null;
    if (allComplete) {
      const sorted = [...formattedContestants].sort((a, b) => b.totalScore - a.totalScore);
      if (sorted.length > 0) {
        winner = {
          id: sorted[0].id,
          name: sorted[0].name,
          score: sorted[0].totalScore
        };
      }
    }

    res.json({
      contestants: formattedContestants,
      allComplete,
      winner
    });
  } catch (err) {
    next(err);
  }
}

async function getContestantDetails(req, res, next) {
  try {
    const contestantId = parseInt(req.params.id, 10);

    if (isNaN(contestantId)) {
      return res.status(400).json({ error: 'Invalid contestant ID' });
    }

    const contestant = await contestantModel.getContestantById(contestantId);

    if (!contestant) {
      return res.status(404).json({ error: 'Contestant not found' });
    }

    const answers = await answerModel.getContestantAnswers(contestantId);

    // Format answers with question details
    const formattedAnswers = answers.map(a => {
      const question = questions.find(q => q.number === a.question_number);
      return {
        questionNumber: a.question_number,
        category: question?.category || '',
        emoji: question?.emoji || '',
        questionText: question?.question || '',
        correctAnswer: question?.correctAnswer || '',
        acceptableAnswers: question?.acceptableAnswers || [],
        maxPoints: question?.maxPoints || 0,
        contestantAnswer: a.answer_text,
        pointsAwarded: a.points_awarded
      };
    });

    res.json({
      contestant: {
        id: contestant.id,
        name: contestant.name,
        progress: `${answers.length}/${TOTAL_QUESTIONS}`,
        isComplete: contestant.completed_at !== null
      },
      answers: formattedAnswers
    });
  } catch (err) {
    next(err);
  }
}

async function scoreAnswer(req, res, next) {
  try {
    const { contestantId, questionNumber, points } = req.body;

    if (!contestantId || !questionNumber || points === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const question = questions.find(q => q.number === questionNumber);
    if (!question) {
      return res.status(400).json({ error: 'Invalid question number' });
    }

    const pointsInt = parseInt(points, 10);
    if (isNaN(pointsInt) || pointsInt < 0 || pointsInt > question.maxPoints) {
      return res.status(400).json({
        error: `Points must be between 0 and ${question.maxPoints}`
      });
    }

    await answerModel.updatePoints(contestantId, questionNumber, pointsInt);

    res.json({
      success: true,
      message: 'Points awarded successfully'
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getContestantDetails,
  scoreAnswer
};
