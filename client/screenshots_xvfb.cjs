const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--headless=new',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,860',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('CONSOLE_ERROR: ' + msg.text()); });

  const routes = ['/login','/register','/dashboard','/leads','/leads/new','/leads/1','/leads/1/edit'];
  const host = 'http://localhost:5179';
  for (const route of routes) {
    try {
      await page.goto(host + route, { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(500);
      const title = await page.title().catch(() => '(no title)');
      const url = page.url();
      const rootLen = (await page.$eval('#root', el => el.innerHTML.length)).catch(() => 0);
      console.log('OK', route, 'url=' + url, 'title=' + title, 'rootChars=' + rootLen);
      await page.screenshot({ path: `/tmp/screenshots_xvfb/${route.replace(/[^a-z0-9]/g,'_')}.png`, fullPage: false });
    } catch (e) {
      console.log('FAIL', route, e.message);
    }
  }
  console.log('ERRORS:', JSON.stringify(errors.slice(0, 20)));
  await browser.close();
})();
