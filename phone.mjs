import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 390, height: 1200}});
await p.goto(url, {waitUntil: 'networkidle'});
await p.waitForTimeout(2300);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1400);
const geo = await p.evaluate(() => {
  const br = document.querySelector('.ds-bracket');
  const cols = [...document.querySelectorAll('.ds-bracket-col')];
  const pair = document.querySelector('.ds-pair');
  const card = document.querySelector('.ds-match');
  const r = (n) => n ? Math.round(n.getBoundingClientRect().height) : null;
  const cs = (n) => n ? getComputedStyle(n) : null;
  return {
    board: r(br),
    colHeights: cols.map(r),
    colGap: cs(cols[0])?.rowGap,
    pairH: r(pair),
    pairGap: cs(pair)?.rowGap,
    cardH: r(card),
    cardPad: cs(card)?.padding,
    cardGap: cs(card)?.rowGap,
    locH: r(document.querySelector('.ds-loc')),
    noteH: r(document.querySelector('.ds-match-note')),
    rowH: r(document.querySelector('.ds-match-row')),
    finalY: (() => { const f = document.querySelector('.ds-match.is-final'); return f ? Math.round(f.getBoundingClientRect().y - br.getBoundingClientRect().y) : null; })(),
  };
});
console.log(JSON.stringify(geo));
await p.close();
await b.close();
