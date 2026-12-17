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
  await p.waitForTimeout(1200);
  const chain = await p.evaluate(() => {
    const out = [];
    let n = document.querySelector('.ds-draw-scroll');
    while (n && n !== document.body) {
      const r = n.getBoundingClientRect(); const cs = getComputedStyle(n);
      out.push({tag: n.tagName, cls: String(n.className).slice(0, 34), w: Math.round(r.width), x: Math.round(r.x), widthCss: cs.width, maxW: cs.maxWidth, ox: cs.overflowX});
      n = n.parentElement;
    }
    const heads = document.querySelector('.td-heads');
    const hb = heads ? {cls: String(heads.className), w: Math.round(heads.getBoundingClientRect().width), x: Math.round(heads.getBoundingClientRect().x), parent: String(heads.parentElement.className).slice(0, 30)} : null;
    return {chain: out, heads: hb};
  });
  console.log(w, JSON.stringify(chain).slice(0, 1200));
  await p.close();
}
await b.close();
