import {chromium} from 'playwright';
const URL = 'https://accadon.onrender.com/t/9438db62-2abd-4f08-abc4-fabaed3537b8';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const out = {};
try {
  const ctx = await b.newContext();
  for (const width of [1280, 390]) {
    const p = await ctx.newPage();
    await p.setViewportSize({width, height: width < 500 ? 844 : 900});
    await p.goto(URL, {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2500);
    out['title' + width] = await p.title();
    const tabs = await p.locator('[role=tab]').allTextContents();
    out['tabs' + width] = tabs;
    for (const t of tabs) {if (!/details/i.test(t)) {try {await p.getByRole('tab', {name: t}).first().click({timeout: 4000}); await p.waitForTimeout(1200); break} catch {}}}
    out['listRows' + width] = await p.locator('.wttx-match').count(); const done = (await p.locator('.wttx-match').count()) ? p.locator('.wttx-match').first() : p.locator('.ds-match.is-done').first();
    const any = p.locator('.ds-match--link').first();
    const card = (await done.count()) ? done : any;
    out['cards' + width] = await p.locator('.ds-match').count();
    if (await card.count()) {await card.click(); await p.waitForTimeout(1200);}
    out['w' + width] = await p.evaluate(() => {
      const g = s => document.querySelector(s);
      const rows = [...document.querySelectorAll('.msheet-row')];
      return {open: !!g('dialog.app-dialog'), newSheet: !!g('.msheet-eyebrow-t') || !!g('.msheet-eyebrow'),
        eyebrow: g('.msheet-eyebrow')?.textContent, title: g('.msheet-title')?.textContent,
        meta: g('.msheet-metaline')?.textContent, score: g('.msheet-gamescore')?.textContent,
        rows: rows.map(r => ({win: r.classList.contains('is-win'), bg: getComputedStyle(r).backgroundColor, txt: r.textContent.replace(/\s+/g, ' ').trim()})),
        cols: rows.map(r => [...r.querySelectorAll('.msheet-g')].map(c => Math.round(c.getBoundingClientRect().right))),
        scrollY: Math.round(scrollY)};
    });
    await p.screenshot({path: '/downloads/prod2-' + width + '.png'});
    await p.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {await b.close()}
