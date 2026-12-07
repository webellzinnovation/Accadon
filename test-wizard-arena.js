// Measured arena-fit test for wizard-test.html.
// For every sport (4) x surface count (1..12) x viewport (1440, 390), every
// drawn element (floor, courts/tables, nets, flags) must sit fully inside the
// SVG viewBox. Run: PLAYWRIGHT_PATH=/path/to/playwright node test-wizard-arena.js
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const SPORTS = ['badminton', 'tabletennis', 'tennis', 'pickleball'];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const bad = [];
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:8899/wizard-test.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#arena .acourt',{state:'attached'});
    for (const sport of SPORTS) {
      for (let n = 1; n <= 12; n++) {
        const over = await page.evaluate(([sp, count]) => {
          window.__arenaSet(sp, count);
          const svg = document.getElementById('arena');
          const vb = svg.viewBox.baseVal;
          const out = [];
          const check = (el, name) => {
            const b = el.getBBox();
            if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > vb.width + 0.5 || b.y + b.height > vb.height + 0.5)
              out.push(name + ' bbox ' + [b.x, b.y, b.x + b.width, b.y + b.height].map(v => v.toFixed(1)).join(',') + ' outside viewBox ' + vb.width + 'x' + vb.height);
          };
          svg.querySelectorAll('.acourt').forEach((c, i) => check(c, 'surface' + (i + 1)));
          svg.querySelectorAll('.aflag').forEach((f, i) => check(f, 'flag' + (i + 1)));
          const floor = svg.querySelector('.arena-float > polygon');
          if (floor) check(floor, 'floor');
          // exactly n distinct, non-overlapping surfaces
          const courts = [...svg.querySelectorAll('.acourt')];
          if (courts.length !== count) out.push('expected ' + count + ' surfaces, drew ' + courts.length);
          const boxes = courts.map(c => c.getBBox());
          for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
            const A = boxes[a], B = boxes[b];
            const ox = Math.min(A.x + A.width, B.x + B.width) - Math.max(A.x, B.x);
            const oy = Math.min(A.y + A.height, B.y + B.height) - Math.max(A.y, B.y);
            if (ox > 0.5 && oy > 0.5) out.push('surfaces ' + (a + 1) + ' and ' + (b + 1) + ' overlap by ' + ox.toFixed(1) + 'x' + oy.toFixed(1));
          }
          return out;
        }, [sport, n]);
        over.forEach(o => bad.push(`${sport} x${n} @${width}: ${o}`));
      }
    }
    await page.close();
    console.log('arena fit pass', width, 'violations so far:', bad.length);
  }
  await browser.close();
  if (bad.length) { console.error('ARENA FIT VIOLATIONS:\n' + bad.join('\n')); process.exit(1); }
  console.log('PASS arena-fit: every surface, flag and floor inside the viewBox at 1..12 on all sports at 1440 and 390');
})().catch(e => { console.error(e); process.exit(1); });
