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
const out=await page.evaluate(()=>{
  const hits=[];let total=0;
  const walk=(rules,ctx)=>{for(const r of rules){total++;if(r.cssRules&&!r.selectorText){walk(r.cssRules,ctx+'@'+(r.conditionText||r.name||''));}else if(r.selectorText&&r.selectorText.includes('tour-page-hero')){hits.push({sel:r.selectorText,ctx,css:r.style.cssText.slice(0,120)});}}};
  for(const s of document.styleSheets){try{walk(s.cssRules,'')}catch(e){hits.push({err:String(e)})}}
  const hero=document.querySelector('.tour-page-hero');
  return {total,hits:hits.slice(0,8),heroOuter:hero?.outerHTML.slice(0,200),heroParent:hero?.parentElement?.className};
});
console.log(JSON.stringify(out,null,1));
await b.close();
