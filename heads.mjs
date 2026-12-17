import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const geo = await p.evaluate(() => {
    const heads = [...document.querySelectorAll('.td-colhead')].map(n => ({t: n.textContent.trim(), x: Math.round(n.getBoundingClientRect().x), y: Math.round(n.getBoundingClientRect().y), w: Math.round(n.getBoundingClientRect().width)}));
    const cols = [...document.querySelectorAll('.ds-bracket-col')].map(c => Math.round(c.getBoundingClientRect().x));
    const fin = document.querySelector('.ds-match.is-final');
    const groups = document.querySelector('.td-groups');
    const gcols = groups ? getComputedStyle(groups).gridTemplateColumns : null;
    return {heads, cols, finalX: fin ? Math.round(fin.getBoundingClientRect().x) : null, gcols, headRows: [...new Set(heads.map(x => x.y))].length};
  });
  // scroll the board to the end and shoot
  await p.evaluate(() => { const sc = document.querySelector('.ds-draw-scroll'); if (sc) { sc.scrollLeft = sc.scrollWidth; sc.scrollIntoView({block: 'center'}); } });
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const heads = [...document.querySelectorAll('.td-colhead')].map(n => ({t: n.textContent.trim(), x: Math.round(n.getBoundingClientRect().x)}));
    const fin = document.querySelector('.ds-match.is-final');
    return {heads, finalX: fin ? Math.round(fin.getBoundingClientRect().x) : null};
  });
  await p.screenshot({path: `/downloads/heads-${w}.png`});
  console.log(w, 'AT START', JSON.stringify(geo));
  console.log(w, 'SCROLLED', JSON.stringify(after));
  await p.close();
}
await b.close();
