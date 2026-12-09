import { createPool } from '../src/db.js';
import { buildListTasksQuery } from '../src/query-builders.js';

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) throw new Error('Требуется DATABASE_URL для учебной базы.');
const query = buildListTasksQuery({ completed: false });
const pool = createPool(connectionString);
try {
  console.log(query.text.trim());
  console.log('Параметры:', query.values);
  const { rows } = await pool.query(query);
  console.table(rows);
} finally {
  await pool.end();
}
