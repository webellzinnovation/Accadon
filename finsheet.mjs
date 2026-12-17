import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
for (const [w, h] of [[1280, 1300], [390, 1300]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2500);
  const words = await p.evaluate(() => (document.body.innerText.match(/Date and court not set/g) || []).length);
  console.log(w, 'words on the details view:', words);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);
  const sheet = await p.evaluate(async () => {
    const sc = document.querySelector('.ds-draw-scroll');
    sc.scrollLeft = sc.scrollWidth;
    const fin = document.querySelector('.ds-match.is-final');
    if (fin) fin.click();
    await new Promise(r => setTimeout(r, 1200));
    const d = [...document.querySelectorAll('dialog.app-dialog')].find(x => x.open);
    return d ? d.innerText.replace(/\n+/g, ' | ').slice(0, 320) : 'NO SHEET';
  });
  console.log(w, 'FINAL SHEET', JSON.stringify(sheet));
  await p.waitForTimeout(500);
  await p.screenshot({path: `/downloads/final-sheet-${w}.png`});
  await p.close();
}
await b.close();
