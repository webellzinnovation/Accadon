const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(2200);
  await m.screenshot({ path: dir + 'v3a-step1-390.png' });
  for (let i = 0; i < 3; i++) { await m.click('#next'); await m.waitForTimeout(700); }
  await m.waitForTimeout(1200);
  await m.screenshot({ path: dir + 'v3a-step4-390.png' });
  await m.close();
  const d = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await d.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await d.click('#openWiz'); await d.waitForTimeout(2400);
  await d.screenshot({ path: dir + 'v3a-step1-1440.png' });
  await d.close();
  await browser.close(); console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
