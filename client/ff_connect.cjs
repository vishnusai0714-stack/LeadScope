const { firefox } = require('playwright');
(async () => {
  const ws = 'ws://127.0.0.1:4444/';
  const browser = await firefox.connectOverCDP(ws);
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:5174/login', { timeout: 20000 });
  await page.waitForTimeout(3000);
  console.log('url', page.url());
  console.log('title', await page.title());
  console.log('root', await page.$eval('#root', el => el.innerHTML.length).catch(() => 0));
  await page.screenshot({ path: '/tmp/ff_connected_login.png' });
  await browser.close();
  console.log('done');
})();
