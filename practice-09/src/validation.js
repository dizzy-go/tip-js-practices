import { ApiError } from './errors.js';

const priorities = new Set(['low', 'medium', 'high']);

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

export function parseFilters(searchParams) {
  const filters = { completed: null, priority: null, categoryId: null, q: '' };
  const seen = new Set();
  for (const [name, raw] of searchParams) {
    if (!Object.hasOwn(filters, name) || seen.has(name)) {
      throw new ApiError(400, 'INVALID_QUERY', `Неизвестный или повторяющийся параметр: ${name}.`);
    }
    seen.add(name);
    let value;
    switch (name) {
      case 'completed':
        if (raw === 'true' || raw === 'false') value = raw === 'true';
        break;
      case 'priority':
        if (priorities.has(raw)) value = raw;
        break;
      case 'categoryId':
        value = parsePositiveId(raw);
        break;
      case 'q':
        if (raw.trim().length <= 100) value = raw.trim();
        break;
    }
    if (value == null) throw new ApiError(400, 'INVALID_QUERY', `Некорректный параметр: ${name}.`);
    filters[name] = value;
  }
  return filters;
}
