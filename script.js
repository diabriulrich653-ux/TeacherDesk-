
const SUBJECTS = [
  "Expression Orale",
  "Kaorengo",
  "G-EEla",
  "Naando",
  "gulsgo",
  "Kelg-n-gulsga",
  "Récitation -chant",
  "Exercice sensorielle",
  "Guess-n-gulsga"
];

const STORAGE_KEY = "teacherdesk-data-v1";
const trimesterNames = {
  1: "1er trimestre",
  2: "2e trimestre",
  3: "3e trimestre"
};

function emptyData() {
  return {
    students: [],
    grades: { "1": {}, "2": {}, "3": {} },
    activeTrimester: "1"
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved || !Array.isArray(saved.students) || !saved.grades) {
      return emptyData();
    }

    for (const t of ["1", "2", "3"]) {
      saved.grades[t] ||= {};
    }

    saved.activeTrimester = ["1", "2", "3"].includes(String(saved.activeTrimester))
      ? String(saved.activeTrimester)
      : "1";

    return saved;
  } catch {
    return emptyData();
  }
}

let data = loadData();
let editingStudentId = null;
let currentStudentIndex = 0;
let pendingDeleteId = null;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderAll();
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getMarks(studentId, trimester = data.activeTrimester) {
  const marks = data.grades[trimester][studentId] || {};

  return SUBJECTS.map(subject => {
    const value = marks[subject];

    return value === "" || value === undefined || value === null
      ? null
      : Number(value);
  });
}

// Calcul du total des 9 matières sur 90
function getTotal(studentId, trimester = data.activeTrimester) {
  const marks = getMarks(studentId, trimester);

  if (marks.some(mark => mark === null || !Number.isFinite(mark))) {
    return null;
  }

  return marks.reduce((sum, mark) => sum + mark, 0);
}

// Calcul de la moyenne sur 10
function getAverage(studentId, trimester = data.activeTrimester) {
  const total = getTotal(studentId, trimester);

  return total === null ? null : total / SUBJECTS.length;
}

function formatAverage(value) {
  return value === null ? "—" : value.toFixed(2).replace(".", ",");
}

function formatTotal(value) {
  if (value === null) return "—";

  return String(Number(value.toFixed(2))).replace(".", ",");
}

function getRanked(trimester = data.activeTrimester) {
  return data.students
    .map(student => ({
      ...student,
      total: getTotal(student.id, trimester),
      average: getAverage(student.id, trimester)
    }))
    .filter(student => student.average !== null)
    .sort((a, b) =>
      b.average - a.average || a.name.localeCompare(b.name, "fr")
    );
}

function getSummary(trimester = data.activeTrimester) {
  const ranked = getRanked(trimester);

  const average = ranked.length
    ? ranked.reduce((sum, student) => sum + student.average, 0) / ranked.length
    : null;

  return {
    ranked,
    average,
    best: ranked.length ? ranked[0] : null,
    lowest: ranked.length ? ranked[ranked.length - 1] : null,
    completed: ranked.length
  };
}

function showView(name) {
  $$(".view").forEach(view =>
    view.classList.toggle("active", view.id === `${name}View`)
  );

  $$(".nav-btn").forEach(button =>
    button.classList.toggle("active", button.dataset.view === name)
  );

  if (name === "grades") renderGradeEditor();
  if (name === "results") renderResults();
  if (name === "history") renderHistory();
  if (name === "students") renderStudents();
}

function renderDashboard() {
  const summary = getSummary();

  $("#dashboardTrimester").textContent = trimesterNames[data.activeTrimester];
  $("#studentCount").textContent = data.students.length;
  $("#classAverage").textContent = formatAverage(summary.average);
  $("#completedCount").textContent =
    `${summary.completed}/${data.students.length}`;

  $("#bestStudent").textContent = summary.best
    ? `${summary.best.name} — ${formatTotal(summary.best.total)} / 90 · ${formatAverage(summary.best.average)} / 10`
    : "Aucun résultat complet pour le moment.";
}

