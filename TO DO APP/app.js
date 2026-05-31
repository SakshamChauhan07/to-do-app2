// To-Do App Task Manager
// Vanilla JavaScript only. Tasks are saved in localStorage so they stay after refresh.

const STORAGE_KEY = "todoAppTasks";
const STREAK_STORAGE_KEY = "todoAppStreak";
const THEME_STORAGE_KEY = "todoAppTheme";

let appInitialized = false;
let tasks = [];
let currentFilter = "all";
let currentSearch = "";
let weeklyBarChart = null;
let statusDonutChart = null;

let taskForm = null;
let taskList = null;
let taskListSection = null;
let titleInput = null;
let dueDateInput = null;
let priorityInput = null;
let descriptionInput = null;
let categoryInput = null;
let searchInput = null;
let filterButtons = [];
let statsNumbers = [];

// Fix: initialize after the DOM is ready, but also work if this script is loaded after DOMContentLoaded.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp, { once: true });
} else {
    initializeApp();
}

function initializeApp() {
    // Fix: prevent duplicate controls and event listeners if this file is loaded twice.
    if (appInitialized || window.__todoAppInitialized) {
        return;
    }

    appInitialized = true;
    window.__todoAppInitialized = true;
    applySavedTheme();
    cacheDomElements();

    if (!taskForm || !taskList || !taskListSection) {
        console.error("Required To-Do app elements are missing from the page.");
        return;
    }

    tasks = loadTasks();

    createExtraFormFields();
    createTaskToolbar();
    createWeeklyDashboard();
    createStreakBadge();
    createThemeToggle();
    createMobileMenuToggle();
    createToastContainer();
    cacheDynamicDomElements();
    attachEventListeners();
    renderTasks();
    updateStats();
}

function cacheDomElements() {
    taskForm = document.querySelector(".task-form");
    taskList = document.querySelector(".task-list");
    taskListSection = document.querySelector(".task-list-section");
    titleInput = document.querySelector("#task-name");
    dueDateInput = document.querySelector("#task-date");
    priorityInput = document.querySelector("#task-priority");
    statsNumbers = document.querySelectorAll(".stats-number");
}

function cacheDynamicDomElements() {
    descriptionInput = document.querySelector("#task-description");
    categoryInput = document.querySelector("#task-category");
    searchInput = document.querySelector("#task-search");
    filterButtons = document.querySelectorAll(".filter-button");
}

function attachEventListeners() {
    taskForm.addEventListener("submit", handleTaskSubmit);
    searchInput.addEventListener("input", handleSearch);
    filterButtons.forEach((button) => button.addEventListener("click", handleFilterChange));
}

function handleTaskSubmit(event) {
    event.preventDefault();

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    const priority = priorityInput.value;
    const dueDate = dueDateInput.value;
    const category = categoryInput.value.trim();

    if (!title || !priority || !dueDate || !category) {
        showToast("Please fill in title, priority, due date, and category.");
        return;
    }

    const newTask = {
        id: createTaskId(),
        title,
        description,
        priority,
        dueDate,
        category,
        completed: false,
        completedAt: null,
        createdAt: new Date().toISOString()
    };

    tasks.unshift(newTask);
    saveTasks();
    renderTasks();
    updateStats();
    taskForm.reset();
    showToast("Task added successfully.");
}

function handleSearch(event) {
    currentSearch = event.target.value.trim().toLowerCase();
    renderTasks();
}

function handleFilterChange(event) {
    currentFilter = event.currentTarget.dataset.filter;

    filterButtons.forEach((button) => {
        button.classList.toggle("active-filter", button.dataset.filter === currentFilter);
    });

    renderTasks();
}

function renderTasks() {
    taskList.innerHTML = "";

    const visibleTasks = getFilteredTasks();

    if (visibleTasks.length === 0) {
        taskList.appendChild(createEmptyState());
        return;
    }

    visibleTasks.forEach((task) => {
        taskList.appendChild(createTaskCard(task));
    });
}

