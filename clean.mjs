import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 1280, height: 1300}});
await p.goto(url, {waitUntil: 'networkidle'});
await p.waitForTimeout(2400);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1400);
const out = await p.evaluate(() => {
  const sc = document.querySelector('.ds-draw-scroll');
  sc.scrollLeft = sc.scrollWidth;
  sc.scrollIntoView({block: 'start'});
  const cards = [...document.querySelectorAll('.ds-match')];
  const withWords = cards.filter(c => /Date and court not set/.test(c.innerText)).length;
  const notes = cards.slice(0, 3).map(c => (c.querySelector('.ds-match-note') || {}).innerText || '');
  return {cards: cards.length, withWords, notes};
});
await p.waitForTimeout(600);
await p.screenshot({path: '/downloads/cards-clean-1280.png'});
console.log(JSON.stringify(out));
await p.close();
await b.close();
