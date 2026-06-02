/* ============================================================
   STUDYFLOW — COMPLETE JS
   ============================================================ */

// ===================== NAVIGATION =====================
function navigate(section) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(section).classList.add('active');
  const navItem = document.querySelector(`[data-section="${section}"]`);
  if (navItem) navItem.classList.add('active');
  closeSidebar();
  if (section === 'analytics') renderCharts();
  if (section === 'quotes') renderQuoteCards();
  if (section === 'timetable') renderTimetable();
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigate(item.dataset.section);
  });
});

// ===== HAMBURGER =====
const hamburger = document.getElementById('hamburger');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');

hamburger.addEventListener('click', () => {
  sidebar.classList.toggle('open');
  overlay.classList.toggle('show');
});

overlay.addEventListener('click', closeSidebar);

function closeSidebar() {
  sidebar.classList.remove('open');
  overlay.classList.remove('show');
}

// ===================== STORAGE =====================
function save(key, data) { localStorage.setItem('sf_' + key, JSON.stringify(data)); }
function load(key, def = []) { try { return JSON.parse(localStorage.getItem('sf_' + key)) || def; } catch { return def; } }

// ===================== LIVE CLOCK =====================
function updateClock() {
  const now = new Date();
  const h = now.getHours();
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  document.getElementById('liveTime').textContent = timeStr;
  const greet = h >= 5 && h < 12 ? 'Morning' : h >= 12 && h < 17 ? 'Afternoon' : h >= 17 && h < 21 ? 'Evening' : 'Night';
  document.getElementById('greeting-time').textContent = greet;
  document.getElementById('sidebarDate').textContent = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}

setInterval(updateClock, 1000);
updateClock();

// ===================== TOAST =====================
function showToast(msg, color = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.background = color || 'var(--accent)';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ===================== TODOS =====================
let todos = load('todos');
let todoFilter = 'all';

function addTodo() {
  const input = document.getElementById('todoInput');
  const text = input.value.trim();
  if (!text) return showToast('Please enter a task!', 'var(--red)');
  const todo = {
    id: Date.now(),
    text,
    priority: document.getElementById('todoPriority').value,
    category: document.getElementById('todoCategory').value,
    due: document.getElementById('todoDue').value,
    done: false,
    createdAt: new Date().toISOString().split('T')[0]
  };
  todos.unshift(todo);
  save('todos', todos);
  input.value = '';
  document.getElementById('todoDue').value = '';
  renderTodos();
  updateDashboard();
  showToast('✅ Task added!');
}

function toggleTodo(id) {
  todos = todos.map(t => t.id === id ? { ...t, done: !t.done } : t);
  save('todos', todos);
  renderTodos();
  updateDashboard();
}

function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  save('todos', todos);
  renderTodos();
  updateDashboard();
}

function filterTodos(f, btn) {
  todoFilter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderTodos();
}

function renderTodos() {
  const list = document.getElementById('todoList');
  let filtered = todos;
  if (todoFilter === 'pending') filtered = todos.filter(t => !t.done);
  else if (todoFilter === 'done') filtered = todos.filter(t => t.done);
  else if (todoFilter === 'high') filtered = todos.filter(t => t.priority === 'high');

  if (!filtered.length) {
    list.innerHTML = `<li style="text-align:center;color:var(--text-muted);padding:24px">No tasks found 🎉</li>`;
  } else {
    list.innerHTML = filtered.map(t => `
      <li class="todo-item ${t.done ? 'done' : ''}">
        <input type="checkbox" class="todo-cb" ${t.done ? 'checked' : ''} onchange="toggleTodo(${t.id})" />
        <span class="todo-text">${escHtml(t.text)}</span>
        <div class="todo-meta">
          <div class="priority-dot p-${t.priority}" title="${t.priority}"></div>
          <span class="todo-cat-badge">${t.category}</span>
          ${t.due ? `<span class="todo-due">📅 ${t.due}</span>` : ''}
        </div>
        <button class="todo-del" onclick="deleteTodo(${t.id})">🗑</button>
      </li>
    `).join('');
  }

  const done = todos.filter(t => t.done).length;
  const total = todos.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('todoProgressBar').style.width = pct + '%';
  document.getElementById('todoProgressLabel').textContent = `${done} of ${total} tasks completed (${pct}%)`;
}

