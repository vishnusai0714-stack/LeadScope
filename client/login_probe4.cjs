const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto('http://127.0.0.1:5174/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(5000);
  console.log('final url:', page.url());
  console.log('errors:', JSON.stringify(errors.slice(0, 20)));
  const scripts = await page.$$eval('script[src]', els => els.map(e => e.getAttribute('src')));
  console.log('scripts:', scripts);
  await page.screenshot({ path: '/tmp/leads_scope_login_probe4.png', fullPage: false });
  await browser.close();
})();
