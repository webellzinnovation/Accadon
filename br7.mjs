import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 1280, height: 900}});
await p.goto(url, {waitUntil: 'networkidle'});
await p.waitForTimeout(2200);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1400);
const rows = await p.evaluate(() => {
  const br = document.querySelector('.ds-bracket');
  if (!br) return 'NO BRACKET';
  return [...br.querySelectorAll('a, .ds-match, .ds-tcard')].map(n => {
    const s = getComputedStyle(n);
    return {cls: String(n.className).slice(0, 40), t: (n.innerText || '').replace(/\n+/g, '|').slice(0, 30), outline: s.outline, outlineOffset: s.outlineOffset, shadow: s.boxShadow.slice(0, 60), border: s.borderColor};
  }).filter(r => (r.outline && !/none/.test(r.outline)) || (r.shadow && !/none/.test(r.shadow)));
});
console.log(JSON.stringify(rows, null, 1).slice(0, 1800));
await b.close();
