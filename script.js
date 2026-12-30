const KEY = "taskify-dashboard-v1";
const THEME = "taskify-theme-v1";

const $ = selector => document.querySelector(selector);

// HTML elements
const taskForm = $("#taskForm");
const taskInput = $("#taskInput");
const taskDueDate = $("#taskDueDate");
const taskPriority = $("#taskPriority");
const taskList = $("#taskList");
const searchInput = $("#searchInput");
const formMessage = $("#formMessage");
const emptyState = $("#emptyState");

const editDialog = $("#editDialog");
const editForm = $("#editForm");
const editTaskInput = $("#editTaskInput");
const editDueDate = $("#editDueDate");
const editPriority = $("#editPriority");
const editImportant = $("#editImportant");

const toast = $("#toast");

// Application state
const todayISO = localISO(new Date());

let tasks = loadTasks();
let activeView = "all";
let activeFilter = "all";
let editingId = null;
let toastTimer;

// INITIALIZATION

taskDueDate.min = todayISO;
editDueDate.min = todayISO;

$("#headerDate").textContent =
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(new Date());

// Restore theme preference
if (localStorage.getItem(THEME) === "dark") {
  document.body.classList.add("dark");
  $("#darkModeToggle").checked = true;
}

// HELPER FUNCTIONS

// Return local date in YYYY-MM-DD format
function localISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Generate a unique task ID
function createId() {
  if (globalThis.crypto?.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Show a temporary notification
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2400);
}

// LOCALSTORAGE

// READ: Load saved tasks
function loadTasks() {
  try {
    const data = JSON.parse(
      localStorage.getItem(KEY) || "[]"
    );

    if (!Array.isArray(data)) {
      return [];
    }

    return data
      .filter(task =>
        task &&
        typeof task.id === "string" &&
        typeof task.text === "string" &&
        typeof task.completed === "boolean"
      )
      .map(task => ({
        id: task.id,
        text: task.text,
        completed: task.completed,
        dueDate:
          typeof task.dueDate === "string"
            ? task.dueDate
            : "",
        priority: ["low", "medium", "high"].includes(
          task.priority
        )
          ? task.priority
          : "medium",
        important: Boolean(task.important),
        createdAt:
          task.createdAt || new Date().toISOString()
      }));
  } catch (error) {
    console.error("Unable to load tasks:", error);
    return [];
  }
}

// SAVE: Store tasks in LocalStorage
function saveTasks() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(tasks)
    );

    return true;
  } catch (error) {
    console.error("Unable to save tasks:", error);
    showToast("Couldn't save. Check browser storage settings.");
    return false;
  }
}

// CREATE

function addTask(text, dueDate, priority) {
  const task = {
    id: createId(),
    text: text.trim(),
    completed: false,
    dueDate: dueDate,
    priority: priority,
    important: priority === "high",
    createdAt: new Date().toISOString()
  };

  // Add new task at the beginning
  tasks.unshift(task);

  saveTasks();
  render();

  showToast("Task added successfully.");
}

// Handle form submission
taskForm.addEventListener("submit", event => {
  event.preventDefault();

  const text = taskInput.value.trim();

  if (!text) {
    formMessage.textContent = "Please enter a task name.";
    taskInput.focus();
    return;
  }

  addTask(
    text,
    taskDueDate.value,
    taskPriority.value
  );

  // Reset the form
  taskInput.value = "";
  taskDueDate.value = "";
  taskPriority.value = "medium";

  formMessage.textContent = "Task saved in this browser.";
  taskInput.focus();
});

// UPDATE

function updateTask(taskId, changes) {
  tasks = tasks.map(task =>
    task.id === taskId
      ? { ...task, ...changes }
      : task
  );

  saveTasks();
  render();
}

// DELETE

function deleteTask(taskId) {
  tasks = tasks.filter(
    task => task.id !== taskId
  );

  saveTasks();
  render();

  showToast("Task deleted.");
}

// DATE FILTER HELPERS

function dueToday(task) {
  return task.dueDate === todayISO;
}

function isUpcoming(task) {
  return Boolean(
    task.dueDate &&
    task.dueDate > todayISO &&
    !task.completed
  );
}

// FILTER AND SEARCH

