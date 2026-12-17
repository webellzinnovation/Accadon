import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2500);
  // header pixel + header element colours
  const head = await p.evaluate(() => {
    const el = document.querySelector('.tb-band') || document.querySelector('.header');
    const cs = el ? getComputedStyle(el) : null;
    return el ? {cls: el.className, bg: cs.backgroundColor, border: cs.borderBottomColor, rect: el.getBoundingClientRect().toJSON()} : null;
  });
  await p.screenshot({path: `/downloads/hdr-${w}.png`, clip: {x: 0, y: 0, width: w, height: Math.min(90, h)}});
  // open the category bracket
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const br = await p.evaluate(() => {
    const box = document.querySelector('.ds-draw-scroll');
    const bracket = document.querySelector('.ds-bracket');
    if (!bracket) return {none: true};
    const cards = [...bracket.querySelectorAll('.ds-match')].map(a => {
      const r = a.getBoundingClientRect(); const s = getComputedStyle(a);
      return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), border: s.borderColor, outline: s.outlineColor, bg: s.backgroundColor};
    });
    const over = [];
    for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i], c = cards[j];
      const ix = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x);
      const iy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (ix > 1 && iy > 1) over.push([i, j, ix, iy]);
    }
    const cols = [...bracket.querySelectorAll('.ds-bracket-col')].map(c => {const r = c.getBoundingClientRect(); return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), display: getComputedStyle(c).display};});
    const wires = document.querySelector('.ds-wires');
    return {
      cardCount: cards.length,
      card0: cards[0], cardLast: cards[cards.length - 1],
      rowYs: [...new Set(cards.map(c => c.y))].length,
      cols, overlaps: over.slice(0, 4),
      scroller: box ? {cls: String(box.className).slice(0, 30), sw: box.scrollWidth, cw: box.clientWidth, ox: getComputedStyle(box).overflowX} : null,
      wires: wires ? {w: Math.round(wires.getBoundingClientRect().width), paths: wires.querySelectorAll('path').length} : null,
      doc: {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth},
    };
  });
  console.log(w, 'HEADER', JSON.stringify(head));
  console.log(w, 'BRACKET', JSON.stringify(br).slice(0, 1400));
  await p.screenshot({path: `/downloads/br-new-${w}.png`});
  await p.close();
}
await b.close();
