import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h, tag] of [[1600, 1000, 'wide-1280'], [1300, 900, 'wide-390']]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const info = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (!sc) return 'none';
    sc.style.overflow = 'visible';
    sc.style.width = 'max-content';
    sc.style.maxWidth = 'none';
    const r = sc.getBoundingClientRect();
    const heads = [...document.querySelectorAll('.td-colhead')].map(n => ({t: n.textContent.trim(), x: Math.round(n.getBoundingClientRect().x - r.x)}));
    const fin = document.querySelector('.ds-match.is-final');
    return {boardW: Math.round(r.width), heads, finalX: fin ? Math.round(fin.getBoundingClientRect().x - r.x) : null};
  });
  const el = await p.$('.ds-draw-scroll');
  if (el) await el.screenshot({path: `/downloads/${tag}.png`});
  console.log(tag, JSON.stringify(info));
  await p.close();
}
await b.close();
