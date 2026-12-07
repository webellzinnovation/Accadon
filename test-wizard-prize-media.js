// Default prize celebrations: each prize type shows its mapped default clip,
// "Cup + cash" has amount + optional cup image, an upload replaces the clip.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs');
(async () => {
  const bad = [];
  for (const f of ['prize-cup.webm', 'prize-cup.mp4', 'prize-cash.webm', 'prize-cash.mp4', 'prize-cupcash.webm', 'prize-cupcash.mp4']) {
    const sz = fs.statSync('/tmp/ghpages/' + f).size;
    if (sz > 130000) bad.push(f + ' too heavy: ' + sz);
  }
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
    await page.click('#openWiz'); await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) { await page.click('#next'); await page.waitForTimeout(300); }
    const map = [['Cup / trophy', 'prize-cup.webm'], ['Cash', 'prize-cash.webm'], ['Cup + cash', 'prize-cupcash.webm']];
    for (const [kind, src] of map) {
      await page.locator('.prow select').nth(1).selectOption(kind);
      await page.waitForTimeout(350);
      const st = await page.evaluate(() => {
        const v = document.querySelector('.step:not([hidden]) .pzprev video');
        return {
          src: v ? v.querySelector('source').getAttribute('src') : null,
          poster: v ? v.poster : null, controls: v ? v.controls : true, noCast: v ? v.disableRemotePlayback && v.disablePictureInPicture : false,
          t: v ? v.currentTime : 0, rs: v ? v.readyState : 0,
          auto: v && v.autoplay, muted: v && v.muted, loop: v && v.loop, inline: v && v.playsInline,
          hasAmount: !!document.querySelector('.step:not([hidden]) .prow input[type=number]'),
          tiles: document.querySelectorAll('.step:not([hidden]) .prow .upz').length,
        };
      });
      if (st.src !== src) bad.push(`@${w} ${kind}: clip ${st.src} != ${src}`);
      if (!(st.auto && st.muted && st.loop && st.inline)) bad.push(`@${w} ${kind}: video attrs ${JSON.stringify(st)}`);
      if (!st.poster || !st.poster.endsWith('.jpg')) bad.push(`@${w} ${kind}: no poster`);
      if (st.controls || !st.noCast) bad.push(`@${w} ${kind}: cast/pip not disabled`);
      if (!(st.t > 0 && st.rs >= 3)) bad.push(`@${w} ${kind}: not decoding, t=${st.t} rs=${st.rs}`);
      if (kind === 'Cup + cash' && !(st.hasAmount && st.tiles === 1)) bad.push(`@${w} Cup + cash: amount=${st.hasAmount} tiles=${st.tiles}`);
      if (kind === 'Cup / trophy' && st.tiles !== 1) bad.push(`@${w} Cup / trophy: tiles=${st.tiles}`);
      if (kind === 'Cash' && st.tiles !== 0) bad.push(`@${w} Cash: tiles=${st.tiles}`);
    }
    // upload replaces the default clip (Cup / trophy row)
    await page.locator('.prow select').nth(1).selectOption('Cup / trophy');
    await page.waitForTimeout(300);
    await page.locator('.step:not([hidden]) .prow .upz input[type=file]').first().setInputFiles('/tmp/ghpages/test-cup.png');
    await page.waitForTimeout(400);
    const swapped = await page.evaluate(() => {
      const p = document.querySelector('.step:not([hidden]) .pzprev');
      return { img: p ? !!p.querySelector('img.pzvid') : false, vid: p ? !!p.querySelector('video') : true, cap: p ? p.querySelector('.pzcap b').textContent : '' };
    });
    if (!swapped.img || swapped.vid || swapped.cap !== 'Your cup image') bad.push(`@${w} upload did not replace clip: ` + JSON.stringify(swapped));
    // "Cup + cash" appears in both event and category prize type selects
    const kinds = await page.evaluate(() => [...document.querySelectorAll('select')].some(s => [...s.options].some(o => o.text === 'Cup + cash')));
    if (!kinds) bad.push(`@${w} Cup + cash missing from selects`);
    await page.close();
    console.log('media pass', w, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('PRIZE MEDIA VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS wizard-prize-media: default clips per type, Cup + cash row, upload override');
})().catch(e => { console.error(e); process.exit(1); });
