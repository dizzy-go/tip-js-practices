import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  if (typeof api?.loadInitialData !== "function" || typeof api?.getTasks !== "function" ||
      typeof view?.setListState !== "function" || typeof validateDraft !== "function") {
    throw new TypeError("Требуются API, представление и проверка формы.");
  }

  let tasks = [];
  let categories = null;
  let filters = {};
  let editingId = null;
  let load = null;
  let mutation = null;
  let destroyed = false;

  async function refresh() {
    if (destroyed) return;
    load?.abort();
    const current = new AbortController();
    load = current;
    view.setListState("loading");
    try {
      const result = await (categories === null
        ? api.loadInitialData(filters, { signal: current.signal })
        : api.getTasks(filters, { signal: current.signal }));
      if (current.signal.aborted) return;
      if (categories === null) {
        categories = result.categories;
        view.setCategories(categories);
      }
      tasks = result.tasks;
      view.setTasks(tasks, categories);
      view.setTotal(result.meta.total);
      view.setListState(tasks.length ? "ready" : "empty");
      if (mutation) view.setMutationPending(true);
    } catch (error) {
      if (!current.signal.aborted && error?.kind !== "aborted") {
        view.setListState("error", messageForError(error));
      }
    } finally {
      if (load === current) load = null;
    }
  }

  function applyFilters(next = {}) {
    filters = { ...next };
    return refresh();
  }

  function clearForm() {
    editingId = null;
    view.showFormErrors({});
    view.setFormTask(null);
  }

  async function mutate(action, message, afterSave) {
    if (destroyed || mutation || categories === null) return false;
    const current = new AbortController();
    mutation = current;
    view.notify();
    view.setMutationPending(true);
    try {
      await action({ signal: current.signal });
      if (current.signal.aborted) return false;
      afterSave?.();
      view.notify(message, "success");
      await refresh();
      return true;
    } catch (error) {
      if (!current.signal.aborted && error?.kind !== "aborted") {
        view.notify(messageForError(error), "error");
      }
      return false;
    } finally {
      mutation = null;
      if (!destroyed) view.setMutationPending(false);
    }
  }

  function submit(draft) {
    if (destroyed || mutation || categories === null) return false;
    const result = validateDraft(draft, categories);
    view.showFormErrors(result.errors);
    if (!result.valid) return false;
    const id = editingId;
    return mutate(
      options => id === null ? api.createTask(result.value, options) : api.updateTask(id, result.value, options),
      id === null ? "Задача добавлена." : "Изменения сохранены.",
      clearForm,
    );
  }

  function beginEdit(id) {
    if (destroyed || mutation) return;
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    editingId = id;
    view.showFormErrors({});
    view.setFormTask(task);
  }

  function toggleTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return false;
    return mutate(
      options => api.setTaskCompleted(id, !task.completed, options),
      "Статус задачи обновлён.",
    );
  }

  function deleteTask(id) {
    if (!tasks.some(task => task.id === id)) return false;
    return mutate(options => api.deleteTask(id, options), "Задача удалена.", () => {
      if (editingId === id) clearForm();
    });
  }

  function resetData() {
    return mutate(options => api.resetDemoData(options), "Исходный набор восстановлен.", clearForm);
  }

  return {
    start: applyFilters, applyFilters, refresh, submit, beginEdit, toggleTask, deleteTask, resetData,
    cancelEdit() {
      if (!destroyed && !mutation) clearForm();
    },
    destroy() {
      destroyed = true;
      load?.abort();
      mutation?.abort();
    },
  };
}
