// Gamemaster Dashboard

const contestantsGrid = document.getElementById('contestants-grid');
const totalContestantsEl = document.getElementById('total-contestants');
const completedCountEl = document.getElementById('completed-count');
const winnerBanner = document.getElementById('winner-banner');
const winnerNameEl = document.getElementById('winner-name');
const winnerScoreEl = document.getElementById('winner-score');
const refreshBtn = document.getElementById('refresh-btn');
const modal = document.getElementById('contestant-modal');
const modalContestantName = document.getElementById('modal-contestant-name');
const answersList = document.getElementById('answers-list');
const closeModalBtn = document.getElementById('close-modal');

let contestants = [];

async function loadOverview() {
  try {
    const response = await fetch('/api/gamemaster/overview');
    const data = await response.json();

    contestants = data.contestants;

    updateStats(data);
    displayContestants(data.contestants);

    if (data.winner) {
      showWinner(data.winner);
    }
  } catch (err) {
    console.error('Load overview error:', err);
  }
}

function updateStats(data) {
  totalContestantsEl.textContent = data.contestants.length;

  const completedCount = data.contestants.filter(c => c.isComplete).length;
  completedCountEl.textContent = completedCount;
}

function showWinner(winner) {
  winnerNameEl.textContent = winner.name;
  winnerScoreEl.textContent = winner.score;
  winnerBanner.classList.add('show');
}

function displayContestants(contestants) {
  if (contestants.length === 0) {
    contestantsGrid.innerHTML = '<p style="text-align: center; color: var(--text-dim);">Ingen deltakere ennå...</p>';
    return;
  }

  contestantsGrid.innerHTML = contestants.map(c => `
    <div class="contestant-card" data-id="${c.id}">
      <h3>${c.name}</h3>
      <span class="status ${c.isComplete ? 'complete' : 'in-progress'}">
        ${c.isComplete ? 'Fullført' : 'Pågår'}
      </span>
      <div class="progress">📊 ${c.progress} besvart</div>
      <div class="score">💰 Poengsum: ${c.totalScore} poeng</div>
      <button class="view-btn" onclick="viewContestant(${c.id})">
        Se svar & vurder
      </button>
    </div>
  `).join('');
}

async function viewContestant(contestantId) {
  try {
    const response = await fetch(`/api/gamemaster/contestant/${contestantId}`);
    const data = await response.json();

    modalContestantName.textContent = data.contestant.name;
    displayAnswers(data.answers);
    modal.classList.add('show');
  } catch (err) {
    console.error('Load contestant error:', err);
    alert('Kunne ikke laste deltaker');
  }
}

function displayAnswers(answers) {
  if (answers.length === 0) {
    answersList.innerHTML = '<p>Ingen svar ennå</p>';
    return;
  }

  answersList.innerHTML = answers.map(a => {
    const isScored = a.pointsAwarded !== null;
    const buttons = [];

    for (let i = 0; i <= a.maxPoints; i++) {
      const isSelected = a.pointsAwarded === i;
      buttons.push(`
        <button
          class="${isSelected ? 'selected' : ''}"
          onclick="scoreAnswer(${a.questionNumber}, ${i})"
        >
          ${i} ${i === a.maxPoints ? '(Full)' : ''} pt
        </button>
      `);
    }

    return `
      <div class="answer-item ${isScored ? 'scored' : ''}" data-question="${a.questionNumber}">
        <div class="answer-header">
          <span class="question-number">Spørsmål ${a.questionNumber}</span>
          <span>${a.emoji} ${a.category}</span>
        </div>

        <div class="question">${a.questionText}</div>

        <div class="answer-details">
          <div class="answer-row">
            <span class="label">Riktig svar:</span>
            <span class="value correct">${a.correctAnswer}</span>
          </div>
          <div class="answer-row">
            <span class="label">Deltaker svar:</span>
            <span class="value contestant">${a.contestantAnswer}</span>
          </div>
          <div class="answer-row">
            <span class="label">Maks poeng:</span>
            <span class="value">${a.maxPoints}p</span>
          </div>
          ${a.acceptableAnswers.length > 0 ? `
          <div class="answer-row">
            <span class="label">Aksepterte svar:</span>
            <span class="value">${a.acceptableAnswers.join(', ')}</span>
          </div>
          ` : ''}
        </div>

        <div class="scoring-buttons">
          ${buttons.join('')}
        </div>
      </div>
    `;
  }).join('');
}

async function scoreAnswer(questionNumber, points) {
  const contestantId = getCurrentContestantId();

  if (!contestantId) {
    console.error('No contestant ID found');
    return;
  }

  try {
    const response = await fetch('/api/gamemaster/score', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contestantId,
        questionNumber,
        points
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to score answer');
    }

    // Update UI
    const answerItem = document.querySelector(`[data-question="${questionNumber}"]`);
    if (answerItem) {
      answerItem.classList.add('scored');

      // Update button states
      const buttons = answerItem.querySelectorAll('.scoring-buttons button');
      buttons.forEach((btn, index) => {
        if (index === points) {
          btn.classList.add('selected');
        } else {
          btn.classList.remove('selected');
        }
      });
    }

    // Reload overview to update scores
    await loadOverview();
  } catch (err) {
    console.error('Score answer error:', err);
    alert(err.message || 'Kunne ikke lagre poeng');
  }
}

function getCurrentContestantId() {
  const modalName = modalContestantName.textContent;
  const contestant = contestants.find(c => c.name === modalName);
  return contestant ? contestant.id : null;
}

function closeModal() {
  modal.classList.remove('show');
  answersList.innerHTML = '';
}

// Event listeners
refreshBtn.addEventListener('click', loadOverview);
closeModalBtn.addEventListener('click', closeModal);

modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    closeModal();
  }
});

// Make functions globally available
window.viewContestant = viewContestant;
window.scoreAnswer = scoreAnswer;

// Initialize and auto-refresh
loadOverview();
setInterval(loadOverview, 5000); // Refresh every 5 seconds