document.getElementById('todoInput').addEventListener('keydown', e => { if (e.key === 'Enter') addTodo(); });

// ===================== STUDY TIMER =====================
let timerInterval = null;
let timerRunning = false;
let currentMode = 'pomodoro';
let timeLeft = 25 * 60;
let totalTime = 25 * 60;
let sessionCount = load('sessions', { count: 0, date: '' }).count || 0;
let focusSeconds = load('focusSeconds', { secs: 0, date: '' }).secs || 0;
let studyLog = load('studyLog');

const modes = { pomodoro: 25, short: 5, long: 15 };

function setMode(mode, btn) {
  if (timerRunning) return;
  currentMode = mode;
  document.querySelectorAll('.mode-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const labels = { pomodoro: 'Focus Time', short: 'Short Break', long: 'Long Break' };
  document.getElementById('timerLabel').textContent = labels[mode];
  updateDurations();
}

function updateDurations() {
  modes.pomodoro = parseInt(document.getElementById('pomDur').value) || 25;
  modes.short = parseInt(document.getElementById('shortDur').value) || 5;
  modes.long = parseInt(document.getElementById('longDur').value) || 15;
  if (!timerRunning) {
    timeLeft = modes[currentMode] * 60;
    totalTime = timeLeft;
    updateTimerDisplay();
  }
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    document.getElementById('startBtn').textContent = '▶ Resume';
  } else {
    timerRunning = true;
    document.getElementById('startBtn').textContent = '⏸ Pause';
    timerInterval = setInterval(() => {
      timeLeft--;
      if (currentMode === 'pomodoro') {
        focusSeconds++;
        saveFocusData();
        updateDashboard();
      }
      updateTimerDisplay();
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        timerRunning = false;
        document.getElementById('startBtn').textContent = '▶ Start';
        if (currentMode === 'pomodoro') {
          sessionCount++;
          saveSessionData();
          const logEntry = { label: `Pomodoro Session #${sessionCount}`, time: new Date().toLocaleTimeString() };
          studyLog.unshift(logEntry);
          if (studyLog.length > 20) studyLog.pop();
          save('studyLog', studyLog);
          renderStudyLog();
          showToast(`🍅 Session #${sessionCount} complete! Take a break.`, 'var(--teal)');
        } else {
          showToast('Break over! Ready to focus?', 'var(--accent)');
        }
        timeLeft = modes[currentMode] * 60;
        totalTime = timeLeft;
        updateTimerDisplay();
        updateDashboard();
      }
    }, 1000);
  }
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  document.getElementById('startBtn').textContent = '▶ Start';
  timeLeft = modes[currentMode] * 60;
  totalTime = timeLeft;
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const s = (timeLeft % 60).toString().padStart(2, '0');
  document.getElementById('timerDisplay').textContent = `${m}:${s}`;
  document.getElementById('sessionCount').textContent = sessionCount;
  const pct = (timeLeft / totalTime);
  const circumference = 628.3;
  document.getElementById('ringProgress').style.strokeDashoffset = circumference * pct;
}

function saveSessionData() { save('sessions', { count: sessionCount, date: new Date().toISOString().split('T')[0] }); }
function saveFocusData() { save('focusSeconds', { secs: focusSeconds, date: new Date().toISOString().split('T')[0] }); }

function renderStudyLog() {
  const log = document.getElementById('studyLog');
  if (!studyLog.length) { log.innerHTML = '<p style="color:var(--text-muted);font-size:13px">No sessions yet. Start your first Pomodoro!</p>'; return; }
  log.innerHTML = studyLog.map(e => `<div class="log-item">${e.label}<div class="log-time">${e.time}</div></div>`).join('');
}

