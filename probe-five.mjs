import {chromium} from 'playwright';
const SITE = 'https://accadon.onrender.com';
const list = await (await fetch(SITE + '/api/live/public/tournaments')).json();
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const out = {count: (list.tournaments || []).length, rows: []};
try {
  const ctx = await b.newContext();
  for (const t of (list.tournaments || []).slice(0, 6)) {
    const p = await ctx.newPage();
    await p.setViewportSize({width: 1280, height: 900});
    await p.goto(SITE + '/t/' + t.id, {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(1800);
    const row = {name: t.name, id: t.id, organiser: t.organizer_name, entries: t.entries, status: t.status, tabs: [], tabsSeen: {}};
    row.tabs = await p.locator('[role=tab]').allTextContents();
    for (const tab of row.tabs) {
      if (/details/i.test(tab)) continue;
      try {await p.getByRole('tab', {name: tab}).first().click({timeout: 4000}); await p.waitForTimeout(900);} catch {}
      const counts = await p.evaluate(() => ({
        drawCards: document.querySelectorAll('.ds-match').length,
        listRows: document.querySelectorAll('.wttx-match').length,
        tables: document.querySelectorAll('table').length,
        note: (document.querySelector('.live-empty')?.textContent || '').slice(0, 70),
        champion: (document.querySelector('.live-success')?.textContent || '').slice(0, 60),
      }));
      let sheet = null;
      const card = p.locator('.ds-match--link, .wttx-match').first();
      if (await card.count()) {
        await card.click(); await p.waitForTimeout(800);
        sheet = await p.evaluate(() => ({open: !!document.querySelector('dialog.app-dialog'), title: document.querySelector('.msheet-title')?.textContent?.slice(0, 40), rows: document.querySelectorAll('.msheet-row').length, games: document.querySelectorAll('.msheet-g').length, tinted: !!document.querySelector('.msheet-row.is-win')}));
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      }
      row.tabsSeen[tab] = {...counts, sheet};
    }
    out.rows.push(row);
    await p.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {await b.close()}
