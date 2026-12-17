import {chromium} from 'playwright';
const SITE = 'https://accadon.onrender.com';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const out = {};
try {
  const ctx = await b.newContext();
  for (const width of [1280, 390]) {
    const p = await ctx.newPage();
    await p.setViewportSize({width, height: width < 500 ? 844 : 900});
    for (const path of ['/', '/tournaments', '/t/9438db62-2abd-4f08-abc4-fabaed3537b8']) {
      await p.goto(SITE + path, {waitUntil: 'networkidle', timeout: 60000});
      await p.waitForTimeout(1800);
      const found = await p.evaluate(() => {
        const hits = [];
        for (const el of document.querySelectorAll('*')) {
          const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent || '').join(' ').trim();
          if (/match\s*cent(re|er)/i.test(own)) {
            const a = el.closest('a,button');
            hits.push({text: own.slice(0, 40), tag: el.tagName, cls: (el.className || '').toString().slice(0, 50), inTag: a ? a.tagName : null, inHref: a ? a.getAttribute('href') : null, inCls: a ? (a.className || '').toString().slice(0, 50) : null});
          }
        }
        return hits.slice(0, 8);
      });
      out[path + '@' + width] = found;
      // press the first one that sits in something clickable
      if (found.length) {
        const before = await p.evaluate(() => ({y: Math.round(scrollY), h: document.querySelectorAll('.msheet-row').length}));
        const el = p.getByText(/match\s*cent(re|er)/i).first();
        let clicked = true;
        try {await el.click({timeout: 5000});} catch {clicked = false;}
        await p.waitForTimeout(1200);
        out['press' + path + '@' + width] = await p.evaluate(args => ({clicked: args.clicked, sheet: !!document.querySelector('dialog.app-dialog'), rows: document.querySelectorAll('.msheet-row').length, scrollY: Math.round(scrollY), before: args.before}), {clicked, before});
      }
    }
    await p.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {await b.close()}