function getFilteredTasks() {
    return tasks.filter((task) => {
        const matchesSearch = task.title.toLowerCase().includes(currentSearch);

        if (!matchesSearch) {
            return false;
        }

        if (currentFilter === "active") {
            return !task.completed;
        }

        if (currentFilter === "completed") {
            return task.completed;
        }

        if (["low", "medium", "high"].includes(currentFilter)) {
            return task.priority === currentFilter;
        }

        return true;
    });
}

function createTaskCard(task) {
    const taskCard = document.createElement("li");
    taskCard.className = `task-list-item task-card ${task.completed ? "completed-task" : ""}`;
    taskCard.dataset.taskId = task.id;

    taskCard.innerHTML = `
        <div class="task-details">
            <div class="task-card-header">
                <span class="task-title">${escapeHTML(task.title)}</span>
                <span class="task-priority-tag priority-${task.priority}">${capitalize(task.priority)}</span>
            </div>
            <p class="task-description">${escapeHTML(task.description || "No description added.")}</p>
            <div class="task-meta-row">
                <span class="task-meta">
                    <i class="fa-solid fa-calendar-day"></i>
                    ${formatDate(task.dueDate)}
                </span>
                <span class="task-meta">
                    <i class="fa-solid fa-folder"></i>
                    ${escapeHTML(task.category)}
                </span>
            </div>
        </div>
        <div class="task-actions">
            <button type="button" class="complete-task-button" aria-label="Mark task complete or incomplete">
                <span aria-hidden="true">${task.completed ? "\u21A9" : "\u2713"}</span>
            </button>
            <button type="button" class="edit-task-button" aria-label="Edit task">
                <span aria-hidden="true">\u270E</span>
            </button>
            <button type="button" class="delete-task-button" aria-label="Delete task">
                <span aria-hidden="true">\u00D7</span>
            </button>
        </div>
    `;

    taskCard.querySelector(".complete-task-button").addEventListener("click", () => toggleTaskComplete(task.id));
    taskCard.querySelector(".edit-task-button").addEventListener("click", () => showInlineEditForm(taskCard, task));
    taskCard.querySelector(".delete-task-button").addEventListener("click", () => deleteTask(task.id));

    return taskCard;
}

function toggleTaskComplete(taskId) {
    const task = tasks.find((item) => item.id === taskId);

    if (!task) {
        return;
    }

    const taskCard = document.querySelector(`[data-task-id="${taskId}"]`);

    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    saveTasks();

    if (taskCard) {
        taskCard.classList.toggle("completed-task", task.completed);
        taskCard.animate(
            [
                { transform: "scale(1)", opacity: 1 },
                { transform: "scale(0.97)", opacity: 0.72 },
                { transform: "scale(1)", opacity: 1 }
            ],
            {
                duration: 260,
                easing: "ease-out"
            }
        ).finished.finally(() => {
            renderTasks();
            updateStats();
        });
    } else {
        renderTasks();
        updateStats();
    }

    showToast(task.completed ? "Task marked complete." : "Task marked active.");
}

function showInlineEditForm(taskCard, task) {
    taskCard.classList.add("editing-task");
    taskCard.innerHTML = `
        <form class="inline-edit-form">
            <input type="text" class="inline-title-input" value="${escapeAttribute(task.title)}" aria-label="Edit task title">
            <textarea class="inline-description-input" aria-label="Edit task description">${escapeHTML(task.description)}</textarea>
            <select class="inline-priority-select" aria-label="Edit task priority">
                <option value="low" ${task.priority === "low" ? "selected" : ""}>Low</option>
                <option value="medium" ${task.priority === "medium" ? "selected" : ""}>Medium</option>
                <option value="high" ${task.priority === "high" ? "selected" : ""}>High</option>
            </select>
            <input type="date" class="inline-date-input" value="${escapeAttribute(task.dueDate)}" aria-label="Edit due date">
            <input type="text" class="inline-category-input" value="${escapeAttribute(task.category)}" aria-label="Edit category">
            <div class="inline-edit-actions">
                <button type="submit" class="save-edit-button">Save</button>
                <button type="button" class="cancel-edit-button">Cancel</button>
            </div>
        </form>
    `;

    const editForm = taskCard.querySelector(".inline-edit-form");

    editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        saveInlineEdit(task.id, editForm);
    });

    taskCard.querySelector(".cancel-edit-button").addEventListener("click", renderTasks);
}