// SVG gradient injection
const svgNS = 'http://www.w3.org/2000/svg';
const defs = document.createElementNS(svgNS, 'defs');
const grad = document.createElementNS(svgNS, 'linearGradient');
grad.setAttribute('id', 'timerGrad');
grad.setAttribute('x1', '0%'); grad.setAttribute('y1', '0%');
grad.setAttribute('x2', '100%'); grad.setAttribute('y2', '100%');
const s1 = document.createElementNS(svgNS, 'stop');
s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#6c63ff');
const s2 = document.createElementNS(svgNS, 'stop');
s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', '#00d4aa');
grad.appendChild(s1); grad.appendChild(s2); defs.appendChild(grad);
document.querySelector('.timer-ring').prepend(defs);

// ===================== NOTES =====================
let notes = load('notes');
let activeNoteId = null;

function addNote() {
  const title = document.getElementById('noteTitle').value.trim();
  if (!title) return showToast('Enter a note title!', 'var(--red)');
  const note = {
    id: Date.now(),
    title,
    subject: document.getElementById('noteSubject').value,
    body: '',
    updatedAt: new Date().toLocaleString()
  };
  notes.unshift(note);
  save('notes', notes);
  document.getElementById('noteTitle').value = '';
  renderNotesList();
  openNote(note.id);
  showToast('📝 Note created!');
}

function renderNotesList() {
  const list = document.getElementById('notesList');
  if (!notes.length) { list.innerHTML = '<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:16px">No notes yet</p>'; return; }
  list.innerHTML = notes.map(n => `
    <div class="note-card ${n.id === activeNoteId ? 'active' : ''}" onclick="openNote(${n.id})">
      <div class="note-card-title">${escHtml(n.title)}</div>
      <div class="note-card-subject">${n.subject}</div>
      <div class="note-card-preview">${escHtml(n.body.substring(0, 60)) || 'Empty note...'}</div>
    </div>
  `).join('');
}

function openNote(id) {
  activeNoteId = id;
  const note = notes.find(n => n.id === id);
  if (!note) return;
  renderNotesList();
  document.getElementById('noteEditorEmpty').style.display = 'none';
  const content = document.getElementById('noteEditorContent');
  content.style.display = 'flex';
  content.style.flexDirection = 'column';
  document.getElementById('noteEditTitle').value = note.title;
  const subjSel = document.getElementById('noteEditSubject');
  const subjects = ['Mathematics','Physics','Chemistry','Biology','English','History','Other'];
  subjSel.innerHTML = subjects.map(s => `<option ${s === note.subject ? 'selected' : ''}>${s}</option>`).join('');
  document.getElementById('noteBody').value = note.body;
  updateWordCount();
}

function saveNote() {
  if (!activeNoteId) return;
  notes = notes.map(n => n.id === activeNoteId ? {
    ...n,
    title: document.getElementById('noteEditTitle').value,
    subject: document.getElementById('noteEditSubject').value,
    body: document.getElementById('noteBody').value,
    updatedAt: new Date().toLocaleString()
  } : n);
  save('notes', notes);
  renderNotesList();
  showToast('💾 Note saved!');
}

function deleteNote() {
  if (!activeNoteId) return;
  notes = notes.filter(n => n.id !== activeNoteId);
  save('notes', notes);
  activeNoteId = null;
  document.getElementById('noteEditorEmpty').style.display = 'flex';
  document.getElementById('noteEditorContent').style.display = 'none';
  renderNotesList();
  showToast('🗑 Note deleted.', 'var(--red)');
}

function updateWordCount() {
  const text = document.getElementById('noteBody').value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  document.getElementById('noteWordCount').textContent = `${words} word${words !== 1 ? 's' : ''}`;
}

document.getElementById('noteBody').addEventListener('input', updateWordCount);
document.getElementById('noteBody').addEventListener('keydown', e => { if (e.ctrlKey && e.key === 's') { e.preventDefault(); saveNote(); } });

// ===================== ATTENDANCE =====================
let subjects = load('subjects');

