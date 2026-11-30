export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

function parseBaseUrl(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.search || url.hash) {
    throw new TypeError("Укажите абсолютный HTTP(S) адрес API без query и hash.");
  }
  return url.href.replace(/\/+$/, "");
}

export function buildUrl(baseUrl, path, query = {}) {
  const url = new URL(path.replace(/^\/+/, ""), parseBaseUrl(baseUrl) + "/");
  for (const [key, value] of Object.entries(query)) {
    if (value !== "" && value != null) url.searchParams.set(key, String(value));
  }
  return url.href;
}

function isJson(response) {
  return /^application\/(?:[\w.+-]+\+)?json\s*(?:;|$)/i.test(
    response.headers.get("content-type") ?? "",
  );
}

function checkTimeout(value) {
  if (!Number.isInteger(value) || value <= 0 || value > 2147483647) {
    throw new TypeError("Тайм-аут должен быть положительным целым числом.");
  }
}

export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  const base = parseBaseUrl(baseUrl);
  if (typeof fetchFn !== "function") throw new TypeError("Требуется функция fetch.");
  checkTimeout(timeoutMs);

  async function requestJson(path, { method = "GET", query, body, signal, timeoutMs: limit = timeoutMs } = {}) {
    method = typeof method === "string" ? method.toUpperCase() : method;
    if (!["GET", "POST", "PATCH", "DELETE"].includes(method) ||
        (method === "GET" && body !== undefined)) {
      throw new TypeError("Неподдерживаемый метод или тело запроса.");
    }
    const headers = { Accept: "application/json" };
    const encodedBody = body === undefined ? undefined : JSON.stringify(body);
    if (encodedBody !== undefined) headers["Content-Type"] = "application/json";
    checkTimeout(limit);
    const url = buildUrl(base, path, query);
    const controller = new AbortController();
    const abort = () => controller.abort(signal.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => {
      controller.abort(new ApiError("Время ожидания ответа истекло.", { kind: "timeout", url }));
    }, limit);

    try {
      controller.signal.throwIfAborted();
      const response = await fetchFn(url, {
        method, headers, body: encodedBody, signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      if (!(response instanceof Response)) {
        throw new ApiError("Получен некорректный ответ.", { kind: "invalid-response", url });
      }
      if (!response.ok) {
        const payload = isJson(response) ? await response.json().catch(() => null) : null;
        controller.signal.throwIfAborted();
        throw new ApiError(payload?.error?.message || `HTTP ${response.status}`, {
          kind: "http", status: response.status, code: payload?.error?.code ?? null,
          details: payload?.error?.details ?? null, url,
        });
      }
      if (response.status === 204) return null;
      if (!isJson(response)) {
        throw new ApiError("Ожидался JSON.", { kind: "invalid-response", url });
      }
      try {
        const payload = await response.json();
        controller.signal.throwIfAborted();
        return payload;
      } catch (cause) {
        throw new ApiError("Не удалось прочитать JSON.", {
          kind: "invalid-response", url, cause,
        });
      }
    } catch (cause) {
      if (controller.signal.aborted) {
        if (controller.signal.reason instanceof ApiError && controller.signal.reason.kind === "timeout") {
          throw controller.signal.reason;
        }
        throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
      }
      if (cause instanceof ApiError) throw cause;
      throw new ApiError("Не удалось соединиться с API.", { kind: "network", url, cause });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }

  return { requestJson };
}
