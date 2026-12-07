const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) { await m.click('#next'); await m.waitForTimeout(400); }
  await m.waitForTimeout(600);
  await m.screenshot({ path: dir + 'upload-after-empty-390.png' });
  await m.locator('.step:not([hidden]) .upz').first().screenshot({ path: dir + 'upload-after-cell-empty.png' });
  await m.locator('.step:not([hidden]) .upz input[type=file]').first().setInputFiles('/tmp/ghpages/test-cup.png');
  await m.waitForTimeout(500);
  await m.screenshot({ path: dir + 'upload-after-chosen-390.png' });
  await m.locator('.step:not([hidden]) .upz').first().screenshot({ path: dir + 'upload-after-cell-chosen.png' });
  await m.close(); await browser.close(); console.log('after captured');
})().catch(e => { console.error(e); process.exit(1); });
