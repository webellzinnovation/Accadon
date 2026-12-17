import {chromium} from 'playwright';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const blue = 'rgb(' ;
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(url, {waitUntil: 'networkidle'});
  await p.waitForTimeout(2200);
  for (const el of await p.$$('button,[role=tab]')) {
    const t = (await el.innerText().catch(() => '')).trim();
    if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
  }
  await p.waitForTimeout(1400);

  // --- bracket: scroll to the end and read the final card
  const br = await p.evaluate(() => {
    const sc = document.querySelector('.ds-draw-scroll');
    if (!sc) return {none: true};
    sc.scrollLeft = sc.scrollWidth;
    const f = document.querySelector('.ds-match.is-final');
    const groups = document.querySelector('.td-groups');
    return {sw: sc.scrollWidth, cw: sc.clientWidth, scrollLeft: sc.scrollLeft,
      final: f ? {txt: (f.innerText || '').replace(/\n+/g, '|'), x: Math.round(f.getBoundingClientRect().x), w: Math.round(f.getBoundingClientRect().width)} : null,
      groups: groups ? {w: Math.round(groups.getBoundingClientRect().width), x: Math.round(groups.getBoundingClientRect().x)} : null};
  });
  await p.waitForTimeout(500);
  await p.screenshot({path: `/downloads/fix-bracket-${w}.png`});
  console.log(w, 'BRACKET', JSON.stringify(br).slice(0, 700));

  // --- groups view, then the matrix of group A, then open one cell
  const mx = await p.evaluate(async () => {
    const btn = document.querySelector('.grp-mxbtn');
    if (!btn) return {noButton: true};
    btn.click();
    await new Promise(r => setTimeout(r, 900));
    const dlg = document.querySelector('dialog.grp-dlg');
    if (!dlg) return {noDialog: true};
    const cells = [...dlg.querySelectorAll('.ds-mx-cell')];
    const info = {cells: cells.length, first: cells[0] ? cells[0].textContent : null, dlgSw: dlg.scrollWidth, dlgCw: dlg.clientWidth};
    if (cells[0]) cells[0].click();
    await new Promise(r => setTimeout(r, 1000));
    const sheets = [...document.querySelectorAll('dialog.app-dialog')].filter(d => d !== dlg && d.open);
    info.sheet = sheets.length ? sheets[sheets.length - 1].innerText.replace(/\n+/g, '|').slice(0, 260) : 'NO SHEET';
    return info;
  });
  await p.waitForTimeout(400);
  await p.screenshot({path: `/downloads/fix-matrix-${w}.png`});
  console.log(w, 'MATRIX', JSON.stringify(mx).slice(0, 900));

  // --- any blue left on screen
  const blues = await p.evaluate(() => {
    const out = new Set();
    for (const n of document.querySelectorAll('*')) {
      const s = getComputedStyle(n);
      for (const v of [s.color, s.backgroundColor, s.borderTopColor, s.outlineColor, s.boxShadow]) {
        const m = String(v).match(/rgba?\((\d+), (\d+), (\d+)/g) || [];
        for (const c of m) {
          const [r, g, bl] = c.replace(/[^0-9,]/g, '').split(',').map(Number);
          if (bl > 140 && bl > r + 45 && bl > g + 35) out.add(c + ' | ' + String(n.className).slice(0, 26));
        }
      }
    }
    return [...out].slice(0, 10);
  });
  console.log(w, 'BLUE', JSON.stringify(blues));
  await p.close();
}
await b.close();
