const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const res = await page.goto('http://127.0.0.1:5174/login', { waitUntil: 'load', timeout: 20000 });
  console.log('status:', res?.status());
  console.log('url:', page.url());
  await page.waitForTimeout(2500);
  console.log('body html length:', (await page.content()).length);
  const body = await page.$('body');
  console.log('body present:', !!body);
  if (body) {
    const inner = await body.innerHTML();
    console.log('body inner slice:', inner.slice(0, 800));
  }
  await page.screenshot({ path: '/tmp/leads_scope_login_probe2.png', fullPage: false });
  await browser.close();
})();
