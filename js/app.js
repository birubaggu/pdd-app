// ============================================================
// Логика приложения «Изучение ПДД»
// ------------------------------------------------------------
// Хранение статистики: localStorage браузера (ключ "pdd-stats").
// Структура статистики:
//   { answered: N, correct: N, wrongIds: [id, ...], lastSession: {...} }
// ============================================================

const STORAGE_KEY = "pdd-stats";

// ---------- Группировка тем по секциям ----------
// Порядок и состав секций точно повторяют 7 тем программы автошколы
// (темы предмета «Правила дорожного движения», как в книге/учебнике).
// Глава 4 «Пешеходы» пока отсутствует — в источнике 0 вопросов (задача №2).
const TOPIC_GROUPS = [
  { name: "Тема 1. Основные понятия и обязанности", topics: [
    "Глава 1. Общие положения",
    "Глава 2. Права и обязанности участников дорожного движения",
    "Глава 3. Права и обязанности водителей",
    "Глава 5. Обязанности пассажиров",
    "Глава 6. Права водителей автомобилей специального назначения",
  ]},
  { name: "Тема 2. Дорожные знаки и разметка", topics: [
    "Приложение 2. Дорожные знаки",
    "Приложение 3. Дорожная разметка",
  ]},
  { name: "Тема 3. Перекрёстки и приоритет", topics: [
    "Глава 7. Сигналы регулировщика и светофоров",
    "Глава 13. Проезд перекрестков",
  ]},
  { name: "Тема 4. Порядок движения и стоянка", topics: [
    "Глава 8. Применение аварийной сигнализации и знака аварийной остановки",
    "Глава 9. Маневрирование",
    "Глава 10. Расположение транспортных средств на проезжей части",
    "Глава 11. Скорость движения транспортных средств",
    "Глава 12. Обгон, встречный разъезд",
    "Глава 19. Остановка и стоянка транспортных средств",
  ]},
  { name: "Тема 5. Пешеходы и особые условия", topics: [
    "Глава 14. Пешеходные переходы и остановочные пункты",
    "Глава 15. Преимущество маршрутных транспортных средств",
    "Глава 16. Движение через железнодорожные переезды",
    "Глава 17. Движение по автомагистралям",
    "Глава 18. Движение в жилых и пешеходных зонах",
    "Глава 20. Движение на велосипедах и мопедах",
    "Глава 21. Движение гужевых транспортных средств и всадников",
    "Глава 22. Пользование внешними световыми приборами",
    "Глава 23. Перевозка пассажиров",
    "Глава 24. Перевозка грузов",
    "Глава 25. Буксировка механических транспортных средств",
  ]},
  { name: "Тема 6. Допуск ТС и неисправности", topics: [
    "Глава 26. Основные положения о допуске к участию в движении",
    "Приложение 4. Перечень неисправностей",
  ]},
  { name: "Тема 7. Практическое применение ПДД", topics: [
    "Комплексный тест 1 (главы 1–6)",
    "Комплексный тест 2 (главы 7–13)",
    "Комплексный тест 3 (главы 14–19)",
    "Комплексный тест 4 (главы 20–26)",
  ]},
];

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

  // Быстрый старт: «Все вопросы» + «Работа над ошибками»
  const wrongQuestions = QUESTIONS.filter((q) =>
    (stats.wrongIds || []).includes(q.id)
  );

  const quick = $("quick-cards");
  quick.innerHTML = "";
  addQuickCard("Все вопросы", QUESTIONS.length, () =>
    startQuiz("Все вопросы", QUESTIONS)
  );
  addQuickCard("Экзамен", 10, () =>
    startQuiz("Экзамен", shuffle(QUESTIONS).slice(0, 10))
  );
  if (wrongQuestions.length > 0) {
    addQuickCard("Работа над ошибками", wrongQuestions.length, () =>
      startQuiz("Работа над ошибками", wrongQuestions)
    );
  }

  // Темы по секциям + поиск
  renderTopicGroups("");
  const search = $("topic-search");
  search.value = "";
  search.oninput = () => renderTopicGroups(search.value.trim().toLowerCase());
}

function addQuickCard(title, count, onClick) {
  const card = document.createElement("button");
  card.className = "quick-card";
  card.innerHTML = `
    <span class="quick-title">${title}</span>
    <span class="quick-count">${count} вопросов</span>
  `;
  card.addEventListener("click", onClick);
  $("quick-cards").appendChild(card);
}

// Рендер сворачиваемых секций тем. filter — подстрока поиска (в нижнем регистре).
function renderTopicGroups(filter) {
  const box = $("topic-groups");
  box.innerHTML = "";

  for (const group of TOPIC_GROUPS) {
    const topics = filter
      ? group.topics.filter((t) => t.toLowerCase().includes(filter))
      : group.topics;
    if (topics.length === 0) continue;

    const totalQ = topics.reduce(
      (sum, t) => sum + QUESTIONS.filter((q) => q.topic === t).length,
      0
    );

    const sec = document.createElement("div");
    sec.className = "topic-group" + (filter ? " open" : "");

    const header = document.createElement("button");
    header.className = "group-header";
    header.innerHTML = `
      <span class="group-name">${group.name}</span>
      <span class="group-meta">
        <span class="mode-count">${totalQ} вопр.</span>
        <span class="group-chevron">▾</span>
      </span>
    `;
    header.addEventListener("click", () => sec.classList.toggle("open"));

    const body = document.createElement("div");
    body.className = "group-body";
    for (const topic of topics) {
      const qs = QUESTIONS.filter((q) => q.topic === topic);
      if (qs.length === 0) continue;
      const btn = document.createElement("button");
      btn.className = "mode-btn";
      btn.innerHTML = `<span>${topic}</span><span class="mode-count">${qs.length} вопросов</span>`;
      btn.addEventListener("click", () => startQuiz(topic, qs));
      body.appendChild(btn);
    }

    sec.appendChild(header);
    sec.appendChild(body);
    box.appendChild(sec);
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