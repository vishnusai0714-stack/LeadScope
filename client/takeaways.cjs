const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('CONSOLE_ERROR: ' + msg.text()); });

  const bodyText = async (url) => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    return await page.evaluate(() => document.body ? document.body.innerText.slice(0, 1200) : '');
  };

  const host = 'http://127.0.0.1:5181';
  for (const route of ['/login','/register','/dashboard','/leads','/leads/new']) {
      const url = host + route;
      try {
        const text = await bodyText(url);
        console.log('OK', route, 'finalUrl=' + page.url());
        console.log('BODY:', text.replace(/\s+/g, ' ').trim().slice(0, 800));
        await page.screenshot({ path: `/tmp/takeaways/${route.replace(/[^a-z0-9]/g,'_')}.png`, fullPage: false });
      } catch (e) {
        console.log('FAIL', route, e.message);
      }
  }
  console.log('ERRORS:', JSON.stringify(errors.slice(0, 20)));
  await browser.close();
})();
