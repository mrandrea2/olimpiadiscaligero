const EVENT_YEAR = 2026;
const STORAGE_KEY = "scaligero-olimpiadi-atletica-v1";
const SESSION_KEY = "scaligero-olimpiadi-auth";
const LOGIN_USER = "preparatoriscaligero";
const LOGIN_PASSWORD = "000000";

const categories = [
  { id: "6-9", label: "6-9 anni", min: 6, max: 9 },
  { id: "10-12", label: "10-12 anni", min: 10, max: 12 },
  { id: "13-16", label: "13-16 anni", min: 13, max: 16 },
];

const genders = [
  { id: "F", label: "Femminile" },
  { id: "M", label: "Maschile" },
];

const events = [
  { key: "longJump", name: "Salto in lungo", unit: "m", mode: "higher", hint: "misura" },
  { key: "vortex", name: "Lancio vortex", unit: "m", mode: "higher", hint: "misura" },
  { key: "resistance", name: "Corsa resistenza", unit: "s", mode: "lower", hint: "tempo" },
  { key: "speed20", name: "Velocità 20 metri", unit: "s", mode: "lower", hint: "tempo" },
];

const state = {
  participants: [],
  search: "",
  categoryFilter: "all",
  genderFilter: "all",
  editingId: null,
};

let renderTimer = null;

const elements = {
  loginScreen: document.querySelector("#loginScreen"),
  loginForm: document.querySelector("#loginForm"),
  loginError: document.querySelector("#loginError"),
  appShell: document.querySelector("#appShell"),
  participantForm: document.querySelector("#participantForm"),
  athleteList: document.querySelector("#athleteList"),
  rankingsGrid: document.querySelector("#rankingsGrid"),
  statsGrid: document.querySelector("#statsGrid"),
  categoryFilter: document.querySelector("#categoryFilter"),
  genderFilter: document.querySelector("#genderFilter"),
  searchInput: document.querySelector("#searchInput"),
  logoutButton: document.querySelector("#logoutButton"),
  clearDataButton: document.querySelector("#clearDataButton"),
  printButton: document.querySelector("#printButton"),
};

function init() {
  hydrate();
  buildCategoryFilter();
  bindEvents();

  if (sessionStorage.getItem(SESSION_KEY) === "true") {
    showApp();
  } else {
    showLogin();
  }
}

function bindEvents() {
  elements.loginForm.addEventListener("submit", handleLogin);
  elements.participantForm.addEventListener("submit", handleParticipantSubmit);
  elements.athleteList.addEventListener("input", handleLiveDataInput);
  elements.rankingsGrid.addEventListener("input", handleLiveDataInput);
  elements.athleteList.addEventListener("keyup", handleLiveDataInput);
  elements.rankingsGrid.addEventListener("keyup", handleLiveDataInput);
  elements.athleteList.addEventListener("change", handleResultChange);
  elements.rankingsGrid.addEventListener("change", handleResultChange);
  elements.athleteList.addEventListener("focusout", handleResultChange);
  elements.rankingsGrid.addEventListener("focusout", handleResultChange);
  elements.athleteList.addEventListener("click", handleAthleteAction);
  elements.rankingsGrid.addEventListener("click", handleAthleteAction);

  elements.searchInput.addEventListener("input", (event) => {
    state.search = event.target.value.trim().toLowerCase();
    renderAthletes();
  });

  elements.categoryFilter.addEventListener("change", (event) => {
    state.categoryFilter = event.target.value;
    renderAthletes();
  });

  elements.genderFilter.addEventListener("change", (event) => {
    state.genderFilter = event.target.value;
    renderAthletes();
  });

  elements.logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    showLogin();
  });

  elements.clearDataButton.addEventListener("click", () => {
    const ok = window.confirm("Vuoi svuotare tutti i partecipanti e risultati salvati?");
    if (!ok) return;
    state.participants = [];
    state.editingId = null;
    save();
    render();
  });

  elements.printButton.addEventListener("click", () => window.print());
}

function handleLogin(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const username = String(formData.get("username") || "").trim();
  const password = String(formData.get("password") || "").trim();

  if (username === LOGIN_USER && password === LOGIN_PASSWORD) {
    elements.loginError.textContent = "";
    sessionStorage.setItem(SESSION_KEY, "true");
    event.currentTarget.reset();
    showApp();
    return;
  }

  elements.loginError.textContent = "Credenziali non corrette.";
}

