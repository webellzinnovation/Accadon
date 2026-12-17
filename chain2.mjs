import {chromium} from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 390, height: 1000}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005', {waitUntil: 'networkidle'});
await p.waitForTimeout(2200);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1300);
const out = await p.evaluate(() => {
  const f = document.querySelector('.ds-match.is-final');
  if (!f) return 'no final';
  const chain = [];
  let n = f;
  while (n && !n.classList.contains('ds-bracket')) {
    const r = n.getBoundingClientRect();
    const s = getComputedStyle(n);
    chain.push({cls: String(n.className).slice(0, 40), top: Math.round(r.top), h: Math.round(r.height), pos: s.position, alignSelf: s.alignSelf, alignContent: s.alignContent, gridRow: s.gridRow, transform: s.transform.slice(0, 30)});
    n = n.parentElement;
  }
  const br = document.querySelector('.ds-bracket').getBoundingClientRect();
  return {bracketTop: Math.round(br.top), chain};
});
console.log(JSON.stringify(out, null, 1).slice(0, 1600));
await b.close();
