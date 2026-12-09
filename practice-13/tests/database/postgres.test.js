import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';
import { request, startServer } from '../support/http.js';

const connectionString = process.env.DATABASE_URL?.trim();

function dbPool() {
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');
  return createPool(connectionString);
}

test('HTTP CRUD сохраняет изменения в таблице PostgreSQL', async () => {
  const pool = dbPool();
  const store = createPostgresStore(pool);
  const api = await startServer(createApp({ store }));
  try {
    await store.reset();
    const created = await request(api.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Проверка API и базы', priority: 'high', categoryId: 2 }),
    });
    assert.equal(created.response.status, 201);
    const { id } = created.body.data;
    const updated = await request(api.origin, `/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(updated.response.status, 200);
    const { rows } = await pool.query('SELECT title, completed FROM public.tasks WHERE id = $1', [
      id,
    ]);
    assert.deepEqual(rows, [{ title: 'Проверка API и базы', completed: true }]);
    const removed = await request(api.origin, `/api/tasks/${id}`, { method: 'DELETE' });
    assert.equal(removed.response.status, 204);
    assert.equal(await store.getTask(id), null);
  } finally {
    await api.close();
    try {
      await store.reset();
    } finally {
      await pool.end();
    }
  }
});

test('ошибка второй операции откатывает первую операцию в PostgreSQL', async () => {
  const pool = dbPool();
  const client = await pool.connect();
  try {
    const sql = 'SELECT completed FROM public.tasks WHERE id = 4';
    const before = (await client.query(sql)).rows;
    assert.equal(before.length, 1);
    await client.query('BEGIN');
    try {
      await client.query('UPDATE public.tasks SET completed = NOT completed WHERE id = 4');
      const during = (await client.query(sql)).rows[0].completed;
      assert.equal(during, !before[0].completed);
      await assert.rejects(
        client.query("UPDATE public.tasks SET priority = 'invalid' WHERE id = 4"),
        { code: '23514' },
      );
    } finally {
      await client.query('ROLLBACK');
    }
    assert.deepEqual((await client.query(sql)).rows, before);
  } finally {
    client.release();
    await pool.end();
  }
});
