import { Pool } from 'pg';
import { execSync } from 'child_process';

export default async function setup() {
  const url = process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is required before running tests');
  }

  const parsed = new URL(url);
  const testDatabase = parsed.pathname.replace(/^\//, '');
  if (!testDatabase.endsWith('_test')) {
    throw new Error(
      `Refusing to set up tests against "${testDatabase}". The test database name must end in _test.`,
    );
  }

  // Connect to the default `postgres` database to create the test database.
  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  adminUrl.searchParams.delete('schema');

  const pool = new Pool({ connectionString: adminUrl.toString() });
  try {
    try {
      await pool.query(`CREATE DATABASE "${testDatabase}"`);
      console.log(`[leadScope tests] Created test database "${testDatabase}"`);
    } catch (err) {
      const message = (err as Error).message;
      if (message.includes('already exists')) {
        console.log(`[leadScope tests] Test database "${testDatabase}" already exists`);
      } else {
        throw err;
      }
    }
  } finally {
    await pool.end();
  }

  // Apply Prisma migrations against the isolated test database.
  execSync('npx prisma migrate deploy', {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
  console.log(`[leadScope tests] Migrations applied to "${testDatabase}"`);
}