function showLogin() {
  elements.loginScreen.classList.remove("is-hidden");
  elements.appShell.classList.add("is-hidden");
}

function showApp() {
  elements.loginScreen.classList.add("is-hidden");
  elements.appShell.classList.remove("is-hidden");
  render();
}

function hydrate() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    state.participants = Array.isArray(saved.participants)
      ? saved.participants.map(normalizeParticipant)
      : [];
  } catch {
    state.participants = [];
  }
}

function save() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      participants: state.participants,
    }),
  );
}

function normalizeParticipant(participant) {
  return {
    id: participant.id || createId(),
    name: participant.name || "",
    birthYear: Number(participant.birthYear) || "",
    gender: participant.gender === "M" ? "M" : "F",
    results: events.reduce((acc, event) => {
      const values = participant.results?.[event.key];
      acc[event.key] = Array.isArray(values) ? [values[0] || "", values[1] || "", values[2] || ""] : ["", "", ""];
      return acc;
    }, {}),
  };
}

function buildCategoryFilter() {
  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.label;
    elements.categoryFilter.append(option);
  });
}

function handleParticipantSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = String(formData.get("name") || "").trim();
  const birthYear = Number(formData.get("birthYear"));
  const gender = String(formData.get("gender") || "");

  if (!name || !birthYear || !gender) return;

  state.participants.push(
    normalizeParticipant({
      id: createId(),
      name,
      birthYear,
      gender,
      results: {},
    }),
  );

  event.currentTarget.reset();
  save();
  render();
}

function handleResultChange(event) {
  if (applyFieldChange(event.target)) {
    save();
    render();
  }
}

function handleLiveDataInput(event) {
  if (applyFieldChange(event.target)) {
    save();
    scheduleRender();
  }
}

function applyFieldChange(target) {
  if (target.matches("[data-result-input]")) {
    const participant = findParticipant(target.dataset.participantId);
    if (!participant) return false;

    const eventKey = target.dataset.eventKey;
    const attempt = Number(target.dataset.attempt);
    participant.results[eventKey][attempt] = target.value;
    return true;
  }

  if (target.matches("[data-edit-field]")) {
    const participant = findParticipant(target.dataset.participantId);
    if (!participant) return false;

    const field = target.dataset.editField;
    if (field === "birthYear") {
      participant.birthYear = Number(target.value) || participant.birthYear;
    } else if (field === "gender") {
      participant.gender = target.value === "M" ? "M" : "F";
    } else if (field === "name") {
      participant.name = target.value.trim() || participant.name;
    }
    return true;
  }

  return false;
}

function handleAthleteAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const participant = findParticipant(button.dataset.participantId);
  if (!participant) return;

  if (button.dataset.action === "delete") {
    const ok = window.confirm(`Eliminare ${participant.name}?`);
    if (!ok) return;
    state.participants = state.participants.filter((item) => item.id !== participant.id);
    if (state.editingId === participant.id) state.editingId = null;
    save();
    render();
    return;
  }

  if (button.dataset.action === "edit") {
    state.editingId = state.editingId === participant.id ? null : participant.id;
    render();
  }
}

function findParticipant(id) {
  return state.participants.find((participant) => participant.id === id);
}

function render() {
  if (renderTimer) {
    window.clearTimeout(renderTimer);
    renderTimer = null;
  }
  renderStats();
  renderAthletes();
  renderRankings();
}

function scheduleRender() {
  if (renderTimer) {
    window.clearTimeout(renderTimer);
  }

  renderTimer = window.setTimeout(() => {
    render();
  }, 450);
}

function renderStats() {
  const insideCategory = state.participants.filter((participant) => getCategory(participant)).length;
  const completedResults = state.participants.reduce((total, participant) => {
    return total + events.filter((event) => getBest(participant, event) !== null).length;
  }, 0);
  const podiumsReady = getRankingGroups().filter((group) => group.ranking.length > 0).length;

  elements.statsGrid.innerHTML = [
    statTemplate("Partecipanti", state.participants.length),
    statTemplate("In categoria", insideCategory),
    statTemplate("Podi attivi", podiumsReady),
    statTemplate("Risultati validi", completedResults),
    statTemplate("Categorie", "3"),
    statTemplate("Gare", "4"),
  ].join("");
}