function renderStudents() {
  const query = $("#studentSearch").value.trim().toLocaleLowerCase("fr");

  const filtered = data.students.filter(student =>
    student.name.toLocaleLowerCase("fr").includes(query)
  );

  $("#studentListCount").textContent =
    `${filtered.length} élève${filtered.length > 1 ? "s" : ""}`;

  const container = $("#studentsList");

  if (!filtered.length) {
    container.innerHTML = `
      <div class="panel muted">
        ${data.students.length
          ? "Aucun élève ne correspond à cette recherche."
          : "Aucun élève enregistré. Utilisez « Ajouter » pour commencer."}
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(student => `
    <div class="student-row">
      <span class="student-name">${escapeHTML(student.name)}</span>
      <div class="student-actions">
        <button class="icon-btn" data-edit="${student.id}"
          aria-label="Modifier ${escapeHTML(student.name)}">Modifier</button>
        <button class="icon-btn" data-delete="${student.id}"
          aria-label="Supprimer ${escapeHTML(student.name)}">Supprimer</button>
      </div>
    </div>
  `).join("");
}

function openStudentForm(student = null) {
  editingStudentId = student ? student.id : null;

  $("#studentFormTitle").textContent =
    student ? "Modifier l'élève" : "Ajouter un élève";

  $("#studentName").value = student ? student.name : "";
  $("#studentFormError").textContent = "";
  $("#studentForm").classList.remove("hidden");
  $("#studentName").focus();
}

function closeStudentForm() {
  $("#studentForm").classList.add("hidden");
  $("#studentForm").reset();
  editingStudentId = null;
}

function updateGradeTotals(studentId) {
  const total = getTotal(studentId);
  const average = getAverage(studentId);

  $("#studentTotal").textContent =
    `${formatTotal(total)} / 90`;

  $("#studentAverage").textContent =
    `${formatAverage(average)} / 10`;
}

function renderGradeEditor() {
  $("#gradeTrimester").textContent = trimesterNames[data.activeTrimester];

  const select = $("#gradeStudent");

  if (!data.students.length) {
    select.innerHTML = `<option value="">Ajoutez d'abord un élève</option>`;
    select.disabled = true;

    $("#gradeInputs").innerHTML = "";
    $("#gradeStudentPosition").textContent = "0 / 0";
    $("#studentTotal").textContent = "— / 90";
    $("#studentAverage").textContent = "— / 10";
    $("#saveGradesBtn").disabled = true;

    return;
  }

  select.disabled = false;
  $("#saveGradesBtn").disabled = false;

  if (currentStudentIndex >= data.students.length) {
    currentStudentIndex = data.students.length - 1;
  }

  if (currentStudentIndex < 0) {
    currentStudentIndex = 0;
  }

  select.innerHTML = data.students.map((student, index) => `
    <option value="${student.id}"
      ${index === currentStudentIndex ? "selected" : ""}>
      ${escapeHTML(student.name)}
    </option>
  `).join("");

  $("#gradeStudentPosition").textContent =
    `${currentStudentIndex + 1} / ${data.students.length}`;

  const student = data.students[currentStudentIndex];
  const marks = data.grades[data.activeTrimester][student.id] || {};

  $("#gradeInputs").innerHTML = SUBJECTS.map((subject, index) => {
    const value = marks[subject] ?? "";

    return `
      <div class="grade-field">
        <label for="mark-${index}">
          ${escapeHTML(subject)} (/10)
        </label>
        <input
          id="mark-${index}"
          data-subject="${escapeHTML(subject)}"
          type="number"
          min="0"
          max="10"
          step="0.25"
          inputmode="decimal"
          placeholder="—"
          value="${escapeHTML(value)}"
        >
      </div>
    `;
  }).join("");

  updateGradeTotals(student.id);
  $("#gradeMessage").textContent = "";
}

