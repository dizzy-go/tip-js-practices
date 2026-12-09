import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.database, 'connected');
    assert.ok(body.data.uptimeSeconds >= 0);
    assert.ok(body.data.memoryBytes.rss > 0);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('POST отклоняет неверный media type, пустой и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    for (const [type, body, code] of [
      ['text/plain', '{}', 415],
      ['application/json', '', 400],
      ['application/json', '{', 400],
    ]) {
      const result = await request(origin, '/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': type },
        body,
      });
      assert.equal(result.response.status, code);
      assert.ok(result.body.error.code);
    }
  });
});
test('валидация отклоняет неизвестное поле и несуществующую категорию без изменения данных', async () => {
  const store = createFakeStore();
  await withApi({ store }, async (origin) => {
    const before = await request(origin, '/api/tasks');
    const invalid = await request(
      origin,
      '/api/tasks',
      json({ title: 'Есть', categoryId: 99, priority: 'high', extra: true }),
    );
    assert.equal(invalid.response.status, 400);
    assert.ok(invalid.body.error.details.extra);
    assert.ok(invalid.body.error.details.categoryId);
    assert.deepEqual((await request(origin, '/api/tasks')).body, before.body);
  });
});
test('405 содержит Allow, а OPTIONS возвращает CORS-заголовки', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const method = await request(origin, '/api/tasks', { method: 'PUT' });
    assert.equal(method.response.status, 405);
    assert.match(method.response.headers.get('allow'), /POST/);
    const options = await request(origin, '/api/tasks', { method: 'OPTIONS' });
    assert.equal(options.response.status, 204);
    assert.match(options.response.headers.get('access-control-allow-methods'), /PATCH/);
  });
});
test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  for (const [sqlstate, status, code] of [
    ['23503', 400, 'VALIDATION_ERROR'],
    ['08006', 503, 'DATABASE_UNAVAILABLE'],
  ]) {
    const store = createFakeStore();
    store.createTask = async () => {
      throw Object.assign(new Error('PRIVATE_DETAIL'), { code: sqlstate });
    };
    await withApi({ store }, async (origin) => {
      const result = await request(
        origin,
        '/api/tasks',
        json({ title: 'Есть', priority: 'low', categoryId: 1 }),
      );
      assert.equal(result.response.status, status);
      assert.equal(result.body.error.code, code);
      assert.ok(!JSON.stringify(result.body).includes('PRIVATE_DETAIL'));
    });
  }
});
test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  const store = createFakeStore();
  store.updateTask = async () => null;
  await withApi({ store }, async (origin) => {
    const result = await request(origin, '/api/tasks/4', json({ completed: false }, 'PATCH'));
    assert.equal(result.response.status, 404);
    assert.equal(result.body.error.details.id, 4);
  });
});
