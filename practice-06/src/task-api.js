import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeFilters(filters) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("Фильтры должны быть объектом.");
  }
  for (const key of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(key)) throw new TypeError(`Неизвестный фильтр: ${key}`);
  }
  const { completed, priority, categoryId, q } = filters;
  const query = {};
  if (completed !== undefined) {
    if (typeof completed !== "boolean") throw new TypeError("Некорректный статус.");
    query.completed = completed;
  }
  if (priority !== undefined) {
    if (!ALLOWED_PRIORITIES.has(priority)) throw new TypeError("Некорректный приоритет.");
    query.priority = priority;
  }
  if (categoryId !== undefined) {
    if (!isPositiveSafeInteger(categoryId)) throw new TypeError("Некорректная категория.");
    query.categoryId = categoryId;
  }
  if (q !== undefined) {
    if (typeof q !== "string" || q.trim().length > 100) throw new TypeError("Некорректный поиск.");
    if (q.trim()) query.q = q.trim();
  }
  return query;
}

function collection(payload, isItem) {
  const { data, meta } = payload ?? {};
  if (!Array.isArray(data) || !data.every(isItem) ||
      new Set(data.map(item => item.id)).size !== data.length || meta?.total !== data.length) {
    throw invalidResponse("Сервер вернул некорректный список.");
  }
  return data;
}

function fromTask(payload) {
  if (!isTask(payload?.data)) throw invalidResponse("Сервер вернул некорректную задачу.");
  return payload.data;
}

function taskPath(id) {
  if (!isPositiveSafeInteger(id)) throw new TypeError("Некорректный id задачи.");
  return `/tasks/${id}`;
}

export function createTaskApi(client) {
  if (typeof client?.requestJson !== "function") throw new TypeError("Требуется API-клиент.");

  async function getTasks(filters = {}, { signal } = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query, signal });
    const tasks = collection(payload, isTask);
    if (!payload.meta.filters || typeof payload.meta.filters !== "object" ||
        Array.isArray(payload.meta.filters)) {
      throw invalidResponse("В ответе отсутствуют фильтры.");
    }
    return { tasks, meta: payload.meta };
  }

  async function getTaskById(id, { signal } = {}) {
    return fromTask(await client.requestJson(taskPath(id), { signal }));
  }

  async function getCategories({ signal } = {}) {
    return collection(await client.requestJson("/categories", { signal }), isCategory);
  }

  async function loadInitialData(filters, options) {
    const [{ tasks, meta }, categories] = await Promise.all([
      getTasks(filters, options), getCategories(options),
    ]);
    return { tasks, meta, categories };
  }

  async function createTask(draft, { signal } = {}) {
    return fromTask(await client.requestJson("/tasks", { method: "POST", body: draft, signal }));
  }

  async function updateTask(id, changes, { signal } = {}) {
    return fromTask(await client.requestJson(taskPath(id), { method: "PATCH", body: changes, signal }));
  }

  async function setTaskCompleted(id, completed, options) {
    if (typeof completed !== "boolean") throw new TypeError("Некорректный статус.");
    return updateTask(id, { completed }, options);
  }

  async function deleteTask(id, { signal } = {}) {
    const result = await client.requestJson(taskPath(id), { method: "DELETE", signal });
    if (result !== null) throw invalidResponse("Ожидался ответ без тела.");
    return result;
  }

  async function resetDemoData({ signal } = {}) {
    const { data } = await client.requestJson("/debug/reset", { method: "POST", signal }) ?? {};
    if (data?.reset !== true || !Number.isSafeInteger(data.total) || data.total < 0) {
      throw invalidResponse("Сервер не подтвердил сброс.");
    }
    return data;
  }

  return {
    getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
    setTaskCompleted, deleteTask, resetDemoData,
  };
}