function saveInlineEdit(taskId, editForm) {
    const task = tasks.find((item) => item.id === taskId);

    if (!task) {
        return;
    }

    const updatedTitle = editForm.querySelector(".inline-title-input").value.trim();
    const updatedCategory = editForm.querySelector(".inline-category-input").value.trim();

    if (!updatedTitle || !updatedCategory) {
        showToast("Title and category cannot be empty.");
        return;
    }

    task.title = updatedTitle;
    task.description = editForm.querySelector(".inline-description-input").value.trim();
    task.priority = editForm.querySelector(".inline-priority-select").value;
    task.dueDate = editForm.querySelector(".inline-date-input").value;
    task.category = updatedCategory;

    saveTasks();
    renderTasks();
    updateStats();
    showToast("Task updated successfully.");
}

function deleteTask(taskId) {
    const confirmed = window.confirm("Are you sure you want to delete this task?");

    if (!confirmed) {
        return;
    }

    tasks = tasks.filter((task) => task.id !== taskId);
    saveTasks();
    renderTasks();
    updateStats();
    showToast("Task deleted.");
}

function updateStats() {
    const completedCount = tasks.filter((task) => task.completed).length;
    const pendingCount = tasks.filter((task) => !task.completed).length;
    const overdueCount = tasks.filter((task) => {
        return !task.completed && task.dueDate && new Date(task.dueDate) < startOfToday();
    }).length;

    if (statsNumbers.length >= 3) {
        statsNumbers[0].textContent = completedCount;
        statsNumbers[1].textContent = pendingCount;
        statsNumbers[2].textContent = overdueCount;
    }

    updateWeeklyDashboard();
    updateStreakTracker();
}

function saveTasks() {
    // Fix: wrap localStorage writes so quota/security errors do not crash the app.
    safeSetLocalStorage(STORAGE_KEY, tasks);
}

function loadTasks() {
    const parsedTasks = safeGetLocalStorage(STORAGE_KEY, []);

    // Fix: validate that saved task data is an array before using it.
    if (!Array.isArray(parsedTasks)) {
        return [];
    }

    return parsedTasks.map(normalizeTask).filter(Boolean);
}

function normalizeTask(task) {
    if (!task || typeof task !== "object" || !task.id || !task.title) {
        return null;
    }

    return {
        id: String(task.id),
        title: String(task.title),
        description: String(task.description || ""),
        priority: ["low", "medium", "high"].includes(task.priority) ? task.priority : "low",
        dueDate: String(task.dueDate || ""),
        category: String(task.category || "General"),
        completed: Boolean(task.completed),
        completedAt: task.completedAt || null,
        createdAt: task.createdAt || new Date().toISOString()
    };
}

function createExtraFormFields() {
    const submitButton = taskForm.querySelector(".add-task-button");

    // Fix: avoid inserting duplicate fields if setup is accidentally called again.
    if (!submitButton || document.querySelector("#task-description") || document.querySelector("#task-category")) {
        return;
    }

    const descriptionGroup = document.createElement("div");
    descriptionGroup.className = "form-group";
    descriptionGroup.innerHTML = `
        <label for="task-description" class="form-label">Description</label>
        <textarea id="task-description" class="task-description-input" placeholder="Add task details"></textarea>
    `;

    const categoryGroup = document.createElement("div");
    categoryGroup.className = "form-group";
    categoryGroup.innerHTML = `
        <label for="task-category" class="form-label">Category</label>
        <input type="text" id="task-category" class="task-category-input" placeholder="Work, Home, Study">
    `;

    taskForm.insertBefore(descriptionGroup, submitButton);
    taskForm.insertBefore(categoryGroup, submitButton);
}

