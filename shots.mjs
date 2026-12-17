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
  // page-scroll the bracket into view, then scroll the board to its end
  await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (sc) { sc.scrollLeft = sc.scrollWidth; sc.scrollIntoView({block: 'center'}); }
  });
  await p.waitForTimeout(900);
  await p.screenshot({path: `/downloads/shot-bracket-${w}.png`});
  // the matrix of Group A, then one cell open
  await p.evaluate(async () => {
    document.querySelector('.grp-mxbtn')?.scrollIntoView({block: 'center'});
  });
  await p.waitForTimeout(600);
  await p.evaluate(async () => {
    const btn = document.querySelector('.grp-mxbtn');
    if (btn) btn.click();
    await new Promise(r => setTimeout(r, 800));
    const cell = document.querySelector('dialog.grp-dlg .ds-mx-cell');
    if (cell) cell.click();
    await new Promise(r => setTimeout(r, 900));
  });
  await p.waitForTimeout(700);
  await p.screenshot({path: `/downloads/shot-matrix-${w}.png`});
  console.log(w, 'shots done');
  await p.close();
}
await b.close();
