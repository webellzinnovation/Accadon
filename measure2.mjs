import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const out = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    const cols = [...document.querySelectorAll('.ds-bracket-col')].map(c => {
      const r = c.getBoundingClientRect();
      return {x: Math.round(r.x), w: Math.round(r.width), n: c.children.length, txt: (c.innerText || '').replace(/\n+/g, '|').slice(0, 40)};
    });
    const finals = [...document.querySelectorAll('.ds-match.is-final, .ds-match.is-final-won')].map(n => {
      const s = getComputedStyle(n); const r = n.getBoundingClientRect();
      return {cls: n.className, x: Math.round(r.x), w: Math.round(r.width), border: s.borderColor, outline: s.outline, shadow: s.boxShadow.slice(0, 40), txt: (n.innerText || '').replace(/\n+/g, '|').slice(0, 90)};
    });
    const groups = [...document.querySelectorAll('[class*=group]')].filter(n => n.children.length > 2).slice(0, 4).map(n => {
      const r = n.getBoundingClientRect(); const s = getComputedStyle(n);
      return {cls: String(n.className).slice(0, 30), x: Math.round(r.x), w: Math.round(r.width), display: s.display, ox: s.overflowX, cols: s.gridTemplateColumns.slice(0, 40)};
    });
    return {scroller: sc ? {sw: sc.scrollWidth, cw: sc.clientWidth, ox: getComputedStyle(sc).overflowX, x: Math.round(sc.getBoundingClientRect().x)} : null,
      cols, finals, groups, doc: {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth}};
  });
  console.log(w, JSON.stringify(out).slice(0, 1500));
  await p.close();
}
await b.close();