function createTaskToolbar() {
    // Fix: avoid duplicate search/filter controls and their listeners.
    if (document.querySelector(".task-toolbar")) {
        return;
    }

    const toolbar = document.createElement("div");
    toolbar.className = "task-toolbar";
    toolbar.innerHTML = `
        <input type="search" id="task-search" class="task-search-input" placeholder="Search tasks by title">
        <div class="task-filter-buttons" aria-label="Task filters">
            <button type="button" class="filter-button active-filter" data-filter="all">All</button>
            <button type="button" class="filter-button" data-filter="active">Active</button>
            <button type="button" class="filter-button" data-filter="completed">Completed</button>
            <button type="button" class="filter-button" data-filter="high">High</button>
            <button type="button" class="filter-button" data-filter="medium">Medium</button>
            <button type="button" class="filter-button" data-filter="low">Low</button>
        </div>
    `;

    taskListSection.insertBefore(toolbar, taskList);
}

function createWeeklyDashboard() {
    const weeklySection = document.querySelector(".weekly-stats-section");
    const weeklyChartContainer = document.querySelector(".weekly-chart-container");

    // Fix: avoid duplicating dashboard cards/canvases when initialization is repeated.
    if (!weeklySection || !weeklyChartContainer || document.querySelector("#weekly-created-count")) {
        return;
    }

    const performanceSummary = document.createElement("div");
    performanceSummary.className = "weekly-performance-summary";
    performanceSummary.innerHTML = `
        <div class="stats-card weekly-created-card">
            <h3 class="stats-title">Created This Week</h3>
            <p class="stats-number" id="weekly-created-count">0</p>
        </div>
        <div class="stats-card weekly-completed-card">
            <h3 class="stats-title">Completed This Week</h3>
            <p class="stats-number" id="weekly-completed-count">0</p>
        </div>
        <div class="stats-card weekly-rate-card">
            <h3 class="stats-title">Completion Rate</h3>
            <p class="stats-number" id="weekly-completion-rate">0%</p>
        </div>
    `;

    const motivationalMessage = document.createElement("p");
    motivationalMessage.id = "weekly-motivation-message";
    motivationalMessage.className = "weekly-motivation-message";

    const donutChartContainer = document.createElement("div");
    donutChartContainer.className = "weekly-chart-container donut-chart-container";
    donutChartContainer.innerHTML = `<canvas id="taskStatusChart" class="task-status-chart"></canvas>`;

    weeklySection.insertBefore(performanceSummary, weeklyChartContainer);
    weeklySection.insertBefore(motivationalMessage, weeklyChartContainer);
    weeklySection.appendChild(donutChartContainer);
}

function createStreakBadge() {
    const sidebarHeader = document.querySelector(".sidebar-header");

    if (!sidebarHeader || document.querySelector("#daily-streak-badge")) {
        return;
    }

    const streakBadge = document.createElement("div");
    streakBadge.id = "daily-streak-badge";
    streakBadge.className = "daily-streak-badge";
    streakBadge.innerHTML = `
        <span class="streak-fire-emoji" aria-hidden="true">\u{1F525}</span>
        <span class="streak-count">0</span>
        <span class="streak-label">day streak</span>
    `;

    sidebarHeader.appendChild(streakBadge);
}

