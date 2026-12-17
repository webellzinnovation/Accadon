import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 390, height: 1000}});
await p.goto(url, {waitUntil: 'networkidle'});
await p.waitForTimeout(2300);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1500);
await p.evaluate(() => document.querySelector('.br-panel')?.scrollIntoView({block: 'start'}));
await p.waitForTimeout(600);
await p.screenshot({path: '/downloads/p390-start.png'});
await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) sc.scrollLeft = sc.scrollWidth; });
await p.waitForTimeout(600);
await p.screenshot({path: '/downloads/p390-final.png'});
const info = await p.evaluate(() => {
  const panel = document.querySelector('.br-panel').getBoundingClientRect();
  const fin = document.querySelector('.ds-match.is-final')?.getBoundingClientRect();
  const head = [...document.querySelectorAll('.td-colhead')].find(n => /final/i.test(n.textContent))?.getBoundingClientRect();
  return {panelH: Math.round(panel.height), finalTop: fin ? Math.round(fin.top - panel.top) : null, finalHeadTop: head ? Math.round(head.top - panel.top) : null};
});
console.log(JSON.stringify(info));
await p.close();
await b.close();
