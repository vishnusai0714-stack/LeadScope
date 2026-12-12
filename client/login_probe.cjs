const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  await page.goto('http://127.0.0.1:5174/login', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/leads_scope_login_probe.png', fullPage: false });
  const txt = await page.innerText('body');
  console.log('BODY TEXT:', txt.slice(0, 1000));
  console.log('has email input:', await page.locator('input[type="email"]').count());
  await browser.close();
})();
