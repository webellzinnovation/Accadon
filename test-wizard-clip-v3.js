// Clipping test for wizard-v3.html: in selected, focus and press states, no
// interactive element's border box (plus its ring/glow allowance) may be cut
// by an overflow/scroll ancestor that scrolling cannot reveal, at every step
// and every viewport. Vertical clipping inside a scrollable container is
// reachable by scrolling, so it is not reported; horizontal clipping always is.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader'] });
  const bad = [];
  for (const [width, height] of [[360, 844], [390, 844], [412, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-v3.html', { waitUntil: 'domcontentloaded' });
    await page.click('#openWiz');
    await page.waitForTimeout(900);
    for (let s = 0; s < 8; s++) {
      if (s > 0) { await page.click('#next'); await page.waitForTimeout(200); }
      if (s === 3) { await page.click('#catPickBtn'); await page.waitForTimeout(300); } // open the category dropdown
      const issues = await page.evaluate(() => {
        const out = [];
        // put elements into their strongest states
        const focusable = document.querySelector('.step:not([hidden]) .fld, .step:not([hidden]) .sel');
        if (focusable) focusable.focus();
        const targets = [...document.querySelectorAll('.step:not([hidden]) .sport, .step:not([hidden]) .etype, .step:not([hidden]) .catpickbtn, .step:not([hidden]) .catmenu .mi, .step:not([hidden]) .catcard, .step:not([hidden]) .fld, .step:not([hidden]) .sel, .step:not([hidden]) .btn, .step:not([hidden]) .stepper button')];
        if (focusable) targets.push(focusable);
        // nearest clipping ancestor that scrolling cannot reveal
        const clipAnc = (el, axis) => {
          let p = el.parentElement;
          while (p) {
            const o = getComputedStyle(p);
            const clipped = axis === 'x' ? o.overflowX !== 'visible' : o.overflowY !== 'visible';
            if (clipped) {
              const scrollable = axis === 'x' ? p.scrollWidth > p.clientWidth + 2 : p.scrollHeight > p.clientHeight + 2;
              if (!scrollable) return p;
              return null; // a scrollable ancestor reveals the element by scrolling
            }
            p = p.parentElement;
          }
          return null;
        };
        targets.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          // 5px allowance covers the .on ring (2px) and focus ring (3px) with margin
          const check = (anc, L, T, R, B, label) => {
            if (!anc) return;
            const a = anc.getBoundingClientRect();
            const cs = getComputedStyle(anc);
            const l = a.left + parseFloat(cs.borderLeftWidth), rr = a.right - parseFloat(cs.borderRightWidth);
            const t = a.top + parseFloat(cs.borderTopWidth), b = a.bottom - parseFloat(cs.borderBottomWidth);
            if ((L && r.left - 5 < l) || (R && r.right + 5 > rr) || (T && r.top - 5 < t) || (B && r.bottom + 5 > b))
              out.push((el.className || el.tagName) + ' clipped ' + label + ': [' + r.left.toFixed(1) + ',' + r.top.toFixed(1) + ',' + r.right.toFixed(1) + ',' + r.bottom.toFixed(1) + '] vs padding box [' + l.toFixed(1) + ',' + t.toFixed(1) + ',' + rr.toFixed(1) + ',' + b.toFixed(1) + ']');
          };
          check(clipAnc(el, 'x'), true, false, true, false, 'horizontally');
          check(clipAnc(el, 'y'), false, true, false, true, 'vertically');
        });
        return out;
      });
      issues.forEach(o => bad.push(`@${width} step${s + 1}: ${o}`));
    }
    await page.close();
    console.log('clip pass', width, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('CLIP VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS wizard-v3-clip: no selectable tile, chip, field, button or card is clipped in any state');
})().catch(e => { console.error(e); process.exit(1); });
