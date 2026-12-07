const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:8899/wizard-v2.html', { waitUntil: 'domcontentloaded' });
  await page.click('#openWiz');
  await page.waitForTimeout(1600); // let staggered pop-in finish
  await page.screenshot({ path: dir + 'v2-step1-sport-1440.png' });
  // go to tables step for the arena shots in context
  await page.click('#next'); await page.waitForTimeout(500);
  await page.click('#next'); await page.waitForTimeout(500);
  await page.click('#next'); await page.waitForTimeout(900);
  for (const n of [1, 4, 12]) {
    await page.evaluate(c => window.__arenaSet('tabletennis', c), n);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: dir + 'v2-hall-' + n + '-1440.png' });
  }
  await page.close();
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto('http://127.0.0.1:8899/wizard-v2.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz');
  await m.evaluate(() => window.__arenaSet('tabletennis', 12));
  await m.waitForTimeout(1600);
  await m.screenshot({ path: dir + 'v2-hall-12-390.png' });
  await m.close();
  await browser.close();
  console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