function createThemeToggle() {
    const sidebarHeader = document.querySelector(".sidebar-header");

    if (!sidebarHeader || document.querySelector("#theme-toggle-button")) {
        return;
    }

    const themeToggleButton = document.createElement("button");
    themeToggleButton.type = "button";
    themeToggleButton.id = "theme-toggle-button";
    themeToggleButton.className = "theme-toggle-button";
    themeToggleButton.setAttribute("aria-label", "Toggle light and dark mode");

    syncThemeToggleIcon(themeToggleButton);

    themeToggleButton.addEventListener("click", () => {
        const isDarkMode = document.body.classList.toggle("dark-mode");
        safeSetLocalStorage(THEME_STORAGE_KEY, isDarkMode ? "dark" : "light");
        syncThemeToggleIcon(themeToggleButton);
    });

    sidebarHeader.appendChild(themeToggleButton);
}

function createMobileMenuToggle() {
    const sidebarHeader = document.querySelector(".sidebar-header");
    const sidebar = document.querySelector(".sidebar");

    if (!sidebarHeader || !sidebar || document.querySelector("#mobile-menu-button")) {
        return;
    }

    const mobileMenuButton = document.createElement("button");
    mobileMenuButton.type = "button";
    mobileMenuButton.id = "mobile-menu-button";
    mobileMenuButton.className = "mobile-menu-button";
    mobileMenuButton.setAttribute("aria-label", "Toggle navigation menu");
    mobileMenuButton.setAttribute("aria-expanded", "false");
    mobileMenuButton.textContent = "\u2630";

    mobileMenuButton.addEventListener("click", () => {
        const isOpen = sidebar.classList.toggle("mobile-menu-open");
        mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
    });

    sidebarHeader.appendChild(mobileMenuButton);
}

function applySavedTheme() {
    const savedTheme = safeGetLocalStorage(THEME_STORAGE_KEY, "light");

    document.body.classList.toggle("dark-mode", savedTheme === "dark");
}

function syncThemeToggleIcon(themeToggleButton) {
    const isDarkMode = document.body.classList.contains("dark-mode");

    themeToggleButton.textContent = isDarkMode ? "\u{1F319}" : "\u2600\uFE0F";
    themeToggleButton.title = isDarkMode ? "Dark mode" : "Light mode";
}

function updateStreakTracker() {
    const previousStreak = loadStreakData();
    const streakData = calculateCurrentStreak(previousStreak);

    saveStreakData(streakData);
    displayStreakBadge(streakData.count);

    if (streakData.count === 7 && previousStreak.lastCelebratedDate !== streakData.lastCompletionDate) {
        streakData.lastCelebratedDate = streakData.lastCompletionDate;
        saveStreakData(streakData);
        showToast("Congratulations! You hit a 7-day streak \u{1F525}");
    }
}

function calculateCurrentStreak(previousStreak) {
    const completedDateSet = new Set(
        tasks
            .filter((task) => task.completed && task.completedAt)
            .map((task) => getDateKey(task.completedAt))
    );

    const sortedCompletionDates = [...completedDateSet].sort().reverse();

    if (sortedCompletionDates.length === 0) {
        return {
            count: 0,
            lastCompletionDate: null,
            lastCelebratedDate: previousStreak.lastCelebratedDate || null
        };
    }

    const todayKey = getDateKey(new Date());
    const yesterdayKey = getDateKey(addDays(new Date(), -1));
    const latestCompletionDate = sortedCompletionDates[0];

    // A streak is reset only after a full day is missed.
    if (latestCompletionDate !== todayKey && latestCompletionDate !== yesterdayKey) {
        return {
            count: 0,
            lastCompletionDate: latestCompletionDate,
            lastCelebratedDate: null
        };
    }

    let streakCount = 0;
    let dateToCheck = new Date(`${latestCompletionDate}T00:00:00`);

    while (completedDateSet.has(getDateKey(dateToCheck))) {
        streakCount += 1;
        dateToCheck = addDays(dateToCheck, -1);
    }

    return {
        count: streakCount,
        lastCompletionDate: latestCompletionDate,
        lastCelebratedDate: previousStreak.lastCelebratedDate || null
    };
}

