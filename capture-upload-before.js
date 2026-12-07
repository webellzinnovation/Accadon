const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) { await m.click('#next'); await m.waitForTimeout(400); }
  await m.waitForTimeout(600);
  await m.screenshot({ path: dir + 'upload-before-390.png' });
  const cell = m.locator('.prow input[type=file]').first();
  await cell.screenshot({ path: dir + 'upload-before-cell.png' });
  await m.close(); await browser.close(); console.log('before captured');
})().catch(e => { console.error(e); process.exit(1); });
