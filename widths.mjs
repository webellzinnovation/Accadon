import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[390, 1400], [768, 1400], [1280, 1400], [1920, 1400]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2300);
  const geo = await p.evaluate(() => {
    const main = document.querySelector('main.simple-page');
    const panel = document.querySelector('.pub-panel');
    const groups = document.querySelector('.td-groups');
    const head = document.querySelector('.header') || document.querySelector('.tb-band');
    const cs = main ? getComputedStyle(main) : null;
    const gcs = groups ? getComputedStyle(groups) : null;
    return {
      main: main ? {w: Math.round(main.getBoundingClientRect().width), x: Math.round(main.getBoundingClientRect().x), padL: cs.paddingLeft, padR: cs.paddingRight, maxW: cs.maxWidth} : null,
      panelW: panel ? Math.round(panel.getBoundingClientRect().width) : null,
      groupsCols: gcs ? gcs.gridTemplateColumns : null,
      headerW: head ? Math.round(head.getBoundingClientRect().width) : null,
      doc: {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth},
    };
  });
  // open the bracket and measure the scroll distance it now needs
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const br = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (!sc) return null;
    return {boardW: sc.scrollWidth, frameW: sc.clientWidth, scroll: sc.scrollWidth - sc.clientWidth};
  });
  await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) { sc.scrollLeft = sc.scrollWidth; sc.scrollIntoView({block: 'start'}); } });
  await p.waitForTimeout(600);
  await p.screenshot({path: `/downloads/full-${w}.png`});
  console.log(w, JSON.stringify({...geo, bracket: br}));
  await p.close();
}
await b.close();
