import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

function output(options) {
  const lines = [];
  const logger = createLogger({
    ...options,
    output: { write: (line) => lines.push(line) },
    clock: () => new Date(0),
  });
  return { logger, lines };
}
test('logger пишет одну JSON-запись с обязательными полями', () => {
  const { logger, lines } = output();
  logger.info('started', { port: 5505 });
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp: new Date(0).toISOString(),
    level: 'info',
    event: 'started',
    port: 5505,
  });
  assert.ok(lines[0].endsWith('\n'));
});
test('logger отбрасывает события ниже настроенного уровня', () => {
  const { logger, lines } = output({ level: 'warn' });
  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).event),
    ['c', 'd'],
  );
});
test('logger скрывает чувствительные ключи во вложенных объектах', () => {
  const { logger, lines } = output();
  logger.info('hidden', {
    password: 'secret',
    nested: { Authorization: 'secret', cookie: 'secret', connectionString: 'secret' },
  });
  assert.doesNotMatch(lines[0], /secret/);
  assert.equal(JSON.parse(lines[0]).nested.Authorization, '[REDACTED]');
});
test('requestLogger возвращает id и пишет завершённый запрос без query', () => {
  const { logger, lines } = output();
  const res = new EventEmitter();
  res.set = (key, value) => {
    res[key] = value;
  };
  res.statusCode = 204;
  const times = [10, 12.5];
  let next = false;
  requestLogger({ logger, createRequestId: () => 'lab-id', clock: () => times.shift() })(
    { method: 'GET', originalUrl: '/api/tasks?q=private' },
    res,
    () => {
      next = true;
    },
  );
  assert.equal(res['X-Request-Id'], 'lab-id');
  assert.ok(next);
  res.emit('finish');
  const log = JSON.parse(lines[0]);
  assert.equal(log.requestId, 'lab-id');
  assert.equal(log.path, '/api/tasks');
  assert.equal(log.status, 204);
  assert.equal(log.durationMs, 2.5);
});
test('вариант 14: development использует текст с маскированием, production использует JSON', () => {
  const pretty = output({ format: 'pretty' });
  pretty.logger.info('started', { password: 'secret' });
  assert.match(pretty.lines[0], /^\[1970-01-01.*\] INFO started/);
  assert.doesNotMatch(pretty.lines[0], /secret/);
  const production = output({ format: 'json' });
  production.logger.info('started');
  assert.equal(JSON.parse(production.lines[0]).event, 'started');
});
