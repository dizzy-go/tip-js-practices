import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { request, startServer } from '../support/http.js';

const version = '1.0.0';
async function query(store, path) {
  const api = await startServer(createApp({ store, releaseVersion: version }));
  try {
    return await request(api.origin, path);
  } finally {
    await api.close();
  }
}
test('liveness не обращается к PostgreSQL', async () => {
  const store = new Proxy(
    {},
    {
      get() {
        throw new Error('Вызов хранилища недопустим');
      },
    },
  );
  const { response, body } = await query(store, '/health/live');
  assert.equal(response.status, 200);
  assert.deepEqual(body, { status: 'ok' });
});
test('readiness выдаёт версию только после проверки базы', async () => {
  for (const ok of [true, false]) {
    const { response, body } = await query({ ping: async () => ok }, '/health/ready');
    assert.equal(response.status, ok ? 200 : 503);
    assert.deepEqual(body, { status: ok ? 'ready' : 'not_ready', version });
  }
});
test('readiness не раскрывает детали PostgreSQL', async () => {
  const { response, body } = await query(
    {
      async ping() {
        throw new Error('PRIVATE_DETAIL');
      },
    },
    '/health/ready',
  );
  assert.equal(response.status, 503);
  assert.deepEqual(body, { status: 'not_ready', version });
});
