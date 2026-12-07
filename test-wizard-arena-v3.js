// Measured arena-fit test for wizard-v3.html (Three.js cutaway hall).
// Counts 1..12 at 1440 and 390: exactly n tables in the scene, and the hall's
// bounding box projects fully inside the camera frustum (NDC within +/-1).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const bad = [];
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
    await page.click('#openWiz');
    await page.waitForTimeout(1200);
    for (let n = 1; n <= 12; n++) {
      const r = await page.evaluate((count) => {
        window.__arenaSet('tabletennis', count);
        return { drew: window.__arenaCount(), fits: window.__arenaFits() };
      }, n);
      if (r.drew !== n) bad.push(`@${width} x${n}: expected ${n} tables, scene has ${r.drew}`);
      if (!r.fits) bad.push(`@${width} x${n}: hall bounding box outside the view`);
      await page.waitForTimeout(60);
    }
    await page.close();
    console.log('arena v3 fit pass', width, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('ARENA V3 FIT VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS arena-v3-fit: exactly N tables, hall inside the view at 1..12 at 1440 and 390');
})().catch(e => { console.error(e); process.exit(1); });
