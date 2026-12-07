// Mobile modal-fit test for wizard-v2.html.
// At 360, 390 and 412 widths, on every step: no horizontal overflow, the dialog
// title and step bar stay pinned at the top, and the primary action button is
// visible inside the viewport without scrolling the page.
// Run: PLAYWRIGHT_PATH=/path/to/playwright node test-wizard-mobile.js
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const bad = [];
  for (const [width, height] of [[360, 844], [390, 844], [412, 844], [390, 664]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-v2.html', { waitUntil: 'domcontentloaded' });
    await page.click('#openWiz');
    await page.waitForTimeout(300);
    for (let s = 0; s < 8; s++) {
      if (s > 0) { await page.click('#next'); await page.waitForTimeout(150); }
      const issues = await page.evaluate(() => {
        const out = [], vw = window.innerWidth, vh = window.innerHeight;
        if (document.documentElement.scrollWidth > vw + 1) out.push('horizontal overflow: scrollWidth ' + document.documentElement.scrollWidth + ' > ' + vw);
        const head = document.querySelector('.dlg-head').getBoundingClientRect();
        if (head.top < -1) out.push('dialog title cut off at top: ' + head.top.toFixed(1));
        if (head.bottom > vh) out.push('dialog header below viewport');
        const prog = document.querySelector('.prog').getBoundingClientRect();
        if (prog.top < head.bottom - 6 || prog.top > vh) out.push('step bar not pinned under header: top ' + prog.top.toFixed(1));
        document.querySelectorAll('.prog .dot').forEach((d, i) => {
          const r = d.getBoundingClientRect();
          if (r.left < -0.5 || r.right > vw + 0.5) out.push('step dot ' + (i + 1) + ' clipped: [' + r.left.toFixed(1) + ',' + r.right.toFixed(1) + '] vw ' + vw);
        });
        const next = document.getElementById('next').getBoundingClientRect();
        if (next.bottom > vh + 1 || next.top < 0) out.push('primary action not visible: [' + next.top.toFixed(0) + ',' + next.bottom.toFixed(0) + '] vh ' + vh);
        const back = document.getElementById('back').getBoundingClientRect();
        if (back.bottom > vh + 1) out.push('back button below viewport');
        const act = getComputedStyle(document.querySelector('.actions'));
        if (vw <= 560) {
          if (act.backgroundColor !== 'rgb(255, 255, 255)') out.push('sticky action bar not solid white: ' + act.backgroundColor);
          if (parseFloat(act.borderTopWidth) < 1) out.push('sticky action bar missing top border');
          const wizPad = parseFloat(getComputedStyle(document.querySelector('.wiz')).paddingBottom);
          if (wizPad < 60) out.push('scroll area bottom padding too small: ' + wizPad);
        }
        const dlg = document.querySelector('.dlg').getBoundingClientRect();
        if (dlg.bottom > vh + 1) out.push('dialog taller than viewport: bottom ' + dlg.bottom.toFixed(1));
        return out;
      });
      issues.forEach(o => bad.push(`@${width}x${height} step${s + 1}: ${o}`));
    }
    await page.close();
    console.log('mobile fit pass', width, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('MOBILE FIT VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS wizard-mobile-fit: sheet fits 360/390/412 on all 5 steps, header+stepbar pinned, actions visible');
})().catch(e => { console.error(e); process.exit(1); });