function readGradeInputs() {
  const marks = {};

  for (const input of $$("#gradeInputs input")) {
    const raw = input.value.trim();

    if (raw === "") {
      marks[input.dataset.subject] = "";
      continue;
    }

    const value = Number(raw);

    if (!Number.isFinite(value) || value < 0 || value > 10) {
      return {
        error: `La note de « ${input.dataset.subject} » doit être comprise entre 0 et 10.`
      };
    }

    marks[input.dataset.subject] = value;
  }

  return { marks };
}

function saveCurrentGrades() {
  const student = data.students[currentStudentIndex];

  if (!student) return;

  const result = readGradeInputs();

  if (result.error) {
    $("#gradeMessage").textContent = result.error;
    $("#gradeMessage").style.color = "var(--red)";
    return;
  }

  data.grades[data.activeTrimester][student.id] = result.marks;

  saveData();

  $("#gradeMessage").style.color = "var(--green)";
  $("#gradeMessage").textContent =
    "Notes enregistrées sur cet appareil.";

  updateGradeTotals(student.id);
}

function changeStudent(step) {
  if (!data.students.length) return;

  const result = readGradeInputs();

  if (result.error) {
    $("#gradeMessage").style.color = "var(--red)";
    $("#gradeMessage").textContent = result.error;
    return;
  }

  const student = data.students[currentStudentIndex];

  if (student) {
    data.grades[data.activeTrimester][student.id] = result.marks;
  }

  currentStudentIndex =
    (currentStudentIndex + step + data.students.length) % data.students.length;

  saveData();
  renderGradeEditor();
}

