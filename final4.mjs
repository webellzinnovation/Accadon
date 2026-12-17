import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[390, 1200], [768, 1200], [1280, 1200], [1920, 1200]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2300);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const g = await p.evaluate(() => {
    const gr = document.querySelector('.td-groups');
    const ch = document.querySelector('.grp');
    const sheetTop = document.querySelector('.pub-hero');
    const head = document.querySelector('.header') || document.querySelector('.tb-band');
    return {
      groupCols: gr ? getComputedStyle(gr).gridTemplateColumns : null,
      groupBox: ch ? Math.round(ch.getBoundingClientRect().width) : null,
      heroW: sheetTop ? Math.round(sheetTop.getBoundingClientRect().width) : null,
      heroX: sheetTop ? Math.round(sheetTop.getBoundingClientRect().x) : null,
      headerPad: head ? getComputedStyle(head).paddingLeft : null,
      proseMax: (() => { const pr = document.querySelector('.pub-panel p'); return pr ? getComputedStyle(pr).maxWidth : null; })(),
    };
  });
  await p.evaluate(() => document.querySelector('.td-groups')?.scrollIntoView({block: 'start'}));
  await p.waitForTimeout(500);
  await p.screenshot({path: `/downloads/w-groups-${w}.png`});
  await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) { sc.scrollLeft = sc.scrollWidth; sc.scrollIntoView({block: 'start'}); } });
  await p.waitForTimeout(600);
  const br = await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); return {boardW: sc.scrollWidth, frameW: sc.clientWidth, scroll: sc.scrollWidth - sc.clientWidth}; });
  await p.screenshot({path: `/downloads/w-bracket-${w}.png`});
  console.log(w, JSON.stringify({...g, bracket: br}));
  await p.close();
}
await b.close();
