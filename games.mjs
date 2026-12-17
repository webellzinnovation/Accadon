import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 1300], [390, 1300]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    sc.scrollLeft = sc.scrollWidth;
    sc.scrollIntoView({block: 'start'});
    const fin = document.querySelector('.ds-match.is-final');
    const rows = fin ? [...fin.querySelectorAll('.ds-match-row')].map(r => r.innerText.replace(/\n+/g, '|')) : [];
    const pts = (document.body.innerText.match(/\bpts\b/g) || []).length;
    const schedWords = [...document.querySelectorAll('.wttx-meta span')].slice(0, 3).map(n => n.textContent);
    return {finalRows: rows, ptsCount: pts, schedWords};
  });
  await p.waitForTimeout(700);
  await p.screenshot({path: `/downloads/games-${w}.png`});
  console.log(w, JSON.stringify(info).slice(0, 500));
  await p.close();
}
await b.close();
