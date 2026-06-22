"use strict";

const QUESTION_TIME = 120;
const BASE_SCORE = 100;

const screens = {
  loading: document.querySelector("#loading-screen"),
  error: document.querySelector("#error-screen"),
  game: document.querySelector("#game-screen"),
  result: document.querySelector("#result-screen"),
};

const elements = {
  loadingMessage: document.querySelector("#loading-message"),
  errorMessage: document.querySelector("#error-message"),
  retryButton: document.querySelector("#retry-button"),
  currentNumber: document.querySelector("#current-number"),
  totalNumber: document.querySelector("#total-number"),
  timerPanel: document.querySelector("#timer-panel"),
  timer: document.querySelector("#timer"),
  score: document.querySelector("#score"),
  progressBar: document.querySelector("#progress-bar"),
  questionId: document.querySelector("#question-id"),
  comboDisplay: document.querySelector("#combo-display"),
  questionTitle: document.querySelector("#question-title"),
  passage: document.querySelector("#passage"),
  choices: document.querySelector("#choices"),
  feedback: document.querySelector("#feedback"),
  feedbackBanner: document.querySelector("#feedback-banner"),
  answerPanel: document.querySelector("#answer-panel"),
  correctAnswer: document.querySelector("#correct-answer"),
  explanation: document.querySelector("#explanation"),
  nextButton: document.querySelector("#next-button"),
  battleEffect: document.querySelector("#battle-effect"),
  grade: document.querySelector("#grade"),
  resultTotal: document.querySelector("#result-total"),
  resultCorrect: document.querySelector("#result-correct"),
  resultWrong: document.querySelector("#result-wrong"),
  resultRate: document.querySelector("#result-rate"),
  resultScore: document.querySelector("#result-score"),
  resultCombo: document.querySelector("#result-combo"),
  restartButton: document.querySelector("#restart-button"),
};

const state = {
  questions: [],
  currentIndex: 0,
  score: 0,
  combo: 0,
  maxCombo: 0,
  correctCount: 0,
  wrongCount: 0,
  timeLeft: QUESTION_TIME,
  timerId: null,
  answered: false,
};

function showScreen(name) {
  Object.entries(screens).forEach(([key, screen]) => {
    screen.classList.toggle("hidden", key !== name);
  });
}

