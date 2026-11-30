const PRIORITY_LABELS = { low: "Низкий", medium: "Средний", high: "Высокий" };

export function createTaskElement(task, category) {
  const item = document.createElement("li");
  item.className = "task-card";
  item.classList.toggle("is-completed", task.completed);
  item.dataset.taskId = String(task.id);
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;
  const details = document.createElement("p");
  const status = task.completed ? "Выполнена" : "В работе";
  details.className = "task-meta";
  details.append(`№ ${task.id} · ${status} · ${PRIORITY_LABELS[task.priority]}`);
  const categoryName = document.createElement("span");
  categoryName.className = "task-category";
  categoryName.textContent = category?.name ?? "Без категории";
  details.append(categoryName);
  const actions = document.createElement("div");
  actions.className = "task-actions";
  for (const [action, label] of [
    ["toggle", task.completed ? "Вернуть в работу" : "Выполнить"],
    ["edit", "Изменить"],
    ["delete", "Удалить"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    const text = document.createElement("span");
    text.className = "action-label";
    text.textContent = label;
    button.append(text);
    actions.append(button);
  }
  item.append(title, details, actions);
  return item;
}

export function renderTaskList(list, tasks, categories) {
  const names = new Map(categories.map(category => [category.id, category]));
  list.replaceChildren(...tasks.map(task => createTaskElement(task, names.get(task.categoryId))));
}
