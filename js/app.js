/* ===== App Module — UI 层 ===== */

(function () {
  // DOM 引用
  const inputEl = document.getElementById('todo-input');
  const addBtnEl = document.getElementById('add-btn');
  const priorityBtnEl = document.getElementById('priority-btn');
  const listEl = document.getElementById('todo-list');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyTextEl = document.getElementById('empty-text');
  const taskCountEl = document.getElementById('task-count');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const clearAllBtnEl = document.getElementById('clear-all-btn');
  const confirmDialog = document.getElementById('confirm-dialog');
  const confirmOkBtn = document.getElementById('confirm-ok');
  const confirmCancelBtn = document.getElementById('confirm-cancel');
  const toastContainer = document.getElementById('toast-container');

  // 添加时的优先级状态
  let addPriority = 'normal';

  // 增量渲染：缓存已渲染的 DOM 元素
  const renderedMap = new Map(); // todo.id → <li>

  // SVG 图标
  const CHECK_SVG = '<svg class="check-icon" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const DELETE_SVG = '<svg class="delete-icon" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  const STAR_SVG = '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path d="M10 1l2.39 4.84 5.34.78-3.87 3.77.91 5.32L10 13.27 5.23 15.71l.91-5.32L2.27 6.62l5.34-.78L10 1z"/></svg>';

  // ===== 时间格式化 =====

  function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const pad = n => n < 10 ? `0${n}` : n;

    const timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}`;

    const isToday = date.getFullYear() === now.getFullYear() &&
                    date.getMonth() === now.getMonth() &&
                    date.getDate() === now.getDate();

    if (isToday) return `今天 ${timeStr}`;

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = date.getFullYear() === yesterday.getFullYear() &&
                        date.getMonth() === yesterday.getMonth() &&
                        date.getDate() === yesterday.getDate();

    if (isYesterday) return `昨天 ${timeStr}`;

    return `${date.getMonth() + 1}月${date.getDate()}日 ${timeStr}`;
  }

  // ===== Toast =====

  function showToast(message, undoCallback) {
    const toast = document.createElement('div');
    toast.className = 'toast';

    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);

    if (undoCallback) {
      const undoBtn = document.createElement('button');
      undoBtn.className = 'toast-undo';
      undoBtn.textContent = '撤销';
      undoBtn.addEventListener('click', () => {
        undoCallback();
        removeToast(toast);
      });
      toast.appendChild(undoBtn);
    }

    toastContainer.appendChild(toast);

    // 3秒后自动消失
    const timer = setTimeout(() => removeToast(toast), 3000);
    toast._timer = timer;
  }

  function removeToast(toast) {
    if (!toast || !toast.parentNode) return;
    clearTimeout(toast._timer);
    toast.classList.add('toast--leaving');
    toast.addEventListener('animationend', () => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    });
  }

  // ===== 确认弹窗 =====

  function showConfirmDialog() {
    confirmDialog.hidden = false;
  }

  function hideConfirmDialog() {
    confirmDialog.hidden = true;
  }

  confirmCancelBtn.addEventListener('click', hideConfirmDialog);

  confirmOkBtn.addEventListener('click', () => {
    hideConfirmDialog();
    const removed = Store.deleteAllTodos();
    if (removed) {
      showToast(`已清空 ${removed.length} 项任务`, () => {
        Store.undoLastAction();
      });
    }
  });

  // 点击遮罩层关闭
  confirmDialog.addEventListener('click', (e) => {
    if (e.target === confirmDialog) hideConfirmDialog();
  });

  // ===== 增量渲染 =====

  // 就地更新已有 DOM 元素（完成状态、优先级变化）
  function updateTodoElement(li, todo) {
    // 更新重要标记
    if (todo.priority === 'important') {
      li.classList.add('todo-item--important');
    } else {
      li.classList.remove('todo-item--important');
    }

    // 更新复选框
    const checkbox = li.querySelector('.todo-checkbox');
    if (todo.completed) {
      checkbox.classList.add('checked');
      checkbox.setAttribute('aria-checked', 'true');
    } else {
      checkbox.classList.remove('checked');
      checkbox.setAttribute('aria-checked', 'false');
    }

    // 更新文本
    const textSpan = li.querySelector('.todo-text');
    textSpan.textContent = todo.text;
    if (todo.completed) {
      textSpan.classList.add('completed');
    } else {
      textSpan.classList.remove('completed');
    }

    // 更新优先级徽章
    const textRow = li.querySelector('.todo-text-row');
    let badge = textRow.querySelector('.todo-priority-badge');
    if (todo.priority === 'important') {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'todo-priority-badge';
        badge.textContent = '重要';
        textRow.appendChild(badge);
      }
    } else if (badge) {
      badge.remove();
    }

    // 更新星标按钮
    const starBtn = li.querySelector('.todo-star');
    if (todo.priority === 'important') {
      starBtn.classList.add('todo-star--active');
      starBtn.setAttribute('aria-label', '取消重要');
    } else {
      starBtn.classList.remove('todo-star--active');
      starBtn.setAttribute('aria-label', '标记重要');
    }

    // 更新完成时间
    const meta = li.querySelector('.todo-meta');
    let completedSpan = meta.querySelector('.todo-time--completed');
    if (todo.completed && todo.completedAt) {
      if (!completedSpan) {
        completedSpan = document.createElement('span');
        completedSpan.className = 'todo-time todo-time--completed';
        meta.appendChild(completedSpan);
      }
      completedSpan.textContent = `完成于 ${formatTime(todo.completedAt)}`;
    } else if (completedSpan) {
      completedSpan.remove();
    }
  }

  // 创建单个任务 DOM 元素
  function createTodoElement(todo) {
    const li = document.createElement('li');
    li.className = `todo-item${todo.priority === 'important' ? ' todo-item--important' : ''}`;
    li.dataset.id = todo.id;

    // 复选框
    const checkbox = document.createElement('span');
    checkbox.className = `todo-checkbox${todo.completed ? ' checked' : ''}`;
    checkbox.setAttribute('role', 'checkbox');
    checkbox.setAttribute('aria-checked', todo.completed ? 'true' : 'false');
    checkbox.setAttribute('tabindex', '0');
    checkbox.innerHTML = CHECK_SVG;
    checkbox.addEventListener('click', () => Store.toggleTodo(todo.id));
    checkbox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        Store.toggleTodo(todo.id);
      }
    });

    // 内容区
    const content = document.createElement('div');
    content.className = 'todo-content';

    // 文本行
    const textRow = document.createElement('div');
    textRow.className = 'todo-text-row';

    const text = document.createElement('span');
    text.className = `todo-text${todo.completed ? ' completed' : ''}`;
    text.textContent = todo.text;
    textRow.appendChild(text);

    if (todo.priority === 'important') {
      const badge = document.createElement('span');
      badge.className = 'todo-priority-badge';
      badge.textContent = '重要';
      textRow.appendChild(badge);
    }

    content.appendChild(textRow);

    // 时间戳
    const meta = document.createElement('div');
    meta.className = 'todo-meta';

    const createdSpan = document.createElement('span');
    createdSpan.className = 'todo-time';
    createdSpan.textContent = `添加于 ${formatTime(todo.createdAt)}`;
    meta.appendChild(createdSpan);

    if (todo.completed && todo.completedAt) {
      const completedSpan = document.createElement('span');
      completedSpan.className = 'todo-time todo-time--completed';
      completedSpan.textContent = `完成于 ${formatTime(todo.completedAt)}`;
      meta.appendChild(completedSpan);
    }

    content.appendChild(meta);

    // 优先级切换按钮（星标）
    const starBtn = document.createElement('button');
    starBtn.className = `todo-star${todo.priority === 'important' ? ' todo-star--active' : ''}`;
    starBtn.setAttribute('aria-label', todo.priority === 'important' ? '取消重要' : '标记重要');
    starBtn.innerHTML = STAR_SVG;
    starBtn.addEventListener('click', () => Store.togglePriority(todo.id));

    // 删除按钮
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'todo-delete';
    deleteBtn.setAttribute('aria-label', '删除任务');
    deleteBtn.innerHTML = DELETE_SVG;
    deleteBtn.addEventListener('click', () => {
      li.classList.add('removing');
      li.addEventListener('animationend', () => {
        const removed = Store.deleteTodo(todo.id);
        if (removed) {
          showToast('已删除任务', () => Store.undoLastAction());
        }
      });
    });

    // 双击编辑
    text.addEventListener('dblclick', () => {
      if (todo.completed) return; // 已完成项不可编辑
      startEditing(li, todo, textRow, text);
    });

    li.appendChild(checkbox);
    li.appendChild(content);
    li.appendChild(starBtn);
    li.appendChild(deleteBtn);

    return li;
  }

  // ===== 编辑模式 =====

  function startEditing(li, todo, textRow, textSpan) {
    const editInput = document.createElement('input');
    editInput.type = 'text';
    editInput.className = 'todo-edit-input';
    editInput.value = todo.text;

    // 隐藏原文本行，插入编辑输入
    textSpan.style.display = 'none';
    const badge = textRow.querySelector('.todo-priority-badge');
    if (badge) badge.style.display = 'none';

    textRow.insertBefore(editInput, textSpan);
    editInput.focus();
    editInput.select();

    function finishEdit(save) {
      if (save) {
        const newText = editInput.value;
        if (newText.trim() && newText.trim() !== todo.text) {
          Store.updateTodo(todo.id, newText);
        }
      }
      // 恢复显示（render 会重建，这里做兜底）
      editInput.remove();
      textSpan.style.display = '';
      if (badge) badge.style.display = '';
    }

    editInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finishEdit(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finishEdit(false);
      }
    });

    editInput.addEventListener('blur', () => finishEdit(true));
  }

  // ===== 渲染 =====

  let renderRAF = null;

  function render() {
    // 用 requestAnimationFrame 合并渲染
    if (renderRAF) cancelAnimationFrame(renderRAF);
    renderRAF = requestAnimationFrame(_doRender);
  }

  function _doRender() {
    renderRAF = null;

    const todos = Store.getFilteredTodos();
    const state = Store.getState();
    const currentIds = new Set(todos.map(t => t.id));

    // 1. 移除不再存在的 DOM 节点
    for (const [id, li] of renderedMap) {
      if (!currentIds.has(id)) {
        if (li.parentNode) li.parentNode.removeChild(li);
        renderedMap.delete(id);
      }
    }

    // 2. 增量更新或创建节点
    todos.forEach((todo, index) => {
      let li = renderedMap.get(todo.id);

      if (li) {
        // 就地更新
        updateTodoElement(li, todo);
      } else {
        // 新建
        li = createTodoElement(todo);
        renderedMap.set(todo.id, li);
      }

      // 确保顺序正确：将 li 移到正确位置
      const currentChild = listEl.children[index];
      if (currentChild !== li) {
        listEl.insertBefore(li, currentChild || null);
      }
    });

    // 空状态
    const isListEmpty = Store.getTotalCount() === 0;
    const isFilterEmpty = todos.length === 0;

    if (isListEmpty) {
      emptyTextEl.textContent = '还没有任务，添加一个吧';
      emptyStateEl.classList.add('visible');
    } else if (isFilterEmpty) {
      const filterText = state.filter === 'active' ? '没有进行中的任务' : '没有已完成的任务';
      emptyTextEl.textContent = filterText;
      emptyStateEl.classList.add('visible');
    } else {
      emptyStateEl.classList.remove('visible');
    }

    // 任务计数
    const activeCount = Store.getActiveCount();
    taskCountEl.textContent = `${activeCount} 项待完成`;

    // 筛选按钮状态
    filterBtns.forEach(btn => {
      if (btn.dataset.filter === state.filter) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // ===== 事件绑定 =====

  function handleAddTodo() {
    const text = inputEl.value.trim();
    if (!text) return;

    Store.addTodo(text, addPriority);
    inputEl.value = '';
    // 重置优先级
    addPriority = 'normal';
    priorityBtnEl.classList.remove('priority-toggle--active');
    inputEl.focus();
  }

  // 添加按钮点击
  addBtnEl.addEventListener('click', handleAddTodo);

  // 优先级切换按钮
  priorityBtnEl.addEventListener('click', () => {
    if (addPriority === 'normal') {
      addPriority = 'important';
      priorityBtnEl.classList.add('priority-toggle--active');
    } else {
      addPriority = 'normal';
      priorityBtnEl.classList.remove('priority-toggle--active');
    }
  });

  // Enter 键添加
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAddTodo();
  });

  // 筛选按钮点击
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => Store.setFilter(btn.dataset.filter));
  });

  // 清空全部任务 — 弹出确认框
  clearAllBtnEl.addEventListener('click', () => {
    if (Store.getTotalCount() === 0) return;
    showConfirmDialog();
  });

  // 监听状态变更
  document.addEventListener('stateChanged', render);

  // ===== 初始化 =====
  Store.init();
})();
