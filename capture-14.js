const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, tag] of [[390, 844, 'v5'], [390, 664, 'v5ios']]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.goto('http://127.0.0.1:8899/wizard-v2.html', { waitUntil: 'domcontentloaded' });
    await p.click('#openWiz'); await p.waitForTimeout(1300);
    await p.screenshot({ path: `/tmp/accadon-dev/artifacts/wizard/${tag}-step1-390.png` });
    for (let i = 0; i < 3; i++) { await p.click('#next'); await p.waitForTimeout(600); }
    await p.screenshot({ path: `/tmp/accadon-dev/artifacts/wizard/${tag}-step4-390.png` });
    await p.close();
  }
  await browser.close(); console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
