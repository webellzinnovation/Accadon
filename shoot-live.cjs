const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const cookie = fs.readFileSync('/tmp/live-cookie.txt', 'utf8').trim();
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const w of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    await ctx.addCookies([{ name: 'accadon_session', value: cookie, domain: 'accadon.onrender.com', path: '/' }]);
    const p = await ctx.newPage();
    await p.goto('https://accadon.onrender.com/', { waitUntil: 'networkidle', timeout: 90000 });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `/downloads/live-landing-${w}.png`, fullPage: false });
    await p.goto('https://accadon.onrender.com/superadmin', { waitUntil: 'networkidle', timeout: 90000 });
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `/downloads/live-console-${w}.png`, fullPage: false });
    await ctx.close();
  }
  await browser.close();
  console.log('done');
})().catch(e => { console.error(e.message); process.exit(1); });