async function loadQuestions() {
  stopTimer();
  showScreen("loading");
  elements.loadingMessage.textContent = "문제 데이터를 불러오는 중...";

  try {
    const response = await fetch(`blank_questions.json?t=${Date.now()}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    validateQuestions(data);
    state.questions = data;
    startGame();
  } catch (error) {
    console.error("Question loading failed:", error);
    elements.errorMessage.textContent =
      "blank_questions.json을 불러오지 못했습니다. 로컬 웹 서버로 실행했는지 확인해 주세요.";
    showScreen("error");
  }
}

function validateQuestions(data) {
  if (!Array.isArray(data) || data.length !== 21) {
    throw new Error("Expected exactly 21 questions.");
  }

  data.forEach((question) => {
    const validChoices =
      Array.isArray(question.choices) &&
      question.choices.length === 5 &&
      question.choices.every(
        (choice) => typeof choice.label === "string" && typeof choice.text === "string",
      );
    const correctChoice = question.choices?.find(
      (choice) => choice.label === question.correct_label,
    );

    if (
      !question.id ||
      !question.passage ||
      !question.korean_explanation ||
      !validChoices ||
      !correctChoice ||
      correctChoice.text !== question.blank_answer
    ) {
      throw new Error(`Invalid question data: ${question.id ?? "unknown"}`);
    }
  });
}

function resetState() {
  state.currentIndex = 0;
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.correctCount = 0;
  state.wrongCount = 0;
  state.timeLeft = QUESTION_TIME;
  state.answered = false;
}

function startGame() {
  resetState();
  elements.totalNumber.textContent = state.questions.length;
  showScreen("game");
  renderQuestion();
}

function renderQuestion() {
  stopTimer();
  state.answered = false;
  state.timeLeft = QUESTION_TIME;

  const question = state.questions[state.currentIndex];
  elements.currentNumber.textContent = state.currentIndex + 1;
  elements.score.textContent = state.score;
  elements.questionId.textContent = `No. ${question.source_number}`;
  elements.questionTitle.textContent = question.title;
  elements.progressBar.style.width = `${((state.currentIndex + 1) / state.questions.length) * 100}%`;
  updateCombo();
  updateTimer();

  const parts = question.passage.split("__________");
  elements.passage.replaceChildren(
    document.createTextNode(parts[0]),
    createBlankToken(),
    document.createTextNode(parts[1] ?? ""),
  );

  elements.choices.replaceChildren(
    ...question.choices.map((choice) => createChoiceButton(choice)),
  );

  elements.feedback.className = "feedback hidden";
  elements.answerPanel.classList.add("hidden");
  elements.feedbackBanner.textContent = "";
  elements.correctAnswer.textContent = "";
  elements.explanation.textContent = "";
  elements.nextButton.textContent =
    state.currentIndex === state.questions.length - 1 ? "결과 보기" : "다음 문제";

  startTimer();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function createBlankToken() {
  const token = document.createElement("span");
  token.className = "blank-token";
  token.textContent = "__________";
  return token;
}

function createChoiceButton(choice) {
  const button = document.createElement("button");
  const label = document.createElement("span");
  const text = document.createElement("span");

  button.className = "choice-button";
  button.type = "button";
  button.dataset.label = choice.label;
  button.addEventListener("click", () => judgeAnswer(choice.label));

  label.className = "choice-label";
  label.textContent = choice.label;
  text.className = "choice-text";
  text.textContent = choice.text;

  button.append(label, text);
  return button;
}

function startTimer() {
  stopTimer();
  state.timerId = window.setInterval(() => {
    state.timeLeft -= 1;
    updateTimer();

    if (state.timeLeft <= 0) {
      stopTimer();
      handleTimeout();
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateTimer() {
  elements.timer.textContent = state.timeLeft;
  elements.timerPanel.classList.toggle("danger", state.timeLeft <= 30);
}

function judgeAnswer(selectedLabel) {
  if (state.answered) return;

  const question = state.questions[state.currentIndex];
  const isCorrect = selectedLabel === question.correct_label;
  finishQuestion({ selectedLabel, isCorrect, timedOut: false });
}

function handleTimeout() {
  if (state.answered) return;
  finishQuestion({ selectedLabel: null, isCorrect: false, timedOut: true });
}

function finishQuestion({ selectedLabel, isCorrect, timedOut }) {
  state.answered = true;
  stopTimer();

  const question = state.questions[state.currentIndex];
  const buttons = [...elements.choices.querySelectorAll(".choice-button")];

  buttons.forEach((button) => {
    button.disabled = true;

    if (button.dataset.label === question.correct_label) {
      button.classList.add("correct");
    } else if (button.dataset.label === selectedLabel) {
      button.classList.add("wrong");
    } else {
      button.classList.add("dimmed");
    }
  });

  if (isCorrect) {
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.correctCount += 1;

    const comboBonus = state.combo >= 2 ? (state.combo - 1) * 10 : 0;
    state.score += BASE_SCORE + comboBonus;
    elements.feedback.className = "feedback correct-feedback";
    elements.feedbackBanner.textContent =
      comboBonus > 0
        ? `정답! +${BASE_SCORE} / COMBO BONUS +${comboBonus}`
        : `정답! +${BASE_SCORE}`;
    showBattleEffect("CRITICAL HIT!", "critical");
  } else {
    state.combo = 0;
    state.wrongCount += 1;
    elements.feedback.className = "feedback wrong-feedback";
    elements.feedbackBanner.textContent = timedOut ? "TIME OUT — 오답 처리" : "DAMAGE — 오답";
    elements.correctAnswer.textContent = `${question.correct_label}. ${question.blank_answer}`;
    elements.explanation.textContent = question.korean_explanation;
    elements.answerPanel.classList.remove("hidden");
    showBattleEffect(timedOut ? "TIME OUT!" : "DAMAGE!", "damage");
    screens.game.classList.add("screen-shake");
    window.setTimeout(() => screens.game.classList.remove("screen-shake"), 350);
  }

  elements.score.textContent = state.score;
  updateCombo();
  elements.feedback.classList.remove("hidden");
  elements.nextButton.focus({ preventScroll: true });
  elements.feedback.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function updateCombo() {
  elements.comboDisplay.textContent = `COMBO ${state.combo}`;
  elements.comboDisplay.classList.toggle("active", state.combo > 0);
}

function showBattleEffect(message, className) {
  elements.battleEffect.className = "battle-effect";
  elements.battleEffect.textContent = message;
  void elements.battleEffect.offsetWidth;
  elements.battleEffect.classList.add(className);
}

function goToNextQuestion() {
  if (!state.answered) return;

  if (state.currentIndex >= state.questions.length - 1) {
    showResults();
    return;
  }

  state.currentIndex += 1;
  renderQuestion();
}

function showResults() {
  stopTimer();
  const total = state.questions.length;
  const rate = Math.round((state.correctCount / total) * 100);
  const grade = calculateGrade(rate);

  elements.grade.textContent = grade;
  elements.resultTotal.textContent = total;
  elements.resultCorrect.textContent = state.correctCount;
  elements.resultWrong.textContent = state.wrongCount;
  elements.resultRate.textContent = `${rate}%`;
  elements.resultScore.textContent = state.score;
  elements.resultCombo.textContent = state.maxCombo;

  showScreen("result");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function calculateGrade(rate) {
  if (rate >= 90) return "S";
  if (rate >= 80) return "A";
  if (rate >= 70) return "B";
  if (rate >= 60) return "C";
  return "D";
}

elements.nextButton.addEventListener("click", goToNextQuestion);
elements.restartButton.addEventListener("click", startGame);
elements.retryButton.addEventListener("click", loadQuestions);

loadQuestions();
