const STORAGE_KEY = "studySprintState";
const defaultState = {
  tasks: [
    { id: crypto.randomUUID(), title: "Review database notes", priority: "High", done: false },
    { id: crypto.randomUUID(), title: "Finish UML diagram", priority: "Medium", done: false },
    { id: crypto.randomUUID(), title: "Practice JavaScript", priority: "Low", done: false }
  ],
  selectedTaskId: null,
  completed: 0,
  sprints: 0,
  reflections: []
};

let state = loadState();
let timer = { total: 25 * 60, remaining: 25 * 60, running: false, interval: null };

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const prioritySelect = document.querySelector("#prioritySelect");
const taskList = document.querySelector("#taskList");
const currentTask = document.querySelector("#currentTask");
const modeLabel = document.querySelector("#modeLabel");
const timerDisplay = document.querySelector("#timerDisplay");
const startPauseBtn = document.querySelector("#startPauseBtn");
const resetTimerBtn = document.querySelector("#resetTimerBtn");
const completeTaskBtn = document.querySelector("#completeTaskBtn");
const durationButtons = document.querySelectorAll(".duration-controls button");
const completedCount = document.querySelector("#completedCount");
const sprintCount = document.querySelector("#sprintCount");
const reflectionForm = document.querySelector("#reflectionForm");
const reflectionText = document.querySelector("#reflectionText");
const reflectionList = document.querySelector("#reflectionList");
const liveStatus = document.querySelector("#liveStatus");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return saved || defaultState;
  } catch {
    return defaultState;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setStatus(message, type = "default") {
  liveStatus.textContent = message;
  liveStatus.style.color = type === "success" ? "var(--green)" : type === "error" ? "var(--red)" : "var(--blue)";
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${secs}`;
}

function selectedTask() {
  return state.tasks.find(task => task.id === state.selectedTaskId && !task.done) || null;
}

function renderTasks() {
  taskList.innerHTML = "";
  const activeTasks = state.tasks.filter(task => !task.done);

  if (!activeTasks.length) {
    taskList.innerHTML = `<div class="task-item"><strong>No active tasks</strong><span>Add a task to start a study sprint.</span></div>`;
  }

  activeTasks.forEach(task => {
    const item = document.createElement("article");
    item.className = `task-item ${task.id === state.selectedTaskId ? "selected" : ""}`;
    item.innerHTML = `
      <div class="task-top">
        <strong>${escapeHTML(task.title)}</strong>
        <span class="priority ${task.priority}">${task.priority}</span>
      </div>
      <div class="task-actions">
        <button class="small-btn" data-action="select" data-id="${task.id}">Focus</button>
        <button class="small-btn" data-action="done" data-id="${task.id}">Done</button>
        <button class="small-btn" data-action="delete" data-id="${task.id}">Delete</button>
      </div>
    `;
    taskList.appendChild(item);
  });
}

function renderSummary() {
  const task = selectedTask();
  currentTask.textContent = task ? task.title : "Choose a task to start";
  completedCount.textContent = state.completed;
  sprintCount.textContent = state.sprints;
}

function renderReflections() {
  reflectionList.innerHTML = "";
  if (!state.reflections.length) {
    reflectionList.innerHTML = `<div class="reflection-item"><strong>No reflections yet</strong><p>Save a short note after your sprint.</p></div>`;
    return;
  }

  state.reflections.slice(0, 5).forEach(reflection => {
    const item = document.createElement("article");
    item.className = "reflection-item";
    item.innerHTML = `<strong>${escapeHTML(reflection.task)}</strong><p>${escapeHTML(reflection.text)}</p><small>${reflection.time}</small>`;
    reflectionList.appendChild(item);
  });
}

function renderAll() {
  renderTasks();
  renderSummary();
  renderReflections();
  timerDisplay.textContent = formatTime(timer.remaining);
}

function addTask(event) {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  const task = { id: crypto.randomUUID(), title, priority: prioritySelect.value, done: false };
  state.tasks.unshift(task);
  state.selectedTaskId = task.id;
  taskInput.value = "";
  saveState();
  renderAll();
  setStatus("Task added and selected for focus.", "success");
}

function handleTaskAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;

  if (action === "select") {
    state.selectedTaskId = id;
    setStatus("Focus task selected.", "success");
  }

  if (action === "done") completeTask(id);

  if (action === "delete") {
    state.tasks = state.tasks.filter(task => task.id !== id);
    if (state.selectedTaskId === id) state.selectedTaskId = null;
    setStatus("Task deleted.");
  }

  saveState();
  renderAll();
}

function completeTask(id = state.selectedTaskId) {
  const task = state.tasks.find(item => item.id === id && !item.done);
  if (!task) {
    setStatus("Choose an active task first.", "error");
    return;
  }
  task.done = true;
  state.completed += 1;
  if (state.selectedTaskId === id) state.selectedTaskId = null;
  saveState();
  renderAll();
  setStatus(`Completed: ${task.title}`, "success");
}

function startPauseTimer() {
  if (!selectedTask()) {
    setStatus("Choose a task before starting the timer.", "error");
    return;
  }

  if (timer.running) {
    clearInterval(timer.interval);
    timer.running = false;
    startPauseBtn.textContent = "Resume";
    modeLabel.textContent = "Paused";
    setStatus("Timer paused.");
    return;
  }

  timer.running = true;
  startPauseBtn.textContent = "Pause";
  modeLabel.textContent = "Focus";
  setStatus("Focus sprint started. Stay with one task.", "success");
  timer.interval = setInterval(() => {
    timer.remaining -= 1;
    timerDisplay.textContent = formatTime(timer.remaining);
    if (timer.remaining <= 0) finishSprint();
  }, 1000);
}

function finishSprint() {
  clearInterval(timer.interval);
  timer.running = false;
  timer.remaining = timer.total;
  state.sprints += 1;
  saveState();
  startPauseBtn.textContent = "Start";
  modeLabel.textContent = "Focus";
  renderAll();
  setStatus("Sprint finished. Write a reflection or start another sprint.", "success");
}

function resetTimer() {
  clearInterval(timer.interval);
  timer.running = false;
  timer.remaining = timer.total;
  startPauseBtn.textContent = "Start";
  modeLabel.textContent = "Focus";
  timerDisplay.textContent = formatTime(timer.remaining);
  setStatus("Timer reset.");
}

function setDuration(minutes, button) {
  clearInterval(timer.interval);
  timer.total = Number(minutes) * 60;
  timer.remaining = timer.total;
  timer.running = false;
  startPauseBtn.textContent = "Start";
  durationButtons.forEach(btn => btn.classList.remove("active"));
  button.classList.add("active");
  timerDisplay.textContent = formatTime(timer.remaining);
  setStatus(`${minutes}-minute sprint selected.`);
}

function saveReflection(event) {
  event.preventDefault();
  const text = reflectionText.value.trim();
  if (!text) return;
  const task = selectedTask();
  state.reflections.unshift({
    task: task ? task.title : "General study reflection",
    text,
    time: new Date().toLocaleString()
  });
  reflectionText.value = "";
  saveState();
  renderReflections();
  setStatus("Reflection saved.", "success");
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

taskForm.addEventListener("submit", addTask);
taskList.addEventListener("click", handleTaskAction);
startPauseBtn.addEventListener("click", startPauseTimer);
resetTimerBtn.addEventListener("click", resetTimer);
completeTaskBtn.addEventListener("click", () => completeTask());
reflectionForm.addEventListener("submit", saveReflection);
durationButtons.forEach(button => button.addEventListener("click", () => setDuration(button.dataset.minutes, button)));

renderAll();
