// Contestant Quiz Interface

const progressBar = document.getElementById('progress-bar');
const questionCard = document.getElementById('question-card');
const completionMessage = document.getElementById('completion-message');
const errorMessage = document.getElementById('error-message');
const emojiEl = document.getElementById('emoji');
const categoryName = document.getElementById('category-name');
const questionText = document.getElementById('question-text');
const pointsIndicator = document.getElementById('points-indicator');
const answerForm = document.getElementById('answer-form');
const answerInput = document.getElementById('answer-input');
const submitBtn = document.getElementById('submit-btn');

let currentQuestion = null;

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.add('show');
  setTimeout(() => {
    errorMessage.classList.remove('show');
  }, 5000);
}

async function checkSession() {
  try {
    const response = await fetch('/api/contestant/status', {
      credentials: 'include'
    });

    if (!response.ok) {
      window.location.href = '/';
      return false;
    }

    const data = await response.json();

    if (data.isComplete) {
      showCompletion();
      return false;
    }

    return true;
  } catch (err) {
    console.error('Session check failed:', err);
    window.location.href = '/';
    return false;
  }
}

async function loadQuestion() {
  try {
    const response = await fetch('/api/contestant/question', {
      credentials: 'include'
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to load question');
    }

    const data = await response.json();

    if (data.complete) {
      showCompletion();
      return;
    }

    currentQuestion = data;
    displayQuestion(data);
  } catch (err) {
    console.error('Load question error:', err);
    showError(err.message || 'Kunne ikke laste spørsmål');
  }
}

function displayQuestion(question) {
  progressBar.textContent = `Spørsmål ${question.questionNumber} av ${question.totalQuestions}`;
  emojiEl.textContent = question.emoji;
  categoryName.textContent = question.category;
  questionText.textContent = question.text;
  pointsIndicator.textContent = `Maks poeng: ${question.maxPoints}p`;

  answerInput.value = '';
  answerInput.focus();
}

function showCompletion() {
  questionCard.style.display = 'none';
  completionMessage.style.display = 'block';
}

answerForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!currentQuestion) {
    showError('Ingen aktivt spørsmål');
    return;
  }

  const answer = answerInput.value.trim();

  if (!answer) {
    showError('Vennligst skriv inn et svar');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="loading"></span> Sender...';

  try {
    const response = await fetch('/api/contestant/answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        questionNumber: currentQuestion.questionNumber,
        answer: answer
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to submit answer');
    }

    if (data.complete) {
      showCompletion();
    } else {
      // Auto-advance to next question
      await loadQuestion();
    }
  } catch (err) {
    console.error('Submit answer error:', err);
    showError(err.message || 'Kunne ikke sende svar');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send svar →';
  }
});

// Initialize
(async () => {
  const sessionValid = await checkSession();
  if (sessionValid) {
    await loadQuestion();
  }
})();
