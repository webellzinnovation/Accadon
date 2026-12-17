import {chromium} from 'playwright';
const SITE = 'https://accadon.onrender.com';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const out = {};
try {
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  await p.setViewportSize({width: 1280, height: 900});
  await p.goto(SITE + '/tournaments', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  const links = await p.evaluate(() => [...document.querySelectorAll('a[href*="/t/"]')].map(a => ({href: a.getAttribute('href'), text: (a.closest('article')?.querySelector('h2')?.textContent || '').trim()})));
  out.cards = links;
  const ids = [...new Set(links.map(l => (l.href || '').split('/t/')[1]).filter(Boolean))];
  out.ids = ids;
  await p.close();
  const results = [];
  for (const id of ids.slice(0, 8)) {
    const q = await ctx.newPage();
    await q.setViewportSize({width: 1280, height: 900});
    await q.goto(SITE + '/t/' + id, {waitUntil: 'networkidle', timeout: 60000});
    await q.waitForTimeout(2200);
    const head = await q.evaluate(() => ({name: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40), organiser: (document.body.textContent || '').match(/BY ([A-Z0-9 &.'-]{3,40})/)?.[1] || null}));
    const tabs = await q.locator('[role=tab]').allTextContents();
    const row = {id, name: head.name, organiser: head.organiser, tabs, perTab: {}};
    for (const t of tabs) {
      if (/details/i.test(t)) continue;
      try {await q.getByRole('tab', {name: t}).first().click({timeout: 4000}); await q.waitForTimeout(1000);} catch {}
      const counts = await q.evaluate(() => ({drawCards: document.querySelectorAll('.ds-match').length, listRows: document.querySelectorAll('.wttx-match').length, tables: document.querySelectorAll('table').length, empty: (document.querySelector('.live-empty, .pub-t-note')?.textContent || '').slice(0, 60)}));
      let sheet = null;
      const card = q.locator('.ds-match--link, .wttx-match').first();
      if (await card.count()) {
        await card.click(); await q.waitForTimeout(900);
        sheet = await q.evaluate(() => ({open: !!document.querySelector('dialog.app-dialog'), title: document.querySelector('.msheet-title')?.textContent, rows: document.querySelectorAll('.msheet-row').length, cols: [...document.querySelectorAll('.msheet-row')].map(r => [...r.querySelectorAll('.msheet-g')].map(c => Math.round(c.getBoundingClientRect().right)))}));
        await q.keyboard.press('Escape'); await q.waitForTimeout(400);
      }
      row.perTab[t] = {...counts, sheet};
    }
    results.push(row);
    await q.close();
  }
  out.tournaments = results;
  console.log(JSON.stringify(out, null, 1));
} finally {await b.close()}