function displayStreakBadge(streakCount) {
    const streakBadge = document.querySelector("#daily-streak-badge");

    if (!streakBadge) {
        return;
    }

    const countElement = streakBadge.querySelector(".streak-count");
    const labelElement = streakBadge.querySelector(".streak-label");

    countElement.textContent = streakCount;
    labelElement.textContent = "day streak";
}

function loadStreakData() {
    const parsedStreak = safeGetLocalStorage(STREAK_STORAGE_KEY, {
        count: 0,
        lastCompletionDate: null,
        lastCelebratedDate: null
    });

    // Fix: validate streak shape before trusting localStorage data.
    if (!parsedStreak || typeof parsedStreak !== "object") {
        return {
            count: 0,
            lastCompletionDate: null,
            lastCelebratedDate: null
        };
    }

    return {
        count: Number(parsedStreak.count) || 0,
        lastCompletionDate: parsedStreak.lastCompletionDate || null,
        lastCelebratedDate: parsedStreak.lastCelebratedDate || null
    };
}

function saveStreakData(streakData) {
    // Fix: reuse the guarded storage writer for streak persistence too.
    safeSetLocalStorage(STREAK_STORAGE_KEY, streakData);
}

function updateWeeklyDashboard() {
    const weeklyData = getWeeklyPerformanceData();
    const createdCountElement = document.querySelector("#weekly-created-count");
    const completedCountElement = document.querySelector("#weekly-completed-count");
    const completionRateElement = document.querySelector("#weekly-completion-rate");
    const motivationElement = document.querySelector("#weekly-motivation-message");

    if (createdCountElement) {
        createdCountElement.textContent = weeklyData.createdThisWeek;
    }

    if (completedCountElement) {
        completedCountElement.textContent = weeklyData.completedThisWeek;
    }

    if (completionRateElement) {
        completionRateElement.textContent = `${weeklyData.completionRate}%`;
    }

    if (motivationElement) {
        motivationElement.textContent = getMotivationalMessage(weeklyData.completionRate);
    }

    if (typeof Chart === "undefined") {
        return;
    }

    renderWeeklyBarChart(weeklyData.completedByDay);
    renderStatusDonutChart(weeklyData.completedTotal, weeklyData.pendingTotal);
}

function getWeeklyPerformanceData() {
    const weekStart = getStartOfWeek(new Date());
    const weekEnd = getEndOfWeek(weekStart);
    const completedByDay = [0, 0, 0, 0, 0, 0, 0];

    const createdThisWeek = tasks.filter((task) => isDateInRange(task.createdAt, weekStart, weekEnd)).length;

    const completedThisWeek = tasks.filter((task) => {
        const wasCompletedThisWeek = task.completed && isDateInRange(task.completedAt, weekStart, weekEnd);

        if (wasCompletedThisWeek) {
            completedByDay[getMondayFirstDayIndex(task.completedAt)] += 1;
        }

        return wasCompletedThisWeek;
    }).length;

    const completionRate = createdThisWeek === 0
        ? 0
        : Math.round((completedThisWeek / createdThisWeek) * 100);

    return {
        createdThisWeek,
        completedThisWeek,
        completionRate,
        completedByDay,
        completedTotal: tasks.filter((task) => task.completed).length,
        pendingTotal: tasks.filter((task) => !task.completed).length
    };
}

