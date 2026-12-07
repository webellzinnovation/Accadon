const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) { await m.click('#next'); await m.waitForTimeout(400); }
  await m.waitForTimeout(700);
  const kindSel = m.locator('.prow select').nth(1);
  // default row is Cup / trophy
  await m.locator('.prow').first().screenshot({ path: dir + 'prize-row-cup.png' });
  await m.screenshot({ path: dir + 'prize-step-cup-390.png' });
  await kindSel.selectOption('Cash'); await m.waitForTimeout(1800);
  await m.locator('.prow').first().screenshot({ path: dir + 'prize-row-cash.png' });
  await m.screenshot({ path: dir + 'prize-step-cash-390.png' });
  await kindSel.selectOption('Cup + cash'); await m.waitForTimeout(1800);
  await m.locator('.prow').first().screenshot({ path: dir + 'prize-row-cupcash.png' });
  await m.screenshot({ path: dir + 'prize-step-cupcash-390.png' });
  await m.close(); await browser.close(); console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
