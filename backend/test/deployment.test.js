const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const createHealthRouter = require('../src/routes/healthRoutes');
const { migratsiyalarniYurit } = require('../src/config/migrate');

test('base schema creates obunalar before transactions references it', () => {
  const schema = fs.readFileSync(path.join(__dirname, '../src/config/schema.sql'), 'utf8');
  const obunalarIndex = schema.indexOf('CREATE TABLE IF NOT EXISTS obunalar');
  const transactionsIndex = schema.indexOf('CREATE TABLE IF NOT EXISTS transactions');

  assert.ok(obunalarIndex >= 0, 'obunalar table should exist in the base schema');
  assert.ok(transactionsIndex > obunalarIndex, 'obunalar must precede transactions');

  const transactionsEnd = schema.indexOf('\n);', transactionsIndex);
  const transactionsSql = schema.slice(transactionsIndex, transactionsEnd);
  assert.match(transactionsSql, /obuna_id INTEGER REFERENCES obunalar\(id\)/);
});

test('migration runner stops after the first failed SQL file', async () => {
  const migrationFiles = fs.readdirSync(path.join(__dirname, '../migrations'))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  assert.ok(migrationFiles.length > 1, 'test requires multiple migration files');

  const migrationQueries = [];
  const pool = {
    async query(sql) {
      if (sql.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) return { rows: [] };
      if (sql === 'SELECT nom FROM schema_migrations') return { rows: [] };
      migrationQueries.push(sql);
      throw new Error('intentional migration failure');
    },
  };

  const previousConsoleError = console.error;
  console.error = () => {};
  let result;
  try {
    result = await migratsiyalarniYurit(pool, { jim: true });
  } finally {
    console.error = previousConsoleError;
  }

  assert.equal(migrationQueries.length, 1, 'later SQL files must not run after an error');
  assert.deepEqual(result.xatolar.map((error) => error.fayl), [migrationFiles[0]]);
});

test('health route stays live while readiness reflects PostgreSQL availability', async () => {
  let databaseAvailable = true;
  let queryCount = 0;
  const app = express();
  app.use(createHealthRouter({
    async query(sql) {
      queryCount += 1;
      assert.equal(sql, 'SELECT 1');
      if (!databaseAvailable) throw new Error('private database detail');
      return { rows: [{ '?column?': 1 }] };
    },
  }));

  const server = await new Promise((resolve) => {
    const listeningServer = http.createServer(app);
    listeningServer.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const liveResponse = await fetch(`${baseUrl}/healthz`);
    assert.equal(liveResponse.status, 200);
    assert.equal(queryCount, 0, 'liveness must not require PostgreSQL');

    const readyResponse = await fetch(`${baseUrl}/readyz`);
    assert.equal(readyResponse.status, 200);
    assert.deepEqual(await readyResponse.json(), { holat: 'tayyor' });

    databaseAvailable = false;
    const unavailableResponse = await fetch(`${baseUrl}/readyz`);
    assert.equal(unavailableResponse.status, 503);
    const unavailableBody = await unavailableResponse.json();
    assert.deepEqual(unavailableBody, { holat: 'tayyor_emas' });
    assert.doesNotMatch(JSON.stringify(unavailableBody), /private database detail/);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
