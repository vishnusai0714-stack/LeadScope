const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage();
  const rows = [];
  for (const host of ['127.0.0.1', 'localhost', '0.0.0.0']) {
    const url = `http://${host}:5174/login`;
    try {
      const r = await p.goto(url, { timeout: 8000 });
      await p.waitForTimeout(1500);
      const title = await p.title().catch(() => '(no title)');
      const rootLen = (await p.$eval('#root', el => el.innerHTML.length)).catch(() => 0);
      rows.push(host + ': gotoStatus=' + (r ? r.status() : '?') + ' title=' + title + ' rootLen=' + rootLen + ' url=' + p.url());
    } catch (e) {
      rows.push(host + ': ERR ' + e.message.slice(0, 120));
    }
  }
  await b.close();
  console.log(rows.join('\n'));
})();
