import {chromium} from 'playwright';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
try {
  const p = await (await b.newContext()).newPage();
  await p.setViewportSize({width: 1280, height: 900});
  await p.goto('https://accadon.onrender.com/tournaments', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  const info = await p.evaluate(() => ({
    links: [...document.querySelectorAll('a')].map(a => ({t: (a.textContent || '').trim().slice(0, 36), href: a.getAttribute('href')})).filter(x => x.href),
    headings: [...document.querySelectorAll('h2')].map(h => h.textContent.trim().slice(0, 40)),
    count: (document.querySelector('[role=status]')?.textContent || '').slice(0, 80),
  }));
  console.log(JSON.stringify(info, null, 1));
} finally {await b.close()}
