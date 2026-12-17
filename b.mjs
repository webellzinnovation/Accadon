import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 const stage=await p.$eval('#featured-score',n=>n.innerText.replace(/\n+/g,' | ').slice(0,300)).catch(()=>'NO STAGE');
 const note=await p.$eval('.home-concept-note',n=>n.innerText.replace(/\n+/g,' ').slice(0,120)).catch(()=>'');
 console.log(w,'NOTE',note);console.log(w,'BANNER',stage);
 await p.screenshot({path:`/downloads/home-real-${w}.png`});
 await p.$eval('#featured-score',n=>n.click()).catch(()=>{});
 await p.waitForTimeout(1200);
 const dlg=await p.$eval('[role=dialog]',n=>n.innerText.replace(/\n+/g,' | ').slice(0,300)).catch(()=>'NO DIALOG');
 console.log(w,'SHEET',dlg);
 await p.screenshot({path:`/downloads/home-real-sheet-${w}.png`});
 await p.close();
}
await b.close();
