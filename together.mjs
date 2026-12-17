import {chromium} from 'playwright';
const url = 'https://accadon.render.com/t/37733773-963d-4f52-99dc-29bcb0cea005'.replace('accadon.render.com', 'accadon.onrender.com');
const b = await chromium.launch();
for (const [w, h] of [[1280, 1300], [390, 1300]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const info = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    sc.scrollLeft = sc.scrollWidth;
    sc.scrollIntoView({block: 'start'});
    const heads = [...document.querySelectorAll('.td-colhead')].map(n => ({t: n.textContent.trim(), x: Math.round(n.getBoundingClientRect().x)}));
    const fin = document.querySelector('.ds-match.is-final');
    return {heads, finalX: fin ? Math.round(fin.getBoundingClientRect().x) : null, finalY: fin ? Math.round(fin.getBoundingClientRect().y) : null};
  });
  await p.waitForTimeout(700);
  await p.screenshot({path: `/downloads/together-${w}.png`});
  console.log(w, JSON.stringify(info));
  await p.close();
}
await b.close();
