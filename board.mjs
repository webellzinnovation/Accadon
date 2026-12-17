import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  // the real thing first: scrolled to the end, in the frame
  await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) { sc.scrollLeft = sc.scrollWidth; sc.scrollIntoView({block: 'start'}); } });
  await p.waitForTimeout(800);
  await p.screenshot({path: `/downloads/live-scrolled-${w}.png`});
  // then the board laid out at full width so the headings and the final card are
  // in one picture
  const shot = await p.evaluate(async () => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (!sc) return 'none';
    sc.style.overflow = 'visible';
    sc.style.width = 'max-content';
    sc.style.maxWidth = 'none';
    const r = sc.getBoundingClientRect();
    const heads = document.querySelector('.td-colhead');
    const fin = document.querySelector('.ds-match.is-final');
    return {boardW: Math.round(r.width), boardH: Math.round(r.height), headY: heads ? Math.round(heads.getBoundingClientRect().y - r.y) : null, finalY: fin ? Math.round(fin.getBoundingClientRect().y - r.y) : null};
  });
  const el = await p.$('.ds-draw-scroll');
  if (el) await el.screenshot({path: `/downloads/board-full-${w}.png`});
  console.log(w, JSON.stringify(shot));
  await p.close();
}
await b.close();
