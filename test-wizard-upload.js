// Upload tile test: no visible native file-input chrome anywhere in the wizard
// pages, and the custom tile works: pick -> thumbnail + truncated name, remove -> empty.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const bad = [];
  for (const pg of ['wizard-v3.html', 'wizard-v2.html']) {
    for (const [w, h] of [[360, 844], [390, 844], [412, 844], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await page.goto('http://127.0.0.1:8899/' + pg, { waitUntil: 'domcontentloaded' });
      await page.click('#openWiz'); await page.waitForTimeout(900);
      const steps = pg === 'wizard-v3.html' ? 8 : 6; // v2 has fewer steps
      for (let s = 0; s < steps; s++) {
        if (s > 0) { const n = await page.$('#next'); if (n) { await page.click('#next'); await page.waitForTimeout(200); } }
        const issues = await page.evaluate(() => {
          const out = [];
          document.querySelectorAll('.step:not([hidden]) input[type=file]').forEach((inp, i) => {
            const r = inp.getBoundingClientRect();
            const cs = getComputedStyle(inp);
            const hidden = cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0;
            if (!hidden) out.push('native file input #' + i + ' visible: ' + r.width + 'x' + r.height);
            if (!inp.closest('.upz')) out.push('file input #' + i + ' not wrapped in .upz tile');
          });
          document.querySelectorAll('.step:not([hidden]) .upz-btn').forEach((b, i) => {
            const r = b.getBoundingClientRect();
            if (r.height < 46) out.push('upz-btn #' + i + ' shorter than neighbours: ' + r.height.toFixed(1));
            const anc = b.closest('.prow') || b.parentElement;
            if (r.width > anc.getBoundingClientRect().width + 1) out.push('upz-btn #' + i + ' wider than its cell');
          });
          return out;
        });
        issues.forEach(o => bad.push(pg + ' @' + w + ' step' + (s + 1) + ': ' + o));
      }
      await page.close();
    }
    console.log(pg, 'structure pass, violations so far:', bad.length);
  }
  // functional check on v3: pick an image, then remove it
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
  await page.click('#openWiz'); await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) { await page.click('#next'); await page.waitForTimeout(350); }
  const tile = page.locator('.step:not([hidden]) .upz').first();
  await tile.locator('input[type=file]').setInputFiles('/tmp/ghpages/test-cup.png');
  await page.waitForTimeout(400);
  const picked = await page.evaluate(() => {
    const t = document.querySelector('.step:not([hidden]) .upz');
    const img = t.querySelector('.upz-thumb');
    return { fileShown: !t.querySelector('.upz-file').hidden, btnHidden: t.querySelector('.upz-btn').hidden, name: t.querySelector('.upz-name').textContent, imgOk: img.complete && img.naturalWidth > 0 };
  });
  if (!picked.fileShown || !picked.btnHidden || !picked.imgOk || picked.name !== 'test-cup.png') bad.push('functional pick failed: ' + JSON.stringify(picked));
  await tile.locator('.upz-rm').click(); await page.waitForTimeout(200);
  const cleared = await page.evaluate(() => {
    const t = document.querySelector('.step:not([hidden]) .upz');
    return { fileShown: !t.querySelector('.upz-file').hidden, btnHidden: t.querySelector('.upz-btn').hidden };
  });
  if (cleared.fileShown || cleared.btnHidden) bad.push('functional remove failed: ' + JSON.stringify(cleared));
  await page.close();
  await browser.close();
  if (bad.length) { console.error('UPLOAD VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS wizard-upload: no native file-input chrome; custom tile picks, previews and removes');
})().catch(e => { console.error(e); process.exit(1); });
