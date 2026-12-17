import {chromium} from 'playwright';
const base='http://localhost:3001';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:1280,height:900}});
const page=await ctx.newPage();
await page.goto(base+'/#/partner',{waitUntil:'networkidle'});
await page.fill('input[name=email]','tournaments@smashcrafters.test');
await page.fill('input[name=password]','PreviewDemo2026!');
await page.click('.live-form-card button.button.primary');
await page.waitForSelector('.live-shell',{timeout:25000});
await page.goto(base+'/#/app?tab=seasons',{waitUntil:'networkidle'});
await page.reload({waitUntil:'networkidle'});
await page.waitForSelector('.live-record-grid');
await page.locator('.live-record-actions .live-secondary').first().click();
await page.waitForSelector('.ds-gs-row',{timeout:20000});
const info=await page.evaluate(()=>{
  const hero=document.querySelector('.tour-page-hero');
  const cs=hero?getComputedStyle(hero):null;
  const root=getComputedStyle(document.documentElement);
  return {
    urXl: root.getPropertyValue('--ur-xl').trim(),
    urBlack: root.getPropertyValue('--ur-black').trim(),
    heroDisplay: cs?.display, heroCols: cs?.gridTemplateColumns, heroBorder: cs?.borderTopWidth, heroBg: cs?.backgroundColor,
    sheets:[...document.styleSheets].map(s=>s.href||'(inline)').filter(h=>/app-theme|roam-theme|public-draw/.test(h)),
    main: document.querySelector('.live-main')?.className,
    crumbs: !!document.querySelector('.tour-page-crumbs'),
  };
});
console.log(JSON.stringify(info,null,1));
await b.close();
