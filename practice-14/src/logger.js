import { randomUUID } from 'node:crypto';

const levels = ['debug', 'info', 'warn', 'error'];
const privateKeys = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date(),
  format = 'json',
} = {}) {
  const minimum = levels.indexOf(level);
  function log(severity, event, fields = {}) {
    if (levels.indexOf(severity) < minimum) {
      return;
    }
    const record = { ...fields, timestamp: clock().toISOString(), level: severity, event };
    const encode = (value) =>
      JSON.stringify(value, (key, entry) =>
        privateKeys.has(key.toLowerCase()) ? '[REDACTED]' : entry,
      );
    if (format === 'pretty') {
      output.write(`[${record.timestamp}] ${severity.toUpperCase()} ${event} ${encode(fields)}\n`);
    } else {
      output.write(`${encode(record)}\n`);
    }
  }
  return Object.fromEntries(
    levels.map((severity) => [severity, (event, fields) => log(severity, event, fields)]),
  );
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const start = clock();
    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      logger.info('http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl.split('?', 1)[0],
        status: res.statusCode,
        durationMs: Math.round((clock() - start) * 100) / 100,
      });
    });
    next();
  };
}
