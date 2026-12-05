const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const[name,w,h]of[['1440',1440,1000],['390',390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('https://webellzinnovation.github.io/Accadon/ui-kit.html',{waitUntil:'networkidle'});
 const title=await p.title();
 await p.click('#dd1 .dd-btn');const ddOpen=await p.$eval('#dd1',e=>e.classList.contains('open'));
 await p.click('#dd1 .dd-menu button[data-v="Cricket"]');const ddVal=await p.$eval('#dd1 .dd-val',e=>e.textContent);
 await p.click('#dp1 .dp-btn');await p.waitForTimeout(100);const days=await p.$$eval('#dp1 .dp-day',es=>es.length);
 await p.click('#dp1 .dp-day[data-d="15"]');const dpVal=await p.$eval('#dp1 .dp-val',e=>e.textContent);
 await p.click('#openModal');const modalOpen=await p.$eval('#scrim',e=>e.classList.contains('open'));
 await p.keyboard.press('Escape');
 await p.click('#tabs1 button:nth-child(2)');const tabTxt=await p.$eval('#tabpanel1',e=>e.textContent);
 const icons=await p.$$eval('.iconcell',es=>es.length);
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 console.log(name,'| title:',title,'| dropdown:',ddOpen,ddVal,'| datepicker days:',days,'picked:',dpVal,'| modal:',modalOpen,'| tab:',tabTxt.slice(0,30),'| icons:',icons,'| no-x-overflow:',sw,'| js-errors:',errs.length);
 await p.screenshot({path:'/tmp/kit-live-'+name+'.png',fullPage:true});await p.close();}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
