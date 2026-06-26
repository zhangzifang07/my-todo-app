/* ===== Store Module — 数据层 ===== */

const Store = (function () {
  const STORAGE_KEY = 'todoApp_v1';
  const SAVE_DELAY = 300;

  let state = {
    version: 1,
    todos: [],
    filter: 'all'
  };

  let saveTimer = null;

  // 撤销栈：保存最近一次可撤销操作的数据
  let undoStack = [];

  // 检测 localStorage 是否可用
  function isLocalStorageAvailable() {
    try {
      const key = '__todo_test__';
      localStorage.setItem(key, '1');
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  const storageAvailable = isLocalStorageAvailable();

  // 从 localStorage 加载状态
  function loadState() {
    if (!storageAvailable) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.todos)) {
          state = parsed;
        }
      }
    } catch (e) {
      // 解析失败，使用默认状态
    }
  }

  // 防抖保存到 localStorage
  function saveState() {
    if (!storageAvailable) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        // QuotaExceededError 等异常，静默处理
      }
    }, SAVE_DELAY);
  }

  // 通知状态变更
  function notifyChange() {
    saveState();
    document.dispatchEvent(new CustomEvent('stateChanged'));
  }

  // 生成唯一 ID
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // XSS 防护：转义 HTML 实体
  function sanitize(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ===== 公开方法 =====

  function init() {
    loadState();
    notifyChange();
  }

  function getState() {
    return state;
  }

  function addTodo(text, priority) {
    const trimmed = text.trim();
    if (!trimmed) return null;

    const todo = {
      id: generateId(),
      text: sanitize(trimmed),
      completed: false,
      priority: priority === 'important' ? 'important' : 'normal',
      createdAt: Date.now()
    };

    state.todos.unshift(todo);
    notifyChange();
    return todo;
  }

  function toggleTodo(id) {
    const todo = state.todos.find(t => t.id === id);
    if (todo) {
      todo.completed = !todo.completed;
      if (todo.completed) {
        todo.completedAt = Date.now();
      } else {
        todo.completedAt = null;
      }
      notifyChange();
    }
  }

  function deleteTodo(id) {
    const index = state.todos.findIndex(t => t.id === id);
    if (index !== -1) {
      const removed = state.todos.splice(index, 1)[0];
      // 保存到撤销栈
      undoStack = [{ type: 'delete', items: [removed], index }];
      notifyChange();
      return removed;
    }
    return null;
  }

  function togglePriority(id) {
    const todo = state.todos.find(t => t.id === id);
    if (todo) {
      todo.priority = todo.priority === 'important' ? 'normal' : 'important';
      notifyChange();
    }
  }

  function updateTodo(id, newText) {
    const trimmed = newText.trim();
    if (!trimmed) return false;
    const todo = state.todos.find(t => t.id === id);
    if (todo) {
      todo.text = sanitize(trimmed);
      notifyChange();
      return true;
    }
    return false;
  }

  function setFilter(filter) {
    if (['all', 'active', 'completed'].includes(filter)) {
      state.filter = filter;
      notifyChange();
    }
  }

  function getFilteredTodos() {
    switch (state.filter) {
      case 'active':
        return state.todos.filter(t => !t.completed);
      case 'completed':
        return state.todos.filter(t => t.completed);
      default:
        return state.todos;
    }
  }

  function getActiveCount() {
    return state.todos.filter(t => !t.completed).length;
  }

  function getTotalCount() {
    return state.todos.length;
  }

  function deleteAllTodos() {
    if (state.todos.length === 0) return null;
    const removed = [...state.todos];
    // 保存到撤销栈
    undoStack = [{ type: 'clearAll', items: removed }];
    state.todos = [];
    notifyChange();
    return removed;
  }

  // 撤销上一次操作
  function undoLastAction() {
    if (undoStack.length === 0) return false;
    const action = undoStack.pop();

    if (action.type === 'delete') {
      // 将删除的项插回原位
      state.todos.splice(action.index, 0, ...action.items);
    } else if (action.type === 'clearAll') {
      // 恢复所有项
      state.todos = action.items;
    }

    notifyChange();
    return true;
  }

  function canUndo() {
    return undoStack.length > 0;
  }

  // ===== 导出 =====
  return {
    init,
    getState,
    addTodo,
    toggleTodo,
    deleteTodo,
    togglePriority,
    updateTodo,
    deleteAllTodos,
    undoLastAction,
    canUndo,
    setFilter,
    getFilteredTodos,
    getActiveCount,
    getTotalCount
  };
})();
