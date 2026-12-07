const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
// captures steps 1..5 at 390 from the given page into dir with prefix
(async () => {
  const [page, dir, prefix] = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto('http://127.0.0.1:8899/' + page, { waitUntil: 'domcontentloaded' });
  await p.click('#openWiz');
  await p.waitForTimeout(1400);
  for (let s = 0; s < 8; s++) {
    if (s > 0) { await p.click('#next'); await p.waitForTimeout(700); }
    await p.screenshot({ path: `${dir}/${prefix}-step${s + 1}-390.png` });
  }
  await browser.close();
  console.log('captured', prefix);
})().catch(e => { console.error(e); process.exit(1); });
