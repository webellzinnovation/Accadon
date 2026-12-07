const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const dir = '/tmp/accadon-dev/artifacts/wizard/';
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await m.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await m.click('#openWiz'); await m.waitForTimeout(2200);
  await m.screenshot({ path: dir + 'v3b-step1-390.png' });
  // zoomed after-crops of the selected cards/chips (element shots at 2x)
  await m.locator('.step:not([hidden]) .sport.on').screenshot({ path: dir + 'clip-after-tt.png' });
  await m.locator('.step:not([hidden]) .etype.on').first().screenshot({ path: dir + 'clip-after-singles.png' });
  // step 4 (categories)
  for (let i = 0; i < 3; i++) { await m.click('#next'); await m.waitForTimeout(500); }
  await m.waitForTimeout(800);
  // 0 categories: remove all cards
  while (await m.locator('.catcard .crm').count()) await m.locator('.catcard .crm').first().click();
  await m.waitForTimeout(300);
  await m.screenshot({ path: dir + 'v3b-step4-0cat-390.png' });
  // menu open
  await m.click('#catPickBtn'); await m.waitForTimeout(400);
  await m.screenshot({ path: dir + 'v3b-step4-menu-390.png' });
  // add 2 predefined
  await m.locator('.catmenu .mi:not(.added):not(.custom)').first().click(); await m.waitForTimeout(250);
  await m.locator('.catmenu .mi:not(.added):not(.custom)').first().click(); await m.waitForTimeout(250);
  await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  await m.screenshot({ path: dir + 'v3b-step4-2cat-390.png' });
  // add 2 more -> 4 categories
  await m.click('#catPickBtn'); await m.waitForTimeout(300);
  await m.locator('.catmenu .mi:not(.added):not(.custom)').first().click(); await m.waitForTimeout(250);
  await m.locator('.catmenu .mi:not(.added):not(.custom)').first().click(); await m.waitForTimeout(250);
  await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  await m.evaluate(() => { document.querySelector('#catPickBtn').scrollIntoView({ block: 'start' }); });
  await m.waitForTimeout(300);
  await m.screenshot({ path: dir + 'v3b-step4-4cat-390.png' });
  await m.close();
  const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await d.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await d.click('#openWiz'); await d.waitForTimeout(2400);
  await d.screenshot({ path: dir + 'v3b-step1-1440.png' });
  await d.close();
  await browser.close(); console.log('captured');
})().catch(e => { console.error(e); process.exit(1); });
