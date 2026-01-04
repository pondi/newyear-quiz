const { generateSessionId } = require('../middleware/session');
const contestantModel = require('../models/contestant');
const answerModel = require('../models/answer');
const path = require('path');
const fs = require('fs');

// Load questions from JSON
const questionsPath = path.join(__dirname, '../../data/questions.json');
const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));
const TOTAL_QUESTIONS = questions.length;

function validateName(name) {
  if (!name || typeof name !== 'string') {
    throw new Error('Name is required');
  }
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 50) {
    throw new Error('Name must be between 2 and 50 characters');
  }
  return trimmed;
}

function validateAnswer(answer) {
  if (!answer || typeof answer !== 'string') {
    throw new Error('Answer is required');
  }
  const trimmed = answer.trim();
  if (trimmed.length === 0) {
    throw new Error('Answer cannot be empty');
  }
  if (trimmed.length > 500) {
    throw new Error('Answer is too long (max 500 characters)');
  }
  return trimmed;
}

async function register(req, res, next) {
  try {
    const { name } = req.body;
    const validName = validateName(name);

    const sessionId = generateSessionId();
    const contestantId = await contestantModel.createContestant(validName, sessionId);

    // Set cookie with 24 hour expiry
    res.cookie('quiz_session', sessionId, {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.json({
      success: true,
      sessionId,
      contestantId
    });
  } catch (err) {
    next(err);
  }
}

async function getStatus(req, res, next) {
  try {
    const contestant = req.contestant;

    res.json({
      name: contestant.name,
      currentQuestion: contestant.current_question,
      totalQuestions: TOTAL_QUESTIONS,
      isComplete: contestant.completed_at !== null
    });
  } catch (err) {
    next(err);
  }
}

async function getQuestion(req, res, next) {
  try {
    const contestant = req.contestant;

    if (contestant.completed_at) {
      return res.json({
        complete: true,
        message: 'Quiz completed!'
      });
    }

    const questionNumber = contestant.current_question;

    if (questionNumber > TOTAL_QUESTIONS) {
      return res.json({
        complete: true,
        message: 'All questions answered!'
      });
    }

    const question = questions.find(q => q.number === questionNumber);

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    res.json({
      questionNumber: question.number,
      category: question.category,
      emoji: question.emoji,
      text: question.question,
      maxPoints: question.maxPoints,
      totalQuestions: TOTAL_QUESTIONS
    });
  } catch (err) {
    next(err);
  }
}

async function submitAnswer(req, res, next) {
  try {
    const contestant = req.contestant;
    const { questionNumber, answer } = req.body;

    if (contestant.completed_at) {
      return res.status(400).json({ error: 'Quiz already completed' });
    }

    if (questionNumber !== contestant.current_question) {
      return res.status(400).json({ error: 'Invalid question number' });
    }

    const validAnswer = validateAnswer(answer);

    // Check if already answered
    const existing = await answerModel.getAnswer(contestant.id, questionNumber);
    if (existing) {
      return res.status(400).json({ error: 'Question already answered' });
    }

    // Save answer
    await answerModel.createAnswer(contestant.id, questionNumber, validAnswer);

    // Update current question
    const nextQuestion = questionNumber + 1;
    if (nextQuestion > TOTAL_QUESTIONS) {
      // Mark as completed
      await contestantModel.markCompleted(contestant.id);
      res.json({
        success: true,
        complete: true,
        message: 'Quiz completed!'
      });
    } else {
      await contestantModel.updateCurrentQuestion(contestant.id, nextQuestion);
      res.json({
        success: true,
        nextQuestion
      });
    }
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  getStatus,
  getQuestion,
  submitAnswer
};
