import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h, tag] of [[1900, 1000, "board-wide-1280"], [1900, 1000, "board-wide-390"]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const box = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (!sc) return null;
    sc.style.overflow = 'visible';
    sc.style.width = 'max-content';
    sc.style.maxWidth = 'none';
    const r = sc.getBoundingClientRect();
    return {x: Math.max(0, Math.round(r.x)), y: Math.round(r.y + window.scrollY), width: Math.round(r.width), height: Math.round(r.height)};
  });
  if (box) {
    await p.screenshot({path: `/downloads/${tag}.png`, fullPage: true, clip: {x: box.x, y: box.y, width: Math.min(box.width, w), height: box.height}});
    console.log(tag, JSON.stringify(box));
  }
  await p.close();
}
await b.close();
