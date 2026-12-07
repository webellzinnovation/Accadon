const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) { await m.click('#next'); await m.waitForTimeout(400); }
  await m.waitForTimeout(900);
  // give the first category a Cup + medal prize
  const catSec = m.locator('.pzsec').nth(1);
  await catSec.locator('.addrow .btn').click(); await m.waitForTimeout(300);
  await catSec.locator('.prow select').nth(1).selectOption('Cup + medal'); await m.waitForTimeout(1500);
  await catSec.locator('.prow').first().screenshot({ path: dir + 'prize-row-cupmedal.png' });
  // second category a Cash prize
  const catSec2 = m.locator('.pzsec').nth(2);
  await catSec2.locator('.addrow .btn').click(); await m.waitForTimeout(1200);
  await m.evaluate(() => document.querySelectorAll('.pzsec')[1].scrollIntoView({ block: 'start' }));
  await m.waitForTimeout(400);
  await m.screenshot({ path: dir + 'prize-step-percat-390.png' });
  await m.close(); await browser.close(); console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
