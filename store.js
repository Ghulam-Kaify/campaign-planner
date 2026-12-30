// Postgres when DATABASE_URL is set, otherwise a local JSON file.
const fs = require('fs');
const { empty } = require('./core');
const url = process.env.DATABASE_URL;
const pool = url && new (require('pg').Pool)({ connectionString: url });
const FILE = 'data.json';
const readFile = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : empty());

async function read() {
  if (!pool) return readFile();
  await pool.query('create table if not exists store (id int primary key, data jsonb not null)');
  await pool.query('insert into store values (1, $1) on conflict do nothing', [empty()]);
  return (await pool.query('select data from store where id = 1')).rows[0].data;
}

async function update(change) {
  if (!pool) {
    const next = await change(readFile());
    fs.writeFileSync(FILE, JSON.stringify(next));
    return next;
  }
  await read();
  const db = await pool.connect();
  try {
    await db.query('begin');
    const { rows } = await db.query('select data from store where id = 1 for update');
    const next = await change(rows[0].data);
    await db.query('update store set data = $1 where id = 1', [JSON.stringify(next)]);
    await db.query('commit');
    return next;
  } catch (e) {
    await db.query('rollback');
    throw e;
  } finally {
    db.release();
  }
}
module.exports = { read, update };
