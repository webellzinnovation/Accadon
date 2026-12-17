import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(3000);
 const words=await p.$$eval('*',ns=>ns.filter(n=>n.children.length===0&&/demo|fictional|sample|no live/i.test(n.textContent||'')).map(n=>(n.textContent||'').trim().slice(0,70)));
 console.log(w,'DEMO WORDS',JSON.stringify(words.slice(0,8)));
 console.log(w,'RIBBON',(await p.$eval('.live-ribbon',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,200));
 console.log(w,'BOARD',(await p.$eval('#event-board .hub-heading',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,200));
 console.log(w,'BANNER',(await p.$eval('#featured-score',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,230));
 await p.screenshot({path:`/downloads/home-done-${w}.png`});
 await p.$eval('#featured-score',n=>n.click());await p.waitForTimeout(1400);
 console.log(w,'SHEET',(await p.$eval('dialog.app-dialog',n=>n.innerText.replace(/\n+/g,' | ')).catch(e=>'NO DIALOG')).slice(0,330));
 await p.screenshot({path:`/downloads/home-done-sheet-${w}.png`});
 await p.close();
}
await b.close();
