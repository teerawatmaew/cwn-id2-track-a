import { randomBytes, scryptSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const { Client } = pg;
const client = new Client({ connectionString: process.env.DATABASE_URL });
const passwordHash = (plain) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(plain, salt, 64).toString('hex')}`;
};

await client.connect();
try {
  await client.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  await client.query(`INSERT INTO units (code, name) VALUES ('U1', 'เขต 1'), ('U2', 'เขต 2') ON CONFLICT (code) DO NOTHING`);
  const users = [
    ['staff1', 'staff', 'U1'],
    ['staff2', 'staff', 'U2'],
    ['reviewer1', 'reviewer', null],
    ['admin1', 'admin', null],
  ];
  for (const [username, role, unitCode] of users) {
    await client.query(
      `INSERT INTO users (username, password_hash, role, unit_code)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (username) DO UPDATE SET role = EXCLUDED.role, unit_code = EXCLUDED.unit_code`,
      [username, passwordHash('Hw-test-pass'), role, unitCode],
    );
  }
  await client.query(`INSERT INTO dispatcher_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
  if ((process.env.AI_MODE ?? 'mock') === 'mock') {
    await client.query(`INSERT INTO upstream_stats (upstream) VALUES ('mock-ai-0'), ('mock-ai-1') ON CONFLICT DO NOTHING`);
  } else {
    // GPU mode: /telemetry lists only the real upstreams (127.0.0.1:81xx / 82xx) that answered, no stale mock rows.
    await client.query(`DELETE FROM upstream_stats WHERE upstream IN ('mock-ai-0', 'mock-ai-1')`);
  }
  console.log('Database migrated and four test users seeded.');
} finally {
  await client.end();
}
