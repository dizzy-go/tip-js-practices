import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

test('shutdown закрывает HTTP, затем пул и пишет результат', async () => {
  const step = [];
  const shutdown = createShutdown({
    server: {
      close(cb) {
        step.push('http');
        cb();
      },
    },
    pool: {
      async end() {
        step.push('pool');
      },
    },
    logger: {
      info(event) {
        step.push(event);
      },
    },
  });
  const first = shutdown('SIGTERM');
  assert.equal(shutdown('SIGINT'), first);
  await first;
  assert.deepEqual(step, ['http', 'pool', 'shutdown_complete']);
});
test('shutdown прерывает ожидание по таймауту', async () => {
  const errors = [];
  const shutdown = createShutdown({
    server: { close() {} },
    pool: { async end() {} },
    timeoutMs: 10,
    logger: {
      error(event) {
        errors.push(event);
      },
    },
  });
  await assert.rejects(shutdown('SIGTERM'), /таймаут/);
  assert.deepEqual(errors, ['shutdown_failed']);
});
test('ошибка HTTP-закрытия не мешает закрыть пул', async () => {
  let closed = false;
  const shutdown = createShutdown({
    server: {
      close(cb) {
        cb(new Error('failed'));
      },
    },
    pool: {
      async end() {
        closed = true;
      },
    },
    logger: { error() {} },
  });
  await assert.rejects(shutdown('SIGINT'), /failed/);
  assert.ok(closed);
});
