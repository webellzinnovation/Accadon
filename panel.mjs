import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[390, 1200], [1280, 1200], [1920, 1200]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2300);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const geo = await p.evaluate(() => {
    const panel = document.querySelector('.br-panel');
    const sc = document.querySelector('.ds-draw-scroll');
    const grp = document.querySelector('.grp');
    const heads = [...document.querySelectorAll('.td-colhead')].map(n => Math.round(n.getBoundingClientRect().x));
    const cols = [...document.querySelectorAll('.ds-bracket-col')].map(c => Math.round(c.getBoundingClientRect().x));
    const cs = panel ? getComputedStyle(panel) : null;
    const gs = grp ? getComputedStyle(grp) : null;
    return {
      panel: panel ? {w: Math.round(panel.getBoundingClientRect().width), x: Math.round(panel.getBoundingClientRect().x), radius: cs.borderRadius, border: cs.borderColor, bg: cs.backgroundColor} : null,
      groupSurface: gs ? {radius: gs.borderRadius, border: gs.borderColor, bg: gs.backgroundColor} : null,
      scroll: sc ? {boardW: sc.scrollWidth, frameW: sc.clientWidth, dist: sc.scrollWidth - sc.clientWidth} : null,
      alignHeadsCols: JSON.stringify(heads) === JSON.stringify(cols),
      doc: {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth},
    };
  });
  await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) { sc.scrollLeft = sc.scrollWidth; } document.querySelector('.br-panel')?.scrollIntoView({block: 'start'}); });
  await p.waitForTimeout(700);
  await p.screenshot({path: `/downloads/panel-${w}.png`});
  console.log(w, JSON.stringify(geo));
  await p.close();
}
await b.close();
