// ============================================================
// Логика приложения «Изучение ПДД»
// ------------------------------------------------------------
// Хранение статистики: localStorage браузера (ключ "pdd-stats").
// Структура статистики:
//   { answered: N, correct: N, wrongIds: [id, ...], lastSession: {...} }
// ============================================================

const STORAGE_KEY = "pdd-stats";

// ---------- Состояние ----------
let state = {
  questions: [],      // вопросы текущего режима (перемешаны)
  index: 0,           // текущий вопрос
  correctCount: 0,
  wrongInSession: [], // id вопросов с ошибкой в текущем режиме
  modeName: "",
};

// ---------- Статистика ----------
function loadStats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function saveStats(stats) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

function recordAnswer(isCorrect, questionId) {
  const stats = loadStats();
  stats.answered = (stats.answered || 0) + 1;
  if (isCorrect) {
    stats.correct = (stats.correct || 0) + 1;
    // если вопрос был в списке ошибок — убираем
    if (stats.wrongIds) {
      stats.wrongIds = stats.wrongIds.filter((id) => id !== questionId);
    }
  } else {
    stats.wrongIds = stats.wrongIds || [];
    if (!stats.wrongIds.includes(questionId)) stats.wrongIds.push(questionId);
  }
  saveStats(stats);
}

// ---------- Утилиты ----------
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function $(id) {
  return document.getElementById(id);
}

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-" + name).classList.add("active");
  window.scrollTo(0, 0);
}

// ---------- Главный экран ----------
function renderHome() {
  const stats = loadStats();
  const answered = stats.answered || 0;
  const correct = stats.correct || 0;
  const wrong = (stats.wrongIds || []).length;
  const percent = answered > 0 ? Math.round((correct / answered) * 100) : 0;

  $("home-stats").innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${answered}</div>
      <div class="stat-label">отвечено вопросов</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${percent}%</div>
      <div class="stat-label">точность ответов</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${wrong}</div>
      <div class="stat-label">ошибок в базе</div>
    </div>
  `;

  // Список режимов: «Все вопросы» + по темам + «Только ошибки»
  const modes = [{ name: "Все вопросы", questions: QUESTIONS }];

  for (const topic of TOPICS) {
    const qs = QUESTIONS.filter((q) => q.topic === topic);
    if (qs.length > 0) modes.push({ name: topic, questions: qs });
  }

  const wrongQuestions = QUESTIONS.filter((q) =>
    (stats.wrongIds || []).includes(q.id)
  );
  if (wrongQuestions.length > 0) {
    modes.push({ name: "Работа над ошибками", questions: wrongQuestions });
  }

  const list = $("mode-list");
  list.innerHTML = "";
  for (const mode of modes) {
    const btn = document.createElement("button");
    btn.className = "mode-btn";
    btn.innerHTML = `<span>${mode.name}</span><span class="mode-count">${mode.questions.length} вопросов</span>`;
    btn.addEventListener("click", () => startQuiz(mode.name, mode.questions));
    list.appendChild(btn);
  }
}

// ---------- Прохождение теста ----------
function startQuiz(modeName, questions) {
  state.questions = shuffle(questions);
  state.index = 0;
  state.correctCount = 0;
  state.wrongInSession = [];
  state.modeName = modeName;
  showScreen("quiz");
  renderQuestion();
}

function renderQuestion() {
  const q = state.questions[state.index];
  const total = state.questions.length;

  $("progress-text").textContent = `Вопрос ${state.index + 1} из ${total}`;
  $("progress-fill").style.width = ((state.index) / total) * 100 + "%";
  $("topic-badge").textContent = q.topic;
  $("question-text").textContent = q.question;

  // Картинка (если есть)
  const imgBox = $("question-image");
  imgBox.innerHTML = q.image
    ? `<img src="${q.image}" alt="К картинке вопросу" referrerpolicy="no-referrer" loading="lazy">`
    : "";

  // Варианты ответа
  const answersBox = $("answers");
  answersBox.innerHTML = "";
  q.answers.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.className = "answer-btn";
    btn.textContent = text;
    btn.addEventListener("click", () => answerQuestion(i));
    answersBox.appendChild(btn);
  });

  // Скрыть обратную связь и кнопку «Далее»
  const fb = $("feedback");
  fb.className = "feedback";
  fb.textContent = "";
  $("btn-next").classList.add("hidden");
}

function answerQuestion(chosen) {
  const q = state.questions[state.index];
  const isCorrect = chosen === q.correct;

  // Заблокировать все кнопки и подсветить правильный/неправильный ответ
  const buttons = $("answers").querySelectorAll(".answer-btn");
  buttons.forEach((btn, i) => {
    btn.disabled = true;
    if (i === q.correct) btn.classList.add("correct");
    if (i === chosen && !isCorrect) btn.classList.add("wrong");
  });

  // Обратная связь
  const fb = $("feedback");
  if (isCorrect) {
    fb.className = "feedback ok show";
    fb.textContent = "Верно!" + (q.explain ? " " + q.explain : "");
  } else {
    fb.className = "feedback bad show";
    fb.textContent =
      "Неверно. Правильный ответ: «" + q.answers[q.correct] + "»." +
      (q.explain ? " " + q.explain : "");
    state.wrongInSession.push(q.id);
  }

  if (isCorrect) state.correctCount++;
  recordAnswer(isCorrect, q.id);
  $("btn-next").classList.remove("hidden");
}

function nextQuestion() {
  state.index++;
  if (state.index >= state.questions.length) {
    showResult();
  } else {
    renderQuestion();
  }
}

// ---------- Экран результатов ----------
function showResult() {
  const total = state.questions.length;
  const correct = state.correctCount;
  const percent = Math.round((correct / total) * 100);

  $("result-title").textContent = state.modeName + " — результат";
  $("result-score").textContent = `${correct} из ${total} (${percent}%)`;

  let details = "";
  if (state.wrongInSession.length === 0) {
    details = "Все ответы верные. Отличный результат!";
  } else {
    const wrongQuestions = QUESTIONS.filter((q) =>
      state.wrongInSession.includes(q.id)
    );
    details =
      "Ошибки в этом режиме (" + wrongQuestions.length +
      "). Они добавлены в раздел «Работа над ошибками» на главном экране.";
  }
  $("result-details").textContent = details;

  // Кнопка «Повторить ошибки» активна только если были ошибки
  $("btn-retry").style.display =
    state.wrongInSession.length > 0 ? "" : "none";

  showScreen("result");
}

// ---------- Инициализация ----------
document.addEventListener("DOMContentLoaded", () => {
  renderHome();

  $("btn-next").addEventListener("click", nextQuestion);
  $("btn-quit").addEventListener("click", () => {
    renderHome();
    showScreen("home");
  });
  $("btn-home").addEventListener("click", () => {
    renderHome();
    showScreen("home");
  });
  $("btn-retry").addEventListener("click", () => {
    const stats = loadStats();
    const wrongQuestions = QUESTIONS.filter((q) =>
      (stats.wrongIds || []).includes(q.id)
    );
    startQuiz("Работа над ошибками", wrongQuestions);
  });
});