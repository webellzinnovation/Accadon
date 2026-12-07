// Default prize celebrations: each prize type shows its mapped default clip,
// prizes are set per category (plus event-wide), "Cup + cash" has amount +
// optional cup image, "Cup + medal" has optional cup image, upload replaces clip.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs');
(async () => {
  const bad = [];
  for (const f of ['prize-cup.webm', 'prize-cup.mp4', 'prize-cash.webm', 'prize-cash.mp4', 'prize-cupcash.webm', 'prize-cupcash.mp4', 'prize-cupmedal.webm', 'prize-cupmedal.mp4', 'prize-medal.webm', 'prize-medal.mp4']) {
    const sz = fs.statSync('/tmp/ghpages/' + f).size;
    if (sz > 130000) bad.push(f + ' too heavy: ' + sz);
  }
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
    await page.click('#openWiz'); await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) { await page.click('#next'); await page.waitForTimeout(300); }
    // sections: event-wide + one per category
    const heads = await page.evaluate(() => [...document.querySelectorAll('.pzsec .pzsec-head b')].map(b => b.textContent));
    if (heads.length !== 3 || heads[0] !== 'Event-wide prizes' || !heads.includes('Open Singles') || !heads.includes('U-15 Boys')) bad.push(`@${w} sections wrong: ` + heads.join('|'));
    const row = page.locator('.pzsec').first().locator('.prow').first();
    const map = [
      ['Cup / trophy', 'prize-cup.webm', false, 1],
      ['Cash', 'prize-cash.webm', true, 0],
      ['Cup + cash', 'prize-cupcash.webm', true, 1],
      ['Cup + medal', 'prize-cupmedal.webm', false, 1],
      ['Medal', 'prize-medal.webm', true, 0],
    ];
    for (const [kind, src, amount, tiles] of map) {
      await row.locator('select').nth(1).selectOption(kind);
      await page.waitForTimeout(500);
      const st = await page.evaluate(() => {
        const r = document.querySelector('.pzsec .prow');
        const v = r.querySelector('.pzprev video');
        return {
          src: v ? v.querySelector('source').getAttribute('src') : null,
          auto: v && v.autoplay, muted: v && v.muted, loop: v && v.loop, inline: v && v.playsInline,
          poster: v ? v.poster : null, controls: v ? v.controls : true, noCast: v ? v.disableRemotePlayback && v.disablePictureInPicture : false,
          t: v ? v.currentTime : 0, rs: v ? v.readyState : 0,
          hasAmount: !!r.querySelector('input[type=number]'),
          tiles: r.querySelectorAll('.upz').length,
        };
      });
      if (st.src !== src) bad.push(`@${w} ${kind}: clip ${st.src} != ${src}`);
      if (!(st.auto && st.muted && st.loop && st.inline)) bad.push(`@${w} ${kind}: video attrs`);
      if (!st.poster || !st.poster.endsWith('.jpg')) bad.push(`@${w} ${kind}: no poster`);
      if (st.controls || !st.noCast) bad.push(`@${w} ${kind}: cast/pip not disabled`);
      if (!(st.t > 0 && st.rs >= 3)) bad.push(`@${w} ${kind}: not decoding, t=${st.t} rs=${st.rs}`);
      if (st.hasAmount !== amount) bad.push(`@${w} ${kind}: amount=${st.hasAmount} want ${amount}`);
      if (st.tiles !== tiles) bad.push(`@${w} ${kind}: tiles=${st.tiles} want ${tiles}`);
    }
    // per-category row: add a prize to the first category section, pick Cup + medal
    const catSec = page.locator('.pzsec').nth(1);
    await catSec.locator('.addrow .btn').click(); await page.waitForTimeout(300);
    const catRow = catSec.locator('.prow').first();
    await catRow.locator('select').nth(1).selectOption('Cup + medal'); await page.waitForTimeout(500);
    const catSt = await page.evaluate(() => {
      const r = document.querySelectorAll('.pzsec')[1].querySelector('.prow');
      const v = r.querySelector('.pzprev video');
      return { src: v ? v.querySelector('source').getAttribute('src') : null, tiles: r.querySelectorAll('.upz').length };
    });
    if (catSt.src !== 'prize-cupmedal.webm' || catSt.tiles !== 1) bad.push(`@${w} category row: ` + JSON.stringify(catSt));
    // upload replaces the default clip (event row, Cup / trophy)
    await row.locator('select').nth(1).selectOption('Cup / trophy'); await page.waitForTimeout(300);
    await row.locator('.upz input[type=file]').first().setInputFiles('/tmp/ghpages/test-cup.png');
    await page.waitForTimeout(400);
    const swapped = await page.evaluate(() => {
      const p = document.querySelector('.pzsec .prow .pzprev');
      return { img: p ? !!p.querySelector('img.pzvid') : false, vid: p ? !!p.querySelector('video') : true, cap: p ? p.querySelector('.pzcap b').textContent : '' };
    });
    if (!swapped.img || swapped.vid || swapped.cap !== 'Your cup image') bad.push(`@${w} upload did not replace clip: ` + JSON.stringify(swapped));
    await page.close();
    console.log('media pass', w, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('PRIZE MEDIA VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS wizard-prize-media: per-category sections, 4 mapped types, Cup + medal, upload override');
})().catch(e => { console.error(e); process.exit(1); });