function renderResults() {
  const summary = getSummary();

  $("#resultsTrimester").textContent = trimesterNames[data.activeTrimester];
  $("#resultsClassAverage").textContent = formatAverage(summary.average);
  $("#bestAverage").textContent =
    summary.best ? formatAverage(summary.best.average) : "—";

  $("#lowestAverage").textContent =
    summary.lowest ? formatAverage(summary.lowest.average) : "—";

  $("#resultsCompleted").textContent =
    `${summary.completed}/${data.students.length}`;

  $("#resultsTable").innerHTML = summary.ranked.length
    ? summary.ranked.map((student, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHTML(student.name)}</td>
          <td>${formatTotal(student.total)} / 90</td>
          <td>${formatAverage(student.average)} / 10</td>
        </tr>
      `).join("")
    : `
      <tr>
        <td colspan="4" class="empty-cell">
          Aucun résultat complet pour ce trimestre.
        </td>
      </tr>
    `;
}

function renderHistory() {
  $("#historyCards").innerHTML = ["1", "2", "3"].map(trimester => {
    const summary = getSummary(trimester);

    return `
      <article class="history-card">
        <h3>${trimesterNames[trimester]}</h3>
        <p>Résultats complets</p>
        <strong>${summary.completed} / ${data.students.length}</strong>
        <p>Moyenne de classe :
          <b>${formatAverage(summary.average)} / 10</b>
        </p>
        <p>Meilleure moyenne :
          ${summary.best
            ? `${escapeHTML(summary.best.name)} (${formatAverage(summary.best.average)})`
            : "—"}
        </p>
        <button class="secondary-btn"
          data-history-trimester="${trimester}">
          Consulter ce trimestre
        </button>
      </article>
    `;
  }).join("");
}

function renderAll() {
  $("#activeTrimester").value = data.activeTrimester;

  renderDashboard();
  renderStudents();
  renderGradeEditor();
  renderResults();
  renderHistory();
}

// Changement de trimestre
$("#activeTrimester").addEventListener("change", event => {
  data.activeTrimester = event.target.value;
  saveData();
});

// Navigation
$$(".nav-btn").forEach(button => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

$$("[data-go]").forEach(button => {
  button.addEventListener("click", () => showView(button.dataset.go));
});

// Gestion des élèves
$("#addStudentBtn").addEventListener("click", () => openStudentForm());
$("#cancelStudentBtn").addEventListener("click", closeStudentForm);

$("#studentForm").addEventListener("submit", event => {
  event.preventDefault();

  const name = $("#studentName").value.trim().replace(/\s+/g, " ");

  if (!name) return;

  const duplicate = data.students.some(student =>
    student.name.toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr")
    && student.id !== editingStudentId
  );

  if (duplicate) {
    $("#studentFormError").textContent =
      "Cet élève figure déjà dans la liste.";
    return;
  }

  let savedStudentId = editingStudentId;

  if (editingStudentId) {
    const student = data.students.find(item => item.id === editingStudentId);

    if (student) student.name = name;
  } else {
    savedStudentId = makeId();
    data.students.push({ id: savedStudentId, name });
  }

  data.students.sort((a, b) => a.name.localeCompare(b.name, "fr"));

  currentStudentIndex = Math.max(
    0,
    data.students.findIndex(student => student.id === savedStudentId)
  );

  closeStudentForm();
  saveData();
});

$("#studentSearch").addEventListener("input", renderStudents);

$("#studentsList").addEventListener("click", event => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;

  if (editId) {
    const student = data.students.find(item => item.id === editId);

    if (student) openStudentForm(student);
  }

  if (deleteId) {
    pendingDeleteId = deleteId;

    const student = data.students.find(item => item.id === deleteId);

    $("#confirmTitle").textContent = "Supprimer cet élève ?";
    $("#confirmText").textContent =
      `Voulez-vous supprimer ${student?.name || "cet élève"} et toutes ses notes des trois trimestres ? Cette action est irréversible.`;

    $("#confirmDialog").showModal();
  }
});

$("#confirmYes").addEventListener("click", event => {
  event.preventDefault();

  if (!pendingDeleteId) return;

  data.students = data.students.filter(
    student => student.id !== pendingDeleteId
  );

  for (const trimester of ["1", "2", "3"]) {
    delete data.grades[trimester][pendingDeleteId];
  }

  pendingDeleteId = null;
  $("#confirmDialog").close();

  currentStudentIndex = Math.max(
    0,
    Math.min(currentStudentIndex, data.students.length - 1)
  );

  saveData();
});

// Saisie des notes
$("#gradeStudent").addEventListener("change", event => {
  const index = data.students.findIndex(
    student => student.id === event.target.value
  );

  if (index >= 0) currentStudentIndex = index;

  renderGradeEditor();
});

$("#previousStudent").addEventListener("click", () => changeStudent(-1));
$("#nextStudent").addEventListener("click", () => changeStudent(1));
$("#saveGradesBtn").addEventListener("click", saveCurrentGrades);

// Calcul automatique pendant la saisie
$("#gradeInputs").addEventListener("input", () => {
  const student = data.students[currentStudentIndex];

  if (!student) return;

  const result = readGradeInputs();

  if (result.error) {
    $("#studentTotal").textContent = "— / 90";
    $("#studentAverage").textContent = "— / 10";
    return;
  }

  const values = SUBJECTS.map(subject =>
    result.marks[subject] === "" ? null : result.marks[subject]
  );

  const complete = values.every(
    value => value !== null && Number.isFinite(value)
  );

  if (!complete) {
    $("#studentTotal").textContent = "— / 90";
    $("#studentAverage").textContent = "— / 10";
    return;
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  const average = total / SUBJECTS.length;

  $("#studentTotal").textContent =
    `${formatTotal(total)} / 90`;

  $("#studentAverage").textContent =
    `${formatAverage(average)} / 10`;
});

// Historique
$("#historyCards").addEventListener("click", event => {
  const trimester = event.target.dataset.historyTrimester;

  if (!trimester) return;

  data.activeTrimester = trimester;
  saveData();
  showView("results");
});

// Initialisation
renderAll();

// Installation hors ligne
if (
  "serviceWorker" in navigator &&
  (location.protocol === "https:" || location.hostname === "localhost")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      console.warn("Installation hors ligne indisponible :", error);
    });
  });
}
  
