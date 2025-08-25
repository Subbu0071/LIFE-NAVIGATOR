/* LifeNavigator Prototype — Pure JS + Bootstrap
   Features: boards/tasks/drag-drop/localStorage/themes/stats/shortcuts/search/labels
*/

(() => {
  // Helpers
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // DOM refs
  const boardsScroll = $('#boardsScroll');
  const boardListNav = $('#boardListNav');
  const addBoardBtn = $('#addBoardBtn');
  const fabAddBoard = $('#fabAddBoard');
  const fabAddTask = $('#fabAddTask');
  const searchInput = $('#searchInput');
  const labelFilter = $('#labelFilter');

  // Modals (Bootstrap instances will be created on demand)
  const boardModalEl = $('#boardModal');
  const taskModalEl = $('#taskModal');
  const statsModalEl = $('#statsModal');

  // Forms & inputs
  const boardForm = $('#boardForm');
  const boardNameInput = $('#boardName');
  const boardColorInput = $('#boardColor');

  const taskForm = $('#taskForm');
  const taskTitle = $('#taskTitle');
  const taskDesc = $('#taskDesc');
  const taskDeadline = $('#taskDeadline');
  const taskLabel = $('#taskLabel');
  const taskBoardId = $('#taskBoardId');
  const taskIdInput = $('#taskId');

  // Details panel
  const detailsPanel = $('#detailsPanel');
  const detailsEmpty = $('#detailsEmpty');
  const detailsContent = $('#detailsContent');
  const detailTitle = $('#detailTitle');
  const detailDesc = $('#detailDesc');
  const detailLabels = $('#detailLabels');
  const detailDeadline = $('#detailDeadline');
  const detailCompleted = $('#detailCompleted');
  const deleteTaskBtn = $('#deleteTaskBtn');
  const editTaskBtn = $('#editTaskBtn');

  // Stats elements
  const statTotal = $('#statTotal');
  const statDone = $('#statDone');
  const statPending = $('#statPending');
  const statsChartCtx = $('#statsChart');

  // App data model
  let state = {
    boards: []
  };

  const STORAGE_KEY = 'lifenavigator_v1';
  const THEME_KEY = 'lifenavigator_theme';

  // Bootstrapping
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = JSON.parse(raw);
      else {
        // Seed with friendly example data
        state = {
          boards: [
            {
              id: id(),
              name: 'Backlog',
              color: '#78b0ff',
              tasks: [
                { id: id(), title: 'Design hero layout', description: 'Create glassmorphism header', label: 'medium', deadline: null, completed: false, order: 0 },
                { id: id(), title: 'Write README', description: '', label: 'low', deadline: null, completed: false, order: 1 }
              ]
            },
            {
              id: id(),
              name: 'In Progress',
              color: '#ffd66b',
              tasks: [
                { id: id(), title: 'Prototype interaction', description: 'Drag & drop skeleton', label: 'urgent', deadline: null, completed: false, order: 0 }
              ]
            },
            {
              id: id(),
              name: 'Done',
              color: '#8ee39a',
              tasks: [
                { id: id(), title: 'Project idea', description: 'LifeNavigator concept', label: 'low', deadline: null, completed: true, order: 0 }
              ]
            }
          ]
        };
        saveState();
      }
    } catch (e) {
      console.error('loadState error', e);
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderBoards();
    renderBoardListNav();
    updateStats();
  }

  // Utilities
  function id(prefix = '') {
    return prefix + Math.random().toString(36).slice(2, 9);
  }

  function findBoard(bId) {
    return state.boards.find(b => b.id === bId);
  }

  function findTask(boardId, taskId) {
    const b = findBoard(boardId);
    return b ? b.tasks.find(t => t.id === taskId) : null;
  }

  // Rendering
  function renderBoards() {
    boardsScroll.innerHTML = '';
    const search = searchInput.value.trim().toLowerCase();
    const label = labelFilter.value;

    state.boards.forEach(board => {
      const boardEl = document.createElement('div');
      boardEl.className = 'board';
      boardEl.style.borderLeft = `6px solid ${board.color || '#78b0ff'}`;

      boardEl.innerHTML = `
        <div class="board-header mb-2">
          <div>
            <div class="board-title">${escapeHtml(board.name)}</div>
            <div class="text-muted small">${board.tasks.length} cards</div>
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-outline-secondary btn-edit-board" data-id="${board.id}"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm btn-outline-danger btn-delete-board" data-id="${board.id}"><i class="bi bi-trash"></i></button>
          </div>
        </div>
        <div class="task-list" data-board="${board.id}"></div>
        <div class="mt-2 d-flex gap-2">
          <button class="btn btn-sm btn-outline-primary w-100 btn-add-task" data-board="${board.id}"><i class="bi bi-plus-lg"></i> Add</button>
        </div>
      `;

      // Render tasks
      const taskList = $('.task-list', boardEl);
      const tasks = board.tasks
        .slice().sort((a,b) => (a.order||0)-(b.order||0))
        .filter(t => {
          if (label && t.label !== label) return false;
          if (!search) return true;
          return t.title.toLowerCase().includes(search) || (t.description || '').toLowerCase().includes(search);
        });

      if (!tasks.length) {
        taskList.innerHTML = `<div class="empty-board">No tasks — add one</div>`;
      } else {
        tasks.forEach(t => {
          const card = document.createElement('div');
          card.className = 'task-card';
          card.draggable = true;
          card.dataset.taskId = t.id;
          card.dataset.boardId = board.id;
          card.innerHTML = `
            <div class="d-flex justify-content-between align-items-start">
              <div class="fw-medium">${escapeHtml(t.title)}</div>
              <div class="small text-muted">${t.completed ? '<i class="bi bi-check2-circle"></i>' : ''}</div>
            </div>
            <div class="small mt-1 text-muted">${t.description ? escapeHtml(t.description).slice(0,60) : ''}</div>
            <div class="mt-2 d-flex align-items-center gap-2">
              ${t.label ? `<span class="label-chip ${labelClass(t.label)}">${labelEmoji(t.label)} ${t.label}</span>` : ''}
              ${t.deadline ? `<small class="text-muted">⏰ ${t.deadline}</small>` : ''}
            </div>
          `;

          // drag events
          card.addEventListener('dragstart', onDragStart);
          card.addEventListener('dblclick', () => openTaskDetails(board.id, t.id));
          // click selects
          card.addEventListener('click', () => openTaskDetails(board.id, t.id));

          taskList.appendChild(card);
        });
      }

      // drop handling for lists
      boardEl.querySelector('.task-list').addEventListener('dragover', onDragOver);
      boardEl.querySelector('.task-list').addEventListener('drop', onDrop);

      boardsScroll.appendChild(boardEl);
    });

    // attach buttons
    $$('.btn-add-task').forEach(b => b.addEventListener('click', () => openTaskModalForBoard(b.dataset.board)));
    $$('.btn-delete-board').forEach(b => b.addEventListener('click', () => {
      if (confirm('Delete board?')) {
        state.boards = state.boards.filter(x => x.id !== b.dataset.id);
        saveState();
      }
    }));
    $$('.btn-edit-board').forEach(b => b.addEventListener('click', () => openEditBoardModal(b.dataset.id)));
  }

  function renderBoardListNav() {
    boardListNav.innerHTML = '';
    state.boards.forEach(b => {
      const item = document.createElement('a');
      item.className = 'list-group-item list-group-item-action';
      item.href = '#';
      item.innerHTML = `<div class="d-flex justify-content-between align-items-center">
        <div><span class="small" style="background:${b.color};display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px;"></span>${escapeHtml(b.name)}</div>
        <div class="text-muted small">${b.tasks.length}</div>
      </div>`;
      item.addEventListener('click', (e) => {
        e.preventDefault();
        // scroll to this board
        const target = [...boardsScroll.children].find(ch => ch.querySelector('.task-list').dataset.board === b.id);
        if (target) target.scrollIntoView({ behavior: 'smooth', inline: 'start' });
      });
      boardListNav.appendChild(item);
    });
  }

  // Events & Actions
  function openEditBoardModal(boardId) {
    const b = findBoard(boardId);
    if (!b) return;
    boardNameInput.value = b.name;
    boardColorInput.value = b.color || '#78b0ff';
    boardModalEl.querySelector('.modal-title').textContent = 'Edit Board';
    boardForm.onsubmit = (e) => {
      e.preventDefault();
      b.name = boardNameInput.value.trim() || b.name;
      b.color = boardColorInput.value;
      saveState();
      bootstrap.Modal.getInstance(boardModalEl).hide();
    };
    new bootstrap.Modal(boardModalEl).show();
  }

  function openBoardModalForCreate() {
    boardNameInput.value = '';
    boardColorInput.value = '#78b0ff';
    boardModalEl.querySelector('.modal-title').textContent = 'Create Board';
    boardForm.onsubmit = (e) => {
      e.preventDefault();
      const name = boardNameInput.value.trim(); if (!name) return;
      state.boards.push({ id: id(), name, color: boardColorInput.value, tasks: [] });
      saveState();
      bootstrap.Modal.getInstance(boardModalEl).hide();
    };
    new bootstrap.Modal(boardModalEl).show();
  }

  function openTaskModalForBoard(boardId) {
    taskForm.reset();
    taskBoardId.value = boardId;
    taskIdInput.value = '';
    taskModalEl.querySelector('.modal-title').textContent = 'Add Task';
    taskForm.onsubmit = async (e) => {
      e.preventDefault();
      const b = findBoard(taskBoardId.value);
      if (!b) return;
      const newTask = {
        id: id(),
        title: taskTitle.value.trim(),
        description: taskDesc.value.trim(),
        deadline: taskDeadline.value || null,
        label: taskLabel.value || '',
        completed: false,
        order: b.tasks.length
      };
      b.tasks.push(newTask);
      saveState();
      bootstrap.Modal.getInstance(taskModalEl).hide();
    };
    new bootstrap.Modal(taskModalEl).show();
  }

  function openEditTaskModal(boardId, taskId) {
    const t = findTask(boardId, taskId);
    if (!t) return;
    taskBoardId.value = boardId;
    taskIdInput.value = taskId;
    taskTitle.value = t.title;
    taskDesc.value = t.description || '';
    taskDeadline.value = t.deadline || '';
    taskLabel.value = t.label || '';
    taskModalEl.querySelector('.modal-title').textContent = 'Edit Task';
    taskForm.onsubmit = (e) => {
      e.preventDefault();
      t.title = taskTitle.value.trim();
      t.description = taskDesc.value.trim();
      t.deadline = taskDeadline.value || null;
      t.label = taskLabel.value || '';
      saveState();
      bootstrap.Modal.getInstance(taskModalEl).hide();
    };
    new bootstrap.Modal(taskModalEl).show();
  }

  function openTaskDetails(boardId, taskId) {
    const t = findTask(boardId, taskId);
    if (!t) return;
    detailsEmpty.classList.add('d-none');
    detailsContent.classList.remove('d-none');
    detailTitle.textContent = t.title;
    detailDesc.innerHTML = t.description ? `<strong>Description:</strong><div>${escapeHtml(t.description)}</div>` : '';
    detailLabels.innerHTML = t.label ? `<span class="label-chip ${labelClass(t.label)}">${labelEmoji(t.label)} ${t.label}</span>` : '';
    detailDeadline.innerHTML = t.deadline ? `<strong>Deadline:</strong> ${t.deadline}` : '';

    detailCompleted.checked = !!t.completed;
    detailCompleted.onchange = () => {
      t.completed = detailCompleted.checked;
      saveState();
    };

    deleteTaskBtn.onclick = () => {
      if (!confirm('Delete task?')) return;
      const b = findBoard(boardId);
      b.tasks = b.tasks.filter(x => x.id !== taskId);
      saveState();
      detailsEmpty.classList.remove('d-none');
      detailsContent.classList.add('d-none');
    };

    editTaskBtn.onclick = () => openEditTaskModal(boardId, taskId);
  }

  // Drag & Drop
  let draggedTaskId = null;
  let draggedFromBoard = null;

  function onDragStart(e) {
    const el = e.target;
    draggedTaskId = el.dataset.taskId;
    draggedFromBoard = el.dataset.boardId;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedTaskId);
    el.classList.add('dragging');
  }

  function onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function onDrop(e) {
    e.preventDefault();
    const boardEl = e.currentTarget.closest('.board');
    const destBoardId = boardEl.querySelector('.task-list').dataset.board;
    const sourceBoard = findBoard(draggedFromBoard);
    const task = sourceBoard.tasks.find(t => t.id === draggedTaskId);
    if (!task) return;

    // Remove from source
    sourceBoard.tasks = sourceBoard.tasks.filter(t => t.id !== draggedTaskId);

    // Add to dest end
    const destBoard = findBoard(destBoardId);
    task.listId = destBoardId;
    destBoard.tasks.push(task);

    // recompute orders
    state.boards.forEach(b => {
      b.tasks.forEach((t, i) => t.order = i);
    });

    saveState();
    draggedTaskId = null;
    draggedFromBoard = null;
  }

  // Stats / Chart
  let statsChart = null;
  function updateStats() {
    const all = state.boards.flatMap(b => b.tasks);
    const total = all.length;
    const done = all.filter(t => t.completed).length;
    const pending = total - done;
    statTotal.textContent = total;
    statDone.textContent = done;
    statPending.textContent = pending;

    const data = {
      labels: ['Completed','Pending'],
      datasets: [{ data: [done, pending], backgroundColor: ['#10b981', '#3b82f6'] }]
    };
    if (!statsChart) {
      statsChart = new Chart(statsChartCtx, { type: 'pie', data });
    } else {
      statsChart.data = data;
      statsChart.update();
    }
  }

  // Theme manager
  function applyTheme(theme) {
    document.body.classList.remove('theme-dark', 'theme-gradient');
    if (theme === 'dark') document.body.classList.add('theme-dark');
    if (theme === 'gradient') document.body.classList.add('theme-gradient');
    localStorage.setItem(THEME_KEY, theme);
  }

  // Shortcuts
  function setupShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'N' || e.key === 'n') {
        e.preventDefault();
        // open quick task on first board if exists, else open create board
        if (state.boards.length) {
          const bId = state.boards[0].id;
          openTaskModalForBoard(bId);
        } else openBoardModalForCreate();
      } else if (e.key === 'B' || e.key === 'b') {
        e.preventDefault();
        openBoardModalForCreate();
      } else if (e.key === '/') {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'Escape') {
        // hide bootstrap modals if any
        $$('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide());
      }
    });
  }

  // Filters
  searchInput.addEventListener('input', () => renderBoards());
  labelFilter.addEventListener('change', () => renderBoards());

  // Escape / protect input shortcuts
  searchInput.addEventListener('keydown', (e) => e.stopPropagation());

  // Board create listeners
  addBoardBtn.addEventListener('click', openBoardModalForCreate);
  fabAddBoard.addEventListener('click', openBoardModalForCreate);
  fabAddTask.addEventListener('click', () => {
    if (state.boards.length) openTaskModalForBoard(state.boards[0].id);
    else openBoardModalForCreate();
  });

  // Stats open
  $('#openStats').addEventListener('click', () => new bootstrap.Modal(statsModalEl).show());
  $('#openCalendar').addEventListener('click', () => alert('Calendar view coming soon!'));

  // Board form submit handled in open board functions

  // Task form submit
  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const boardId = taskBoardId.value;
    const tId = taskIdInput.value;
    if (tId) {
      // edit existing
      const t = findTask(boardId, tId);
      if (t) {
        t.title = taskTitle.value.trim();
        t.description = taskDesc.value.trim();
        t.deadline = taskDeadline.value || null;
        t.label = taskLabel.value || '';
        saveState();
        bootstrap.Modal.getInstance(taskModalEl).hide();
      }
    } else {
      // handled in openTaskModalForBoard submit (we overwrite submit there)
    }
  });

  // Delete / reset storage
  $('#clearStorage').addEventListener('click', () => {
    if (!confirm('Clear local data and reset demo?')) return;
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  // Theme options wiring
  $$('.theme-option').forEach(el => el.addEventListener('click', (ev) => {
    ev.preventDefault();
    const t = el.dataset.theme;
    applyTheme(t);
  }));

  // helper label visuals
  function labelClass(label) {
    return label === 'urgent' ? 'label-urgent' : label === 'medium' ? 'label-medium' : 'label-low';
  }
  function labelEmoji(label) {
    return label === 'urgent' ? '🔴' : label === 'medium' ? '🟡' : '🟢';
  }

  // Escape HTML helper
  function escapeHtml(str) {
    if (!str) return '';
    return str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }

  // local UI wiring for create/edit handlers
  function openTaskModalForBoard(boardId) {
    taskForm.reset();
    taskBoardId.value = boardId;
    taskIdInput.value = '';
    taskModalEl.querySelector('.modal-title').textContent = 'Add Task';
    // override submit to create
    taskForm.onsubmit = (e) => {
      e.preventDefault();
      const b = findBoard(boardId);
      if (!b) return;
      const newTask = {
        id: id(),
        title: taskTitle.value.trim(),
        description: taskDesc.value.trim(),
        deadline: taskDeadline.value || null,
        label: taskLabel.value || '',
        completed: false,
        order: b.tasks.length
      };
      b.tasks.push(newTask);
      saveState();
      bootstrap.Modal.getInstance(taskModalEl).hide();
    };
    new bootstrap.Modal(taskModalEl).show();
  }

  // initial load
  loadState();
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');
  renderBoards();
  renderBoardListNav();
  setupShortcuts();
  updateStats();

  // ensure stats modal updates chart when opened
  $('#statsModal').addEventListener('shown.bs.modal', () => updateStats());

  // expose small debug on window
  window.LifeNavigator = {
    state,
    save: saveState
  };

  // small UX: auto-focus search with slash
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
    }
  });
})();