function getVisibleTasks() {
  const query = searchInput.value
    .trim()
    .toLowerCase();

  return tasks.filter(task => {
    let viewMatch = true;

    // Sidebar navigation
    if (activeView === "active") {
      viewMatch = !task.completed;
    }

    if (activeView === "completed") {
      viewMatch = task.completed;
    }

    if (activeView === "important") {
      viewMatch = task.important;
    }

    if (activeView === "today") {
      viewMatch = dueToday(task);
    }

    if (activeView === "upcoming") {
      viewMatch = isUpcoming(task);
    }

    // Filter buttons
    let filterMatch = true;

    if (activeFilter === "active") {
      filterMatch = !task.completed;
    }

    if (activeFilter === "completed") {
      filterMatch = task.completed;
    }

    if (activeFilter === "today") {
      filterMatch = dueToday(task);
    }

    if (activeFilter === "important") {
      filterMatch = task.important;
    }

    // Search by task name
    const searchMatch =
      !query ||
      task.text.toLowerCase().includes(query);

    return viewMatch && filterMatch && searchMatch;
  });
}

// RENDER THE APPLICATION

function render() {
  renderCounters();
  renderTaskRows();
  renderProgress();
  updateViewTitle();
}

// UPDATE COUNTERS

function renderCounters() {
  const completed = tasks.filter(
    task => task.completed
  ).length;

  const active = tasks.length - completed;

  const important = tasks.filter(
    task => task.important
  ).length;

  const today = tasks.filter(dueToday).length;

  const upcoming = tasks.filter(isUpcoming).length;

  const values = {
    totalStat: tasks.length,
    activeStat: active,
    completedStat: completed,
    importantStat: important,

    navAll: tasks.length,
    navActive: active,
    navCompleted: completed,
    navImportant: important,
    navToday: today,
    navUpcoming: upcoming,

    filterAllCount: tasks.length,
    filterActiveCount: active,
    filterCompletedCount: completed,
    filterTodayCount: today,
    filterImportantCount: important
  };

  Object.entries(values).forEach(([id, value]) => {
    $("#" + id).textContent = value;
  });
}

// RENDER TASK LIST

function renderTaskRows() {
  const visibleTasks = getVisibleTasks();

  taskList.replaceChildren();

  visibleTasks.forEach(task => {
    taskList.appendChild(createTaskElement(task));
  });

  emptyState.hidden = visibleTasks.length > 0;
  taskList.hidden = visibleTasks.length === 0;
}

// Create one task card
function createTaskElement(task) {
  const row = document.createElement("li");

  row.className =
    "task-row" +
    (task.completed ? " is-completed" : "");

  // Completion checkbox
  const checkbox = document.createElement("input");

  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;

  checkbox.setAttribute(
    "aria-label",
    `${task.completed ? "Reopen" : "Complete"} ${task.text}`
  );

  checkbox.addEventListener("change", () => {
    updateTask(task.id, {
      completed: checkbox.checked
    });

    showToast(
      checkbox.checked
        ? "Task completed!"
        : "Task marked active."
    );
  });

  // Task name and description
  const main = document.createElement("div");
  main.className = "task-main";

  const name = document.createElement("span");
  name.className = "task-name";
  name.textContent = task.text;

  const description = document.createElement("span");
  description.className = "task-description";

  description.textContent = task.dueDate
    ? "Keep moving forward"
    : "No due date set";

  main.append(name, description);

  // Due date
  const date = document.createElement("span");
  date.className = "task-date";

  const calendarIcon = document.createElement("span");
  calendarIcon.textContent = "▦";

  const dateText = document.createElement("span");

  if (task.dueDate) {
    dateText.textContent = dueToday(task)
      ? "Today"
      : new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        }).format(
          new Date(task.dueDate + "T12:00:00")
        );

    // Highlight overdue tasks
    if (
      task.dueDate < todayISO &&
      !task.completed
    ) {
      date.classList.add("overdue");
    }
  } else {
    dateText.textContent = "No due date";
  }

  date.append(calendarIcon, dateText);

  // Priority badge
  const priority = document.createElement("span");

  priority.className =
    "priority-badge priority-" + task.priority;

  priority.textContent =
    task.priority.charAt(0).toUpperCase() +
    task.priority.slice(1);

  // Action buttons
  const actions = document.createElement("div");
  actions.className = "task-actions";

  // Important / star button
  const starButton = createActionButton(
    task.important ? "★" : "☆",
    "star",
    task.important
      ? "Remove importance"
      : "Mark important",
    () => {
      updateTask(task.id, {
        important: !task.important
      });

      showToast(
        task.important
          ? "Removed from important."
          : "Marked important."
      );
    }
  );

  // Edit button
  const editButton = createActionButton(
    "✎",
    "edit",
    "Edit task",
    () => openEditDialog(task)
  );

  // Delete button
  const deleteButton = createActionButton(
    "▤",
    "delete",
    "Delete task",
    () => {
      if (
        confirm(
          `Delete this task?\n\n${task.text}`
        )
      ) {
        deleteTask(task.id);
      }
    }
  );

  actions.append(
    starButton,
    editButton,
    deleteButton
  );

  row.append(
    checkbox,
    main,
    date,
    priority,
    actions
  );

  return row;
}

