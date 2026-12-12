const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  console.log('chromium launched ok');
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  await page.goto('http://localhost:5176/login', { timeout: 20000 });
  await page.waitForTimeout(3000);
  console.log('url', page.url());
  console.log('title', await page.title());
  console.log('root', await page.$eval('#root', el => el.innerHTML.length).catch(() => 0));
  await page.screenshot({ path: '/tmp/chrome_login_localhost.png' });
  await browser.close();
  console.log('done');
})();
