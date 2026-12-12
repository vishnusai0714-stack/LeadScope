const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto('http://127.0.0.1:4175/login', { waitUntil: 'load', timeout: 20000 });
  await page.waitForTimeout(4000);
  console.log('url:', page.url());
  console.log('errors:', JSON.stringify(errors.slice(0, 20)));
  await page.screenshot({ path: '/tmp/leads_scope_preview_login.png', fullPage: false });
  await browser.close();
})();
