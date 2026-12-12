const { chromium } = require('playwright');

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const EMAIL = process.env.E2E_RESEARCHER_EMAIL || 'researchers@example.com';
const PASSWORD = process.env.E2E_RESEARCHER_PASSWORD || 'SamplePass123!';

const results = [];
const consoleErrors = [];
const failedResponses = [];

function pass(name) {
  results.push(name);
  console.log(`PASS ${name}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  try {
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel('Email address').fill(EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('**/dashboard', { timeout: 15000 });
    pass('Researcher login');

    await page.getByText('Welcome back').waitFor();
    pass('Dashboard loads');

    await page.goto(`${BASE_URL}/leads`);
    await page.getByRole('heading', { name: 'Leads' }).waitFor();
    pass('Leads page loads');

    const lead = await page.evaluate(async () => {
      const response = await fetch('/api/leads?limit=1', {
        credentials: 'include',
        headers: { Authorization: `Bearer ${localStorage.getItem('leadscope_access_token')}` },
      });
      const body = await response.json();
      return body.data.leads[0];
    });
    assert(lead, 'No lead is available for the lead-details test');

    await page.goto(`${BASE_URL}/leads/${lead.id}`);
    await page.getByText('LEAD WORKSPACE').waitFor({ timeout: 15000 });
    pass('Lead details loads');

    for (const [tab, heading] of [
      ['sources', 'Sources'],
      ['notes', 'Research notes'],
      ['services', 'Service opportunities'],
      ['followups', 'Follow-ups'],
    ]) {
      await page.goto(`${BASE_URL}/leads/${lead.id}?tab=${tab}`);
      await page.getByRole('heading', { name: heading, exact: true }).waitFor({ timeout: 15000 });
      pass(`Lead ${tab} tab loads`);
    }

    await page.goto(`${BASE_URL}/pipeline`);
    await page.getByRole('heading', { name: /Pipeline/i }).waitFor();
    pass('Pipeline page loads');

    await page.goto(`${BASE_URL}/follow-ups`);
    await page.getByRole('heading', { name: 'Follow-up queue' }).waitFor();
    pass('Follow-ups page loads');

    await page.goto(`${BASE_URL}/analytics`);
    await page.getByRole('heading', { name: 'Analytics and reports' }).waitFor({ timeout: 15000 });
    pass('Analytics page loads');

    await page.goto(`${BASE_URL}/profile`);
    await page.getByRole('heading', { name: 'User profile' }).waitFor();
    pass('Profile page loads');

    await page.goto(`${BASE_URL}/users`);
    await page.waitForURL('**/unauthorized', { timeout: 10000 });
    pass('Researcher blocked from user management');

    const usersStatus = await page.evaluate(async () => {
      const response = await fetch('/api/users', {
        credentials: 'include',
        headers: { Authorization: `Bearer ${localStorage.getItem('leadscope_access_token')}` },
      });
      return response.status;
    });
    assert(usersStatus === 403, `Users API returned ${usersStatus}, expected 403`);
    pass('Users API returns 403 for researcher');

    await page.goto(`${BASE_URL}/dashboard`);
    await page.reload();
    await page.getByText('Welcome back').waitFor({ timeout: 15000 });
    pass('Session persists after refresh');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('complementary', { name: 'Main navigation' }).waitFor();
    pass('Mobile navigation opens');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page
      .getByRole('complementary', { name: 'Main navigation' })
      .getByRole('button', { name: /sign out/i })
      .click();
    await page.waitForURL('**/login', { timeout: 15000 });
    pass('Researcher logout');

    const expected403 = failedResponses.filter((row) => row.startsWith('403')).length;
    const unexpectedFailures = failedResponses.filter((row) => !row.startsWith('403')).length;
    const unexpectedConsoleErrors = consoleErrors.filter((row) => !row.includes('403')).length;

    console.log(`RESULTS ${results.length}`);
    console.log(`EXPECTED_403 ${expected403}`);
    console.log(`UNEXPECTED_FAILURES ${unexpectedFailures}`);
    console.log(`CONSOLE_ERRORS ${unexpectedConsoleErrors}`);

    assert(expected403 === 1, `Expected one 403 response, got ${expected403}`);
    assert(unexpectedFailures === 0, `Unexpected failed responses: ${unexpectedFailures}`);
    assert(unexpectedConsoleErrors === 0, `Unexpected console errors: ${unexpectedConsoleErrors}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('E2E FAILED:', error.message);
  process.exit(1);
});
