const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

export function validateTaskDraft(draft, categories) {
  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  const priority = draft?.priority;
  const rawCategory = draft?.categoryId;
  const categoryId = typeof rawCategory === "number" ||
    (typeof rawCategory === "string" && /^[1-9]\d*$/.test(rawCategory)) ? Number(rawCategory) : NaN;
  const errors = {};
  if (!title || title.length > 100) errors.title = "Введите название от 1 до 100 символов.";
  if (!ALLOWED_PRIORITIES.has(priority)) errors.priority = "Выберите приоритет.";
  if (!categories.some(category => category.id === categoryId)) {
    errors.categoryId = "Выберите категорию из списка.";
  }
  return { valid: Object.keys(errors).length === 0, value: { title, priority, categoryId }, errors };
}

export function selectTasks(tasks, filters) {
  const { completed, priority, categoryId } = filters;
  const query = filters.q?.trim().toLocaleLowerCase('ru-RU');
  return tasks.filter(task =>
    (!completed || task.completed === (completed === 'true')) &&
    (!priority || task.priority === priority) &&
    (!categoryId || task.categoryId === Number(categoryId)) &&
    (!query || task.title.toLocaleLowerCase('ru-RU').includes(query))
  );
}

export function getTaskStats(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed };
}

export function addTask(tasks, { title, priority, categoryId }, id) {
  if (!Number.isSafeInteger(id) || id <= 0 || tasks.some(task => task.id === id)) {
    throw new RangeError('Требуется свободный положительный целый id.');
  }
  return [...tasks, { id, title, priority, categoryId, completed: false }];
}

export function updateTask(tasks, id, { title, priority, categoryId }) {
  return tasks.map(task => task.id === id ? { ...task, title, priority, categoryId } : task);
}

export function toggleTask(tasks, id) {
  return tasks.map(task => task.id === id ? { ...task, completed: !task.completed } : task);
}

export function removeTask(tasks, id) {
  return tasks.filter(task => task.id !== id);
}
