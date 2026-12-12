const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--single-process',
    ],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  p.on('console', (msg) => { if (msg.type() === 'error') errors.push('CONSOLE_ERROR: ' + msg.text()); });

  const url = 'http://127.0.0.1:5174/login';
  const r = await p.goto(url, { timeout: 20000 });
  await p.waitForTimeout(3000);
  const title = await p.title().catch(() => '(no title)');
  const rootLen = (await p.$eval('#root', el => el.innerHTML.length)).catch(() => 0);
  console.log('gotoStatus:', r ? r.status() : '?');
  console.log('finalUrl:', p.url());
  console.log('title:', title);
  console.log('rootLen:', rootLen);
  console.log('errors:', JSON.stringify(errors.slice(0, 20)));
  await p.screenshot({ path: '/tmp/chromium_login.png' });
  await b.close();
})();
