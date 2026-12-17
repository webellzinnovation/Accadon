import {chromium} from 'playwright';
const b=await chromium.launch();
const routes=['/','/tournaments','/t/37733773-963d-4f52-99dc-29bcb0cea005'];
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 for(const r of routes){
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,80)));
  const res=await p.goto('https://accadon.onrender.com'+r,{waitUntil:'networkidle'});
  await p.waitForTimeout(2200);
  const words=await p.$$eval('body *',ns=>ns.filter(n=>n.children.length===0&&/fictional|no live connection/i.test(n.textContent||'')).length);
  const demoSlug=await p.$$eval('a[href*="city-circuit"],a[href*="two-category"]',ns=>ns.length);
  console.log(w,r,'status',res.status(),'fiction',words,'demoLinks',demoSlug,'errors',JSON.stringify(errs));
 }
 await p.screenshot({path:`/downloads/final-night-${w}.png`});
 await p.close();
}
await b.close();
