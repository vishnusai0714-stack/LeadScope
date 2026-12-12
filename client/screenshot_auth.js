const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const base = 'http://127.0.0.1:5174';

  // Login
  await page.goto(base + '/login', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(400);
  await page.fill('input[type="email"], input[name="email"], #email, input[placeholder*="email" i]', 'admin@example.com');
  await page.fill('input[type="password"], input[name="password"], #password, input[placeholder*="password" i]', 'SecurePass1!');
  await page.click('button[type="submit"], button:has-text("Log in"), button:has-text("Sign in"), button:has-text("Login")');
  await page.waitForTimeout(1500);
  await page.waitForURL(/dashboard|leads/, { timeout: 10000 });

  // Screenshot authenticated pages
  const pages = [
    { path: '/dashboard', name: 'dashboard' },
    { path: '/leads', name: 'leads' },
  ];
  for (const p of pages) {
    await page.goto(base + p.path, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `/tmp/leads_scope_auth_${p.name}.png`, fullPage: false });
    console.log('screenshot', p.path, 'ok');
  }

  // Create a lead via Add Lead form
  await page.goto(base + '/leads/new', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `/tmp/leads_scope_auth_leads_new.png`, fullPage: false });
  console.log('screenshot leads/new ok');

  // Fill business name and submit
  const businessNameSelector = 'input[name="businessName"], #businessName, input[placeholder*="ABC Technologies" i]';
  const websiteSelector = 'input[name="website"], #website, input[placeholder*="https" i]';
  const submitSelector = 'button[type="submit"], button:has-text("Create Lead"), button:has-text("Update Lead")';
  await page.fill(businessNameSelector, 'Acme Technologies Inc');
  await page.fill(websiteSelector, 'https://acme.example.com/');
  await page.click(submitSelector);
  await page.waitForTimeout(1500);

  // After creation we land on leads list; screenshot leads
  await page.waitForURL(/leads/, { timeout: 10000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `/tmp/leads_scope_auth_leads_after_create.png`, fullPage: false });
  console.log('screenshot leads after create ok');

  // Navigate to lead detail and edit
  // Find the first lead row link
  try {
    await page.goto(base + '/leads', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(600);
    const leadLink = page.locator('a:has-text("Acme Technologies Inc"), a:has-text("Acme"), a[href*="/leads/"]').first();
    if (await leadLink.count() > 0) {
      const href = await leadLink.getAttribute('href');
      await page.goto(base + (href || '/leads/1'), { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `/tmp/leads_scope_auth_lead_detail.png`, fullPage: false });
      console.log('screenshot lead detail ok');
      // Edit
      const editButton = page.locator('button:has-text("Edit"), a:has-text("Edit"), button:has-text("Edit Lead")').first();
      if (await editButton.count() > 0) {
        await editButton.click();
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `/tmp/leads_scope_auth_lead_edit.png`, fullPage: false });
        console.log('screenshot lead edit ok');
      }
    } else {
      console.log('no lead link found');
    }
  } catch (e) {
    console.log('detail/edit screenshot failed', e.message);
  }

  await browser.close();
})();
