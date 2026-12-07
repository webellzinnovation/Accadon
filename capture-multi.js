const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto('http://127.0.0.1:8899/wizard-v2.html', { waitUntil: 'domcontentloaded' });
  await p.click('#openWiz'); await p.waitForTimeout(1200);
  await p.click('.etype:nth-child(2)'); await p.click('.etype:nth-child(3)'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/accadon-dev/artifacts/wizard/after-step1-multi-390.png' });
  for (let i = 0; i < 3; i++) { await p.click('#next'); await p.waitForTimeout(600); }
  await p.click('#preGroups .pregroup:nth-child(2) .pchip:first-child').catch(()=>{});
  await p.waitForTimeout(400);
  await p.screenshot({ path: '/tmp/accadon-dev/artifacts/wizard/after-step4-multi-390.png' });
  await browser.close(); console.log('captured multi');
})().catch(e => { console.error(e); process.exit(1); });
