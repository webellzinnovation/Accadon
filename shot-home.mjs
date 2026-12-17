import {chromium} from 'playwright';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
try {
  const ctx = await b.newContext();
  for (const width of [1280, 390]) {
    const p = await ctx.newPage();
    await p.setViewportSize({width, height: width < 500 ? 844 : 900});
    await p.goto('https://accadon.onrender.com/', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(1800);
    await p.getByText(/match\s*cent(re|er)/i).first().click();
    await p.waitForTimeout(1200);
    await p.screenshot({path: '/downloads/home-sheet-' + width + '.png'});
    await p.close();
  }
} finally {await b.close()}