function statTemplate(label, value) {
  return `
    <div class="stat-card">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;
}

function renderAthletes() {
  const visible = getFilteredParticipants();

  if (!visible.length) {
    elements.athleteList.innerHTML = `
      <div class="empty-state">
        Nessun partecipante da mostrare. Inserisci un atleta o cambia filtro.
      </div>
    `;
    return;
  }

  elements.athleteList.innerHTML = visible
    .map((participant) => athleteCardTemplate(participant, { compact: false }))
    .join("");
}

function getFilteredParticipants() {
  return state.participants
    .filter((participant) => {
      const category = getCategory(participant);
      const matchesSearch = !state.search || participant.name.toLowerCase().includes(state.search);
      const matchesCategory = state.categoryFilter === "all" || category?.id === state.categoryFilter;
      const matchesGender = state.genderFilter === "all" || participant.gender === state.genderFilter;
      return matchesSearch && matchesCategory && matchesGender;
    })
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}

function renderRankings() {
  const groups = getRankingGroups();
  elements.rankingsGrid.innerHTML = groups.map(rankingCardTemplate).join("");
}

function getRankingGroups() {
  return categories.flatMap((category) =>
    genders.map((gender) => {
      const participants = state.participants
        .filter((participant) => getCategory(participant)?.id === category.id && participant.gender === gender.id)
        .sort((a, b) => a.name.localeCompare(b.name, "it"));
      const ranking = calculateRanking(participants);
      return { category, gender, participants, ranking };
    }),
  );
}

function athleteCardTemplate(participant, options = {}) {
  const category = getCategory(participant);
  const age = getAge(participant);
  const genderLabel = getGenderLabel(participant.gender);
  const compactClass = options.compact ? " compact-card" : "";

  return `
    <article class="athlete-card${compactClass}" data-participant-card="${participant.id}">
      <div class="athlete-topline">
        <div>
          <div class="athlete-name">
            <h3>${escapeHtml(participant.name)}</h3>
          </div>
          <div class="athlete-meta">
            <span class="tag">${age} anni</span>
            <span class="tag blue">${genderLabel}</span>
            <span class="tag ${category ? "" : "warning"}">${category ? category.label : "Fuori categoria"}</span>
          </div>
        </div>
        <div class="athlete-actions">
          <button class="small-action" data-action="edit" data-participant-id="${participant.id}" type="button">
            ${state.editingId === participant.id ? "Chiudi modifica" : "Modifica"}
          </button>
          <button class="small-action danger" data-action="delete" data-participant-id="${participant.id}" type="button">
            Elimina
          </button>
        </div>
      </div>
      ${state.editingId === participant.id ? editTemplate(participant) : ""}
      <div class="results-grid">
        ${events.map((event) => eventTemplate(participant, event)).join("")}
      </div>
    </article>
  `;
}

function editTemplate(participant) {
  return `
    <div class="edit-grid">
      <label>
        Nome
        <input data-edit-field="name" data-participant-id="${participant.id}" value="${escapeAttribute(participant.name)}" />
      </label>
      <label>
        Anno
        <input data-edit-field="birthYear" data-participant-id="${participant.id}" type="number" min="2010" max="2020" value="${participant.birthYear}" />
      </label>
      <label>
        Genere
        <select data-edit-field="gender" data-participant-id="${participant.id}">
          <option value="F" ${participant.gender === "F" ? "selected" : ""}>Femminile</option>
          <option value="M" ${participant.gender === "M" ? "selected" : ""}>Maschile</option>
        </select>
      </label>
      <button class="small-action" data-action="edit" data-participant-id="${participant.id}" type="button">Fatto</button>
    </div>
  `;
}

function eventTemplate(participant, event) {
  const values = participant.results[event.key];
  const best = getBest(participant, event);
  const bestText = best === null ? "Da inserire" : `${formatNumber(best)} ${event.unit}`;

  return `
    <div class="event-box">
      <div class="event-title">
        <strong>${event.name}</strong>
        <span>${event.hint} ${event.unit}</span>
      </div>
      <div class="attempts-grid">
        ${[0, 1, 2]
          .map(
            (index) => `
              <label>
                P${index + 1}
                <input
                  inputmode="decimal"
                  data-result-input
                  data-participant-id="${participant.id}"
                  data-event-key="${event.key}"
                  data-attempt="${index}"
                  value="${escapeAttribute(values[index] || "")}"
                  placeholder="0"
                />
              </label>
            `,
          )
          .join("")}
      </div>
      <div class="best-value">
        <span>Migliore</span>
        <strong>${bestText}</strong>
      </div>
    </div>
  `;
}

function rankingCardTemplate(group) {
  const { category, gender, participants, ranking } = group;
  const podium = ranking.slice(0, 3);
  const emptyPodium = `
    <div class="empty-state">Nessun risultato valido per questa categoria.</div>
  `;

  return `
    <article class="ranking-card">
      <div class="ranking-head">
        <h3>${category.label} · ${gender.label}</h3>
        <span>${participants.length} atleti</span>
      </div>
      <div class="podium">
        ${podium.length ? podium.map((item, index) => podiumRowTemplate(item, index)).join("") : emptyPodium}
      </div>
      <div class="full-ranking">
        <h4>Classifica completa</h4>
        ${
          ranking.length
            ? ranking.map((item, index) => rankingRowTemplate(item, index)).join("")
            : '<div class="empty-state">Inserisci i risultati per generare la classifica.</div>'
        }
      </div>
      <div class="category-entry">
        <h4>Inserimento risultati di questa categoria</h4>
        <div class="category-athletes">
          ${
            participants.length
              ? participants.map((participant) => athleteCardTemplate(participant, { compact: true })).join("")
              : '<div class="empty-state">Nessun atleta inserito in questa sezione.</div>'
          }
        </div>
      </div>
    </article>
  `;
}

function podiumRowTemplate(item, index) {
  const medalClass = ["gold", "silver", "bronze"][index];
  const label = ["Oro", "Argento", "Bronzo"][index];

  return `
    <div class="podium-row">
      <span class="place ${medalClass}">${index + 1}</span>
      <div class="rank-name">
        <strong>${escapeHtml(item.participant.name)}</strong>
        <span>${label}</span>
      </div>
      <div class="score">${item.total} pt</div>
      <div class="done">${item.completed}/4 gare</div>
    </div>
  `;
}

function rankingRowTemplate(item, index) {
  const medalClass = index === 0 ? "gold" : index === 1 ? "silver" : index === 2 ? "bronze" : "";

  return `
    <div class="ranking-row">
      <span class="place ${medalClass}">${index + 1}</span>
      <div class="rank-name">
        <strong>${escapeHtml(item.participant.name)}</strong>
        <span>${item.firsts} vittorie · ${item.seconds} secondi · ${item.thirds} terzi</span>
      </div>
      <div class="score">${item.total} pt</div>
      <div class="done">${item.completed}/4 gare</div>
    </div>
  `;
}

function calculateRanking(participants) {
  const rows = participants.map((participant) => ({
    participant,
    total: 0,
    completed: 0,
    firsts: 0,
    seconds: 0,
    thirds: 0,
  }));

  events.forEach((event) => {
    const ranked = participants
      .map((participant) => ({ participant, best: getBest(participant, event) }))
      .filter((item) => item.best !== null)
      .sort((a, b) => (event.mode === "higher" ? b.best - a.best : a.best - b.best));

    let rank = 0;
    let previousBest = null;

    ranked.forEach((item, index) => {
      if (previousBest === null || item.best !== previousBest) {
        rank = index + 1;
        previousBest = item.best;
      }

      const row = rows.find((candidate) => candidate.participant.id === item.participant.id);
      if (!row) return;

      const points = ranked.length - rank + 1;
      row.total += points;
      row.completed += 1;
      if (rank === 1) row.firsts += 1;
      if (rank === 2) row.seconds += 1;
      if (rank === 3) row.thirds += 1;
    });
  });

  return rows
    .filter((row) => row.total > 0)
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.firsts !== a.firsts) return b.firsts - a.firsts;
      if (b.seconds !== a.seconds) return b.seconds - a.seconds;
      if (b.thirds !== a.thirds) return b.thirds - a.thirds;
      if (b.completed !== a.completed) return b.completed - a.completed;
      return a.participant.name.localeCompare(b.participant.name, "it");
    });
}

function getAge(participant) {
  return EVENT_YEAR - Number(participant.birthYear);
}

function getCategory(participant) {
  const age = getAge(participant);
  return categories.find((category) => age >= category.min && age <= category.max) || null;
}

function getGenderLabel(gender) {
  return genders.find((item) => item.id === gender)?.label || "Non indicato";
}

function getBest(participant, event) {
  const values = participant.results[event.key]
    .map(parseResultValue)
    .filter((value) => value !== null && value > 0);

  if (!values.length) return null;
  return event.mode === "higher" ? Math.max(...values) : Math.min(...values);
}

function parseResultValue(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).replace(",", ".").trim();
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value) {
  return new Intl.NumberFormat("it-IT", {
    maximumFractionDigits: 2,
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `athlete-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

init();