function addSubject() {
  const name = document.getElementById('subjectName').value.trim();
  const total = parseInt(document.getElementById('totalClasses').value);
  const attended = parseInt(document.getElementById('attendedClasses').value);
  if (!name || isNaN(total) || isNaN(attended)) return showToast('Fill all fields!', 'var(--red)');
  if (attended > total) return showToast('Attended cannot exceed total!', 'var(--red)');
  subjects.push({ id: Date.now(), name, total, attended });
  save('subjects', subjects);
  document.getElementById('subjectName').value = '';
  document.getElementById('totalClasses').value = '';
  document.getElementById('attendedClasses').value = '';
  renderAttendance();
  updateDashboard();
  showToast('📊 Subject added!');
}

function updateAttendance(id, field, val) {
  subjects = subjects.map(s => {
    if (s.id === id) {
      const updated = { ...s, [field]: parseInt(val) || 0 };
      if (updated.attended > updated.total) updated.attended = updated.total;
      return updated;
    }
    return s;
  });
  save('subjects', subjects);
  renderAttendance();
  updateDashboard();
}

function deleteSubject(id) {
  subjects = subjects.filter(s => s.id !== id);
  save('subjects', subjects);
  renderAttendance();
  updateDashboard();
}

function renderAttendance() {
  const list = document.getElementById('attendanceList');
  if (!subjects.length) { list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;text-align:center;padding:24px">No subjects added yet</p>'; }
  else {
    list.innerHTML = subjects.map(s => {
      const pct = s.total ? Math.round((s.attended / s.total) * 100) : 0;
      const cls = pct >= 75 ? 'pct-good' : pct >= 60 ? 'pct-warn' : 'pct-bad';
      const barColor = pct >= 75 ? 'var(--green)' : pct >= 60 ? 'var(--yellow)' : 'var(--red)';
      const needed = pct < 75 ? Math.max(0, Math.ceil((0.75 * s.total - s.attended) / 0.25)) : 0;
      return `
        <div class="attend-item">
          <div class="attend-header">
            <span class="attend-subject">${escHtml(s.name)}</span>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="attend-pct ${cls}">${pct}%</span>
              <button class="attend-del" onclick="deleteSubject(${s.id})">🗑</button>
            </div>
          </div>
          <div class="attend-bar-wrap"><div class="attend-bar" style="width:${pct}%;background:${barColor}"></div></div>
          <div class="attend-info">
            <span>
              Attended: <input type="number" value="${s.attended}" min="0" max="${s.total}" style="width:50px;background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:6px;padding:2px 6px;font-size:13px" onchange="updateAttendance(${s.id},'attended',this.value)" /> /
              Total: <input type="number" value="${s.total}" min="0" style="width:50px;background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:6px;padding:2px 6px;font-size:13px" onchange="updateAttendance(${s.id},'total',this.value)" />
            </span>
            <span>${needed > 0 ? `⚠️ Need ${needed} more classes to reach 75%` : '✅ Attendance OK'}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Summary
  const avgPct = subjects.length ? Math.round(subjects.reduce((a, s) => a + (s.total ? (s.attended / s.total) * 100 : 0), 0) / subjects.length) : 0;
  const low = subjects.filter(s => s.total && (s.attended / s.total) * 100 < 75);
  document.getElementById('attendSummary').innerHTML = subjects.length ? `
    <strong>Overall Average: ${avgPct}%</strong> &nbsp;|&nbsp;
    ${low.length ? `⚠️ Low attendance in: <strong style="color:var(--red)">${low.map(s => s.name).join(', ')}</strong>` : '✅ All subjects above 75%'}
  ` : '';
}

// ===================== GOALS =====================
let goals = load('goals');

function addGoal() {
  const title = document.getElementById('goalTitle').value.trim();
  const deadline = document.getElementById('goalDeadline').value;
  if (!title) return showToast('Enter goal title!', 'var(--red)');
  goals.push({ id: Date.now(), title, deadline, category: document.getElementById('goalCategory').value, progress: 0 });
  save('goals', goals);
  document.getElementById('goalTitle').value = '';
  document.getElementById('goalDeadline').value = '';
  renderGoals();
  updateDashboard();
  showToast('🎯 Goal added!');
}

function updateGoalProgress(id, val) {
  goals = goals.map(g => g.id === id ? { ...g, progress: parseInt(val) } : g);
  save('goals', goals);
  renderGoals();
  updateDashboard();
}

function deleteGoal(id) {
  goals = goals.filter(g => g.id !== id);
  save('goals', goals);
  renderGoals();
  updateDashboard();
}

function renderGoals() {
  const list = document.getElementById('goalsList');
  if (!goals.length) { list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;text-align:center;padding:24px">Set your first goal!</p>'; return; }
  list.innerHTML = goals.map(g => {
    const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline) - new Date()) / 86400000) : null;
    return `
      <div class="goal-item">
        <div class="goal-header">
          <span class="goal-title">${escHtml(g.title)}</span>
          <span class="goal-cat">${g.category}</span>
        </div>
        ${g.deadline ? `<div class="goal-deadline">📅 ${g.deadline} ${daysLeft !== null ? `(${daysLeft > 0 ? daysLeft + ' days left' : daysLeft === 0 ? 'Today!' : 'Overdue'})` : ''}</div>` : ''}
        <div class="goal-progress-row">
          <div class="goal-progress-track"><div class="goal-progress-fill" style="width:${g.progress}%"></div></div>
          <span class="goal-pct-label">${g.progress}%</span>
        </div>
        <div class="goal-actions">
          <input type="range" class="goal-range" min="0" max="100" value="${g.progress}" oninput="updateGoalProgress(${g.id}, this.value)" />
          <button class="btn-sm btn-sm-danger" onclick="deleteGoal(${g.id})">🗑</button>
        </div>
      </div>
    `;
  }).join('');
}

// ===================== TIMETABLE =====================
let timetable = load('timetable');
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_COLORS = ['#6c63ff','#00d4aa','#ff9a3c','#a78bfa','#ff6584','#4cda9b'];

function addTimetableEntry() {
  const day = document.getElementById('ttDay').value;
  const start = document.getElementById('ttStart').value;
  const end = document.getElementById('ttEnd').value;
  const subject = document.getElementById('ttSubject').value.trim();
  const room = document.getElementById('ttRoom').value.trim();
  if (!start || !end || !subject) return showToast('Fill day, time, and subject!', 'var(--red)');
  timetable.push({ id: Date.now(), day, start, end, subject, room });
  save('timetable', timetable);
  document.getElementById('ttStart').value = '';
  document.getElementById('ttEnd').value = '';
  document.getElementById('ttSubject').value = '';
  document.getElementById('ttRoom').value = '';
  renderTimetable();
  showToast('📅 Schedule added!');
}

function deleteTTEntry(id) {
  timetable = timetable.filter(t => t.id !== id);
  save('timetable', timetable);
  renderTimetable();
}

function renderTimetable() {
  const grid = document.getElementById('timetableGrid');
  grid.innerHTML = DAYS.map((day, i) => {
    const entries = timetable.filter(t => t.day === day).sort((a, b) => a.start.localeCompare(b.start));
    return `
      <div class="tt-day-col">
        <div class="tt-day-label" style="color:${DAY_COLORS[i]}">${day}</div>
        ${entries.length ? entries.map(e => `
          <div class="tt-entry" style="border-color:${DAY_COLORS[i]}40;background:linear-gradient(135deg,${DAY_COLORS[i]}18,${DAY_COLORS[i]}08)">
            <div class="tt-entry-subject">${escHtml(e.subject)}</div>
            <div class="tt-entry-time">🕐 ${e.start} – ${e.end}</div>
            ${e.room ? `<div class="tt-entry-room">📍 ${escHtml(e.room)}</div>` : ''}
            <button class="tt-del" onclick="deleteTTEntry(${e.id})">✕</button>
          </div>
        `).join('') : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:8px">Free</div>'}
      </div>
    `;
  }).join('');
}

// ===================== EXAMS =====================
let exams = load('exams');

function addExam() {
  const name = document.getElementById('examName').value.trim();
  const date = document.getElementById('examDate').value;
  if (!name || !date) return showToast('Enter exam name and date!', 'var(--red)');
  exams.push({ id: Date.now(), name, date, type: document.getElementById('examType').value });
  save('exams', exams);
  document.getElementById('examName').value = '';
  document.getElementById('examDate').value = '';
  renderExams();
  updateDashboard();
  showToast('🏆 Exam added!');
}

function deleteExam(id) {
  exams = exams.filter(e => e.id !== id);
  save('exams', exams);
  renderExams();
  updateDashboard();
}

function renderExams() {
  const list = document.getElementById('examList');
  if (!exams.length) { list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;text-align:center;padding:24px">No exams added yet!</p>'; return; }

  const sorted = [...exams].sort((a, b) => new Date(a.date) - new Date(b.date));
  list.innerHTML = sorted.map(e => {
    const now = new Date();
    const exam = new Date(e.date);
    const diffMs = exam - now;
    const diffDays = Math.ceil(diffMs / 86400000);
    const diffHrs = Math.floor(diffMs / 3600000);

    let urgency = 'safe';
    let countdownText = '';
    if (diffMs < 0) { urgency = 'urgent'; countdownText = 'PAST'; }
    else if (diffDays <= 3) { urgency = 'urgent'; countdownText = diffHrs < 24 ? `${diffHrs}h` : `${diffDays}d`; }
    else if (diffDays <= 7) { urgency = 'soon'; countdownText = `${diffDays}d`; }
    else { countdownText = `${diffDays}d`; }

    const colorMap = { urgent: 'var(--red)', soon: 'var(--yellow)', safe: 'var(--green)' };
    return `
      <div class="exam-card ${urgency}">
        <button class="exam-del" onclick="deleteExam(${e.id})">✕</button>
        <div class="exam-type-badge">${e.type}</div>
        <div class="exam-name">${escHtml(e.name)}</div>
        <div class="exam-countdown-big" style="color:${colorMap[urgency]}">${countdownText}</div>
        <div class="exam-countdown-label">${diffMs < 0 ? 'exam passed' : 'remaining'}</div>
        <div class="exam-date-str">📅 ${exam.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}</div>
      </div>
    `;
  }).join('');
}

setInterval(renderExams, 60000);

// ===================== DASHBOARD UPDATE =====================
function updateDashboard() {
  // Tasks done today
  const today = new Date().toISOString().split('T')[0];
  const doneTasks = todos.filter(t => t.done).length;
  document.getElementById('stat-tasks').textContent = doneTasks;

  // Focus time
  const hrs = (focusSeconds / 3600).toFixed(1);
  document.getElementById('stat-focus').textContent = hrs + 'h';

  // Goals avg
  const avgGoal = goals.length ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length) : 0;
  document.getElementById('stat-goals').textContent = avgGoal + '%';

  // Attendance avg
  const avgAtt = subjects.length ? Math.round(subjects.reduce((a, s) => a + (s.total ? (s.attended / s.total) * 100 : 0), 0) / subjects.length) : 0;
  document.getElementById('stat-attend').textContent = avgAtt + '%';

  // Dash todos
  const dashTodos = document.getElementById('dash-todos');
  const recent = todos.slice(0, 5);
  dashTodos.innerHTML = recent.length ? recent.map(t => `
    <div class="dash-todo-item">
      <span>${t.done ? '✅' : '⬜'}</span>
      <span style="${t.done ? 'text-decoration:line-through' : ''}">${escHtml(t.text)}</span>
      <span class="priority-dot p-${t.priority}" style="margin-left:auto"></span>
    </div>
  `).join('') : '<p style="color:var(--text-muted);font-size:13px">No tasks yet!</p>';

  // Dash exams
  const dashExams = document.getElementById('dash-exams');
  const sorted = [...exams].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 4);
  dashExams.innerHTML = sorted.length ? sorted.map(e => {
    const days = Math.ceil((new Date(e.date) - new Date()) / 86400000);
    const color = days <= 3 ? 'var(--red)' : days <= 7 ? 'var(--yellow)' : 'var(--teal)';
    return `<div class="dash-todo-item"><span>🏆</span><span>${escHtml(e.name)}</span><span style="color:${color};margin-left:auto;font-weight:700;font-size:12px">${days > 0 ? days + 'd' : 'Past'}</span></div>`;
  }).join('') : '<p style="color:var(--text-muted);font-size:13px">No exams added!</p>';

  // Quote
  const q = QUOTES[Math.floor(Date.now() / 86400000) % QUOTES.length];
  document.getElementById('dash-quote-text').textContent = q.text;
  document.getElementById('dash-quote-author').textContent = '— ' + q.author;
}

// ===================== ANALYTICS =====================
let charts = {};

function renderCharts() {
  renderFocusChart();
  renderTaskChart();
  renderAttendChart();
  renderGoalChart();
}

function drawBarChart(canvas, labels, data, colors, title) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const pad = { top: 20, bottom: 40, left: 40, right: 20 };
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;
  const max = Math.max(...data, 1);
  const barW = (chartW / labels.length) * 0.6;
  const gap = (chartW / labels.length) * 0.4;

  ctx.fillStyle = '#1b1f30';
  ctx.fillRect(0, 0, W, H);

  // Grid
  ctx.strokeStyle = '#252840';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + chartH - (i / 4) * chartH;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
    ctx.fillStyle = '#8b90b8'; ctx.font = '11px DM Sans'; ctx.textAlign = 'right';
    ctx.fillText(((max * i / 4).toFixed(1)).replace('.0', ''), pad.left - 4, y + 4);
  }

  // Bars
  data.forEach((v, i) => {
    const x = pad.left + i * (chartW / labels.length) + gap / 2;
    const barH = (v / max) * chartH;
    const y = pad.top + chartH - barH;
    const grad = ctx.createLinearGradient(x, y, x, y + barH);
    grad.addColorStop(0, colors[i % colors.length] + 'ff');
    grad.addColorStop(1, colors[i % colors.length] + '55');
    ctx.fillStyle = grad;
    const r = Math.min(6, barW / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + barW - r, y);
    ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
    ctx.lineTo(x + barW, y + barH);
    ctx.lineTo(x, y + barH);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    // Label
    ctx.fillStyle = '#8b90b8'; ctx.font = '11px DM Sans'; ctx.textAlign = 'center';
    ctx.fillText(labels[i], x + barW / 2, H - pad.bottom + 16);
    // Value
    if (v > 0) {
      ctx.fillStyle = '#e8eaf6'; ctx.font = 'bold 11px DM Sans';
      ctx.fillText(v % 1 === 0 ? v : v.toFixed(1), x + barW / 2, y - 4);
    }
  });
}

function renderFocusChart() {
  const canvas = document.getElementById('focusChart');
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const data = days.map(() => parseFloat((Math.random() * 4 + 0.5).toFixed(1)));
  data[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1] = parseFloat((focusSeconds / 3600).toFixed(1));
  drawBarChart(canvas, days, data, ['#6c63ff','#8b5cf6','#00d4aa','#a78bfa','#ff9a3c','#4cda9b','#ff6584'], 'Focus Hours');
}

function renderTaskChart() {
  const canvas = document.getElementById('taskChart');
  const cats = ['Study','Assignment','Personal','Other'];
  const data = cats.map(c => todos.filter(t => t.category === c.toLowerCase() && t.done).length);
  drawBarChart(canvas, cats, data, ['#6c63ff','#ff9a3c','#4cda9b','#a78bfa'], 'Tasks');
}

function renderAttendChart() {
  const canvas = document.getElementById('attendChart');
  if (!subjects.length) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1b1f30'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#8b90b8'; ctx.font = '14px DM Sans'; ctx.textAlign = 'center';
    ctx.fillText('No subjects added yet', canvas.width / 2, canvas.height / 2);
    return;
  }
  const labels = subjects.map(s => s.name.substring(0, 5));
  const data = subjects.map(s => s.total ? Math.round((s.attended / s.total) * 100) : 0);
  const colors = data.map(d => d >= 75 ? '#4cda9b' : d >= 60 ? '#ffd166' : '#ff5e7e');
  drawBarChart(canvas, labels, data, colors, 'Attendance %');
}

function renderGoalChart() {
  const canvas = document.getElementById('goalChart');
  if (!goals.length) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1b1f30'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#8b90b8'; ctx.font = '14px DM Sans'; ctx.textAlign = 'center';
    ctx.fillText('No goals added yet', canvas.width / 2, canvas.height / 2);
    return;
  }
  const labels = goals.map(g => g.title.substring(0, 6));
  const data = goals.map(g => g.progress);
  drawBarChart(canvas, labels, data, ['#6c63ff','#00d4aa','#ff9a3c','#a78bfa','#ff6584'], 'Progress %');
}

// ===================== MOTIVATIONAL QUOTES =====================
const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "You are never too old to set another goal or to dream a new dream.", author: "C.S. Lewis" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "Success is not final, failure is not fatal: It is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "Education is the most powerful weapon which you can use to change the world.", author: "Nelson Mandela" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { text: "Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.", author: "Richard Feynman" },
  { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "Success doesn't just find you. You have to go out and get it.", author: "Unknown" },
  { text: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "Unknown" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Unknown" },
  { text: "Do something today that your future self will thank you for.", author: "Sean Patrick Flanery" }
];

let savedQuotes = load('savedQuotes');
let currentQuoteIdx = Math.floor(Date.now() / 86400000) % QUOTES.length;

function newQuote() {
  currentQuoteIdx = (currentQuoteIdx + 1) % QUOTES.length;
  renderCurrentQuote();
}

function renderCurrentQuote() {
  const q = QUOTES[currentQuoteIdx];
  document.getElementById('quoteHeroText').textContent = `"${q.text}"`;
  document.getElementById('quoteHeroAuthor').textContent = '— ' + q.author;
}

function saveQuote(idx) {
  const q = QUOTES[idx];
  if (!savedQuotes.find(s => s.text === q.text)) {
    savedQuotes.push(q);
    save('savedQuotes', savedQuotes);
    renderSavedQuotes();
    showToast('📌 Quote saved!');
  } else {
    showToast('Already saved!', 'var(--yellow)');
  }
}

function renderSavedQuotes() {
  const el = document.getElementById('savedQuotesList');
  el.innerHTML = savedQuotes.length
    ? savedQuotes.map(q => `<div class="saved-quote-item">"${escHtml(q.text)}" <br><small style="color:var(--accent)">— ${q.author}</small></div>`).join('')
    : '<p style="color:var(--text-muted);font-size:13px">No saved quotes yet</p>';
}

function renderQuoteCards() {
  renderCurrentQuote();
  renderSavedQuotes();
  const grid = document.getElementById('quotesGrid');
  grid.innerHTML = QUOTES.map((q, i) => `
    <div class="q-card" onclick="openQuoteCard(${i})">
      "${escHtml(q.text)}"
      <div class="q-card-author">— ${q.author}</div>
      <button class="q-save-btn" onclick="event.stopPropagation();saveQuote(${i})">📌 Save</button>
    </div>
  `).join('');
}

function openQuoteCard(i) {
  currentQuoteIdx = i;
  renderCurrentQuote();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===================== UTILS =====================
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ===================== INIT =====================
function init() {
  renderTodos();
  renderNotesList();
  renderAttendance();
  renderGoals();
  renderTimetable();
  renderExams();
  renderStudyLog();
  updateTimerDisplay();
  updateDashboard();
  renderCurrentQuote();
  renderSavedQuotes();
}

init();