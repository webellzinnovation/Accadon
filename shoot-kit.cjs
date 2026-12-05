const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const[name,w,h]of[['1440',1440,1000],['390',390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('file:///tmp/accadon-dev/public/ui-kit.html');await p.waitForTimeout(400);
 await p.screenshot({path:'/tmp/kit-'+name+'-top.png'});
 await p.screenshot({path:'/tmp/kit-'+name+'-full.png',fullPage:true});
 // interactions
 await p.click('#dd1 .dd-btn');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/kit-'+name+'-dropdown.png'});
 await p.click('body',{position:{x:5,y:5}});
 await p.click('#dp1 .dp-btn');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/kit-'+name+'-datepicker.png'});
 await p.click('body',{position:{x:5,y:5}});
 await p.click('#openModal');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/kit-'+name+'-modal.png'});
 await p.keyboard.press('Escape');
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 console.log(name,'overflow:',overflow);await p.close();}
await b.close();console.log('done')})().catch(e=>{console.error(e);process.exit(1)})
