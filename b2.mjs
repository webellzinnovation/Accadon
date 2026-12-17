import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 console.log(w,'BANNER',(await p.$eval('#featured-score',n=>n.innerText.replace(/\n+/g,' | '))).slice(0,260));
 await p.screenshot({path:`/downloads/home-real-${w}.png`});
 await p.$eval('#featured-score',n=>n.click());
 await p.waitForTimeout(1500);
 const d=await p.$eval('dialog.app-dialog',n=>({open:n.hasAttribute('open'),text:n.innerText.replace(/\n+/g,' | ').slice(0,420)})).catch(e=>'NO DIALOG '+e.message.slice(0,60));
 console.log(w,'SHEET',JSON.stringify(d));
 await p.screenshot({path:`/downloads/home-real-sheet-${w}.png`});
 await p.close();
}
await b.close();