// Helper to create action buttons
function createActionButton(
  symbol,
  className,
  label,
  action
) {
  const button = document.createElement("button");

  button.type = "button";
  button.className = "icon-button " + className;
  button.textContent = symbol;
  button.title = label;
  button.setAttribute("aria-label", label);

  button.addEventListener("click", action);

  return button;
}

// PROGRESS BAR

function renderProgress() {
  const total = tasks.length;

  const completed = tasks.filter(
    task => task.completed
  ).length;

  const remaining = total - completed;

  const percentage = total
    ? Math.round((completed / total) * 100)
    : 0;

  $("#progressSummary").textContent =
    `${total} ${total === 1 ? "task" : "tasks"}`;

  $("#remainingSummary").textContent =
    `${remaining} remaining`;

  $("#progressPercent").textContent =
    percentage + "% done";

  $("#progressBar").style.width =
    percentage + "%";

  $("#progressTrack").setAttribute(
    "aria-valuenow",
    percentage
  );

  $("#clearCompleted").disabled =
    completed === 0;
}

// UPDATE LIST HEADING

function updateViewTitle() {
  const labels = {
    all: "All Tasks",
    active: "Active Tasks",
    completed: "Completed Tasks",
    important: "Important Tasks",
    today: "Tasks Due Today",
    upcoming: "Upcoming Tasks"
  };

  $("#listTitle").textContent =
    activeView !== "all"
      ? labels[activeView]
      : labels[activeFilter] || "All Tasks";
}

// SIDEBAR NAVIGATION

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    activeView = button.dataset.view;
    activeFilter = "all";

    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.toggle(
        "selected",
        item === button
      );
    });

    document.querySelectorAll(".filter-pill").forEach(item => {
      item.classList.toggle(
        "active",
        item.dataset.filter === "all"
      );
    });

    render();
  });
});

// FILTER BUTTONS

document.querySelectorAll(".filter-pill").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    activeView = "all";

    document.querySelectorAll(".filter-pill").forEach(item => {
      item.classList.toggle(
        "active",
        item === button
      );
    });

    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.toggle(
        "selected",
        item.dataset.view === "all"
      );
    });

    render();
  });
});

// SEARCH

searchInput.addEventListener("input", () => {
  renderTaskRows();
});

// EDIT TASK

function openEditDialog(task) {
  editingId = task.id;

  editTaskInput.value = task.text;
  editDueDate.value = task.dueDate || "";
  editPriority.value = task.priority;
  editImportant.checked = task.important;

  if (typeof editDialog.showModal === "function") {
    editDialog.showModal();
  } else {
    // Fallback for browsers without dialog support
    const newText = prompt(
      "Edit task name:",
      task.text
    );

    if (newText && newText.trim()) {
      updateTask(task.id, {
        text: newText.trim()
      });

      showToast("Task updated.");
    }
  }

  editTaskInput.focus();
}

editForm.addEventListener("submit", event => {
  event.preventDefault();

  const text = editTaskInput.value.trim();

  if (!text || !editingId) {
    return;
  }

  updateTask(editingId, {
    text: text,
    dueDate: editDueDate.value,
    priority: editPriority.value,
    important: editImportant.checked
  });

  editingId = null;
  editDialog.close();

  showToast("Changes saved.");
});

function closeEditDialog() {
  editingId = null;

  if (editDialog.open) {
    editDialog.close();
  }
}

$("#cancelEdit").addEventListener(
  "click",
  closeEditDialog
);

$("#closeEdit").addEventListener(
  "click",
  closeEditDialog
);

editDialog.addEventListener("click", event => {
  if (event.target === editDialog) {
    closeEditDialog();
  }
});

// CLEAR COMPLETED TASKS

$("#clearCompleted").addEventListener("click", () => {
  const count = tasks.filter(
    task => task.completed
  ).length;

  if (!count) {
    return;
  }

  if (
    confirm(
      `Clear ${count} completed ${
        count === 1 ? "task" : "tasks"
      }?`
    )
  ) {
    tasks = tasks.filter(
      task => !task.completed
    );

    saveTasks();
    render();

    showToast("Completed tasks cleared.");
  }
});

// DARK MODE

$("#darkModeToggle").addEventListener(
  "change",
  event => {
    const enabled = event.target.checked;

    document.body.classList.toggle(
      "dark",
      enabled
    );

    localStorage.setItem(
      THEME,
      enabled ? "dark" : "light"
    );
  }
);

// START APPLICATION

render();