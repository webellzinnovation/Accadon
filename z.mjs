import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 await p.screenshot({path:`/downloads/home-final2-${w}.png`});
 await p.$eval('#featured-score',n=>n.click());await p.waitForTimeout(1300);
 console.log(w,'SHEET',(await p.$eval('dialog.app-dialog',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'NONE')).slice(0,240));
 await p.screenshot({path:`/downloads/home-final2-sheet-${w}.png`});
 await p.close();
}
await b.close();
