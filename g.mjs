import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 console.log(w,'CARD 1',(await p.$eval('.home-event-grid article',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,220));
 const sw=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
 console.log(w,'OVERFLOW',JSON.stringify(sw));
 await p.$eval('#event-board',n=>n.scrollIntoView({block:'start'}));await p.waitForTimeout(700);
 await p.screenshot({path:`/downloads/board-${w}.png`});
 await p.close();
}
await b.close();
