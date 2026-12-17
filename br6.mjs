import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  const tabs = await p.$$('button,[role=tab]');
  for (const el of tabs) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => {
    const br = document.querySelector('.ds-bracket');
    if (!br) return {none: true, html: document.body.innerText.slice(0, 200)};
    const cards = [...br.querySelectorAll('a')].map(a => {
      const r = a.getBoundingClientRect(); const s = getComputedStyle(a);
      return {t: (a.innerText || '').replace(/\n+/g, '|').slice(0, 46), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), border: s.borderColor, bw: s.borderWidth, bg: s.backgroundColor, radius: s.borderRadius};
    });
    const over = [];
    for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i], c = cards[j];
      const ix = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x);
      const iy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (ix > 1 && iy > 1) over.push([a.t.slice(0, 20), c.t.slice(0, 20), ix, iy]);
    }
    const cols = [...br.querySelectorAll('.ds-bracket-col')].map(c => ({n: c.children.length, x: Math.round(c.getBoundingClientRect().x), w: Math.round(c.getBoundingClientRect().width), display: getComputedStyle(c).display}));
    const scroller = br.closest('[class*=scroll]') || br.parentElement;
    const sc = scroller ? {cls: String(scroller.className).slice(0, 40), sw: scroller.scrollWidth, cw: scroller.clientWidth, ox: getComputedStyle(scroller).overflowX} : null;
    return {cols, cards: cards.slice(0, 6), cardCount: cards.length, over: over.slice(0, 5), scroller: sc, doc: {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth}};
  });
  console.log(w, JSON.stringify(info).slice(0, 2200));
  await p.screenshot({path: `/downloads/br-live-${w}.png`});
  await p.close();
}
await b.close();
