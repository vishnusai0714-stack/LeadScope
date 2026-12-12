import 'dotenv/config';
import { defineConfig } from 'vitest/config';

function deriveTestUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database) throw new Error('DATABASE_URL does not contain a database name');
  url.pathname = `/${database}_test`;
  return url.toString();
}

const configuredUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
if (!configuredUrl) {
  throw new Error('Set DATABASE_URL (see server/.env.example) before running tests');
}

const testUrl = process.env.TEST_DATABASE_URL ?? deriveTestUrl(configuredUrl);
const testDatabase = decodeURIComponent(new URL(testUrl).pathname.replace(/^\//, ''));

// Safety guard: the suite truncates tables and resets the schema.
if (!testDatabase.endsWith('_test')) {
  throw new Error(
    `Refusing to run tests against "${testDatabase}". The test database name must end in _test.`,
  );
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_URL = testUrl;

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/global-setup.ts'],
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testUrl,
      TEST_DATABASE_URL: testUrl,
    },
  },
});
