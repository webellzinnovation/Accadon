import {chromium} from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 390, height: 1000}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005', {waitUntil: 'networkidle'});
await p.waitForTimeout(2200);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1200);
const out = await p.evaluate(() => {
  const br = document.querySelector('.ds-bracket');
  const s = getComputedStyle(br);
  const cols = [...document.querySelectorAll('.ds-bracket-col')];
  return {
    alignItems: s.alignItems,
    colAlignContent: cols.map(c => getComputedStyle(c).alignContent),
    colY: cols.map(c => Math.round(c.getBoundingClientRect().y - br.getBoundingClientRect().y)),
    finalY: (() => { const f = document.querySelector('.ds-match.is-final'); return f ? Math.round(f.getBoundingClientRect().y - br.getBoundingClientRect().y) : null; })(),
    boardH: Math.round(br.getBoundingClientRect().height),
  };
});
console.log(JSON.stringify(out));
await b.close();
