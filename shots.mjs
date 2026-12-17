import {chromium} from 'playwright';
const base='http://localhost:3001';
const out='/downloads';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});

async function login(page){
  await page.goto(base+'/#/partner',{waitUntil:'networkidle'});
  await page.waitForSelector('input[name=email]',{timeout:20000});
  await page.fill('input[name=email]','tournaments@smashcrafters.test');
  await page.fill('input[name=password]','PreviewDemo2026!');
  await page.click('.live-form-card button.button.primary');
  await page.waitForSelector('.live-shell, .live-record-grid',{timeout:25000});
  await page.waitForTimeout(1500);
}

async function run(width,height,tag){
  const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:1});
  const page=await ctx.newPage();
  page.on('pageerror',e=>console.log(tag,'pageerror',e.message));
  await login(page);
  await page.goto(base+'/#/app?tab=tournaments',{waitUntil:'networkidle'});
  await page.reload({waitUntil:'networkidle'});
  await page.waitForSelector('.live-record-grid',{timeout:25000});
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/kit-${tag}-tournaments.png`,fullPage:true});

  await page.goto(base+'/#/app?tab=seasons',{waitUntil:'networkidle'});
  await page.reload({waitUntil:'networkidle'});
  await page.waitForSelector('.live-record-grid',{timeout:25000});
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/kit-${tag}-seasons.png`,fullPage:true});
  const facts1=await page.evaluate(()=>({design:document.documentElement.getAttribute('data-design'),headingTop:(()=>{const h=document.querySelector('.live-page-heading');return h?Math.round(h.getBoundingClientRect().top+scrollY):null})(),cards:document.querySelectorAll('.live-record').length}));

  await page.locator('.live-record-actions .live-secondary').first().click();
  await page.waitForSelector('.ds-gs-row, .tour-ws-empty',{timeout:25000});
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/kit-${tag}-season-detail.png`,fullPage:true});
  const facts2=await page.evaluate(()=>({design:document.documentElement.getAttribute('data-design'),rows:[...document.querySelectorAll('.ds-gs-row')].slice(0,3).map(r=>r.textContent),hero:document.querySelector('.tph-hero strong')?.textContent,chips:[...document.querySelectorAll('.tour-ws-cats .ui-chip')].map(c=>c.textContent).slice(0,3),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}));
  console.log(tag,JSON.stringify({facts1,facts2}));
  await ctx.close();
}
await run(1280,900,'1280');
await run(390,844,'390');
await b.close();