function renderWeeklyBarChart(completedByDay) {
    const chartCanvas = document.querySelector("#weeklyStatsChart");

    if (!chartCanvas) {
        return;
    }

    if (weeklyBarChart) {
        // Fix: destroy the old Chart.js instance before drawing a new one.
        weeklyBarChart.destroy();
    }

    weeklyBarChart = new Chart(chartCanvas, {
        type: "bar",
        data: {
            labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
            datasets: [
                {
                    label: "Tasks Completed",
                    data: completedByDay,
                    backgroundColor: "#315CFF",
                    borderRadius: 12
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                title: {
                    display: true,
                    text: "Tasks Completed Per Day"
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });
}

function renderStatusDonutChart(completedTotal, pendingTotal) {
    const chartCanvas = document.querySelector("#taskStatusChart");

    if (!chartCanvas) {
        return;
    }

    if (statusDonutChart) {
        // Fix: destroy the old doughnut chart so Chart.js does not reuse a busy canvas.
        statusDonutChart.destroy();
    }

    statusDonutChart = new Chart(chartCanvas, {
        type: "doughnut",
        data: {
            labels: ["Completed", "Pending"],
            datasets: [
                {
                    data: [completedTotal, pendingTotal],
                    backgroundColor: ["#22C55E", "#F59E0B"],
                    borderWidth: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "68%",
            plugins: {
                title: {
                    display: true,
                    text: "Completed vs Pending Tasks"
                }
            }
        }
    });
}

function getMotivationalMessage(completionRate) {
    if (completionRate > 80) {
        return "Outstanding week! \u{1F389}";
    }

    if (completionRate >= 50) {
        return "Good progress! Keep it up \u{1F4AA}";
    }

    return "Let's pick up the pace! \u{1F525}";
}

function createToastContainer() {
    if (document.querySelector(".toast-container")) {
        return;
    }

    const toastContainer = document.createElement("div");
    toastContainer.className = "toast-container";
    toastContainer.setAttribute("aria-live", "polite");
    document.body.appendChild(toastContainer);
}

function showToast(message) {
    const toastContainer = document.querySelector(".toast-container");

    if (!toastContainer) {
        return;
    }

    const toast = document.createElement("div");

    toast.className = "toast-message";
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add("show-toast");
    }, 10);

    setTimeout(() => {
        toast.classList.remove("show-toast");
        toast.addEventListener("transitionend", () => toast.remove(), { once: true });
    }, 2400);
}

function createEmptyState() {
    const emptyItem = document.createElement("li");
    emptyItem.className = "task-list-item empty-task-message";
    emptyItem.textContent = "No tasks found.";
    return emptyItem;
}

function createTaskId() {
    // Fix: crypto.randomUUID is unavailable in some direct-file browser contexts, so use a safe fallback.
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function safeGetLocalStorage(key, fallbackValue) {
    try {
        const savedValue = localStorage.getItem(key);

        if (savedValue === null) {
            return fallbackValue;
        }

        try {
            return JSON.parse(savedValue);
        } catch {
            // Fix: support older plain-string localStorage values such as "dark".
            return savedValue;
        }
    } catch (error) {
        console.error(`Could not read ${key} from localStorage:`, error);
        return fallbackValue;
    }
}

function safeSetLocalStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Could not save ${key} to localStorage:`, error);
        showToast("Your browser could not save the latest change.");
    }
}

function formatDate(dateValue) {
    if (!dateValue) {
        return "No due date";
    }

    return new Date(`${dateValue}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function startOfToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
}

function getStartOfWeek(date) {
    const weekStart = new Date(date);
    const day = weekStart.getDay();
    const daysSinceMonday = day === 0 ? 6 : day - 1;

    weekStart.setDate(weekStart.getDate() - daysSinceMonday);
    weekStart.setHours(0, 0, 0, 0);

    return weekStart;
}

function getEndOfWeek(weekStart) {
    const weekEnd = new Date(weekStart);

    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    return weekEnd;
}

function isDateInRange(dateValue, startDate, endDate) {
    if (!dateValue) {
        return false;
    }

    const date = new Date(dateValue);

    return date >= startDate && date <= endDate;
}

function getMondayFirstDayIndex(dateValue) {
    const day = new Date(dateValue).getDay();

    return day === 0 ? 6 : day - 1;
}

function getDateKey(dateValue) {
    const date = new Date(dateValue);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function addDays(dateValue, days) {
    const date = new Date(dateValue);

    date.setDate(date.getDate() + days);

    return date;
}

function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHTML(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value).replaceAll("`", "&#096;");
}
