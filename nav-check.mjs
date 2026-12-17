import {chromium} from 'playwright';
const SITE = 'https://accadon.onrender.com';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const out = {};
try {
  const ctx = await b.newContext();
  for (const width of [1280, 390]) {
    const p = await ctx.newPage();
    await p.setViewportSize({width, height: width < 500 ? 844 : 900});
    await p.goto(SITE + '/', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2000);
    const nav = await p.evaluate(() => [...document.querySelectorAll('.header nav a, .header nav button')].map(a => ({t: (a.textContent || '').trim().slice(0, 30), href: a.getAttribute('href'), tag: a.tagName})));
    out['nav' + width] = nav;
    const items = [];
    for (let i = 0; i < nav.length; i++) {
      const p2 = await ctx.newPage();
      await p2.setViewportSize({width, height: width < 500 ? 844 : 900});
      await p2.goto(SITE + '/', {waitUntil: 'networkidle', timeout: 60000});
      await p2.waitForTimeout(1500);
      const label = nav[i].t;
      const el = p2.locator('.header nav a, .header nav button').nth(i);
      let clicked = true;
      try {await el.click({timeout: 5000});} catch {clicked = false;}
      await p2.waitForTimeout(1800);
      items.push(await p2.evaluate(args => {
        const main = document.querySelector('main, #main, .pub-t, .tournament-home');
        const h = document.querySelector('h1, h2');
        return {label: args.label, clicked: args.clicked, url: location.href, scrollY: Math.round(scrollY),
          title: document.title, heading: h ? h.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : null,
          bodyLen: (main ? main.textContent : document.body.textContent || '').replace(/\s+/g, ' ').trim().length,
          sample: (main ? main.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 160)};
      }, {label, clicked}));
      await p2.close();
    }
    out['clicks' + width] = items;
    await p.close();
  }
  // the tournament page header too
  const p = await ctx.newPage();
  await p.setViewportSize({width: 1280, height: 900});
  await p.goto(SITE + '/t/9438db62-2abd-4f08-abc4-fabaed3537b8', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2000);
  out.tourNav = await p.evaluate(() => [...document.querySelectorAll('.header nav a, .header nav button, .pub-t-tabs [role=tab], .tour-detail-tabs [role=tab]')].map(a => ({t: (a.textContent || '').trim().slice(0, 30), href: a.getAttribute('href')})));
  await p.close();
  console.log(JSON.stringify(out, null, 1));
} finally {await b.close()}
