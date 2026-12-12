const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  await page.goto('http://127.0.0.1:5174/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(4000);
  console.log('url after wait:', page.url());
  const root = await page.$('#root');
  if (root) {
    console.log('root inner length:', (await root.innerHTML()).length);
    console.log('root inner slice:', (await root.innerHTML()).slice(0, 1200));
  }
  await page.screenshot({ path: '/tmp/leads_scope_login_probe3.png', fullPage: false });
  await browser.close();
})();
