import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,90)));
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(3000);
 const words=await p.$$eval('.tournament-home *',ns=>ns.filter(n=>n.children.length===0&&/demo|fictional|sample|no live/i.test(n.textContent||'')).map(n=>(n.textContent||'').trim().slice(0,60)));
 console.log(w,'TOURNAMENT-AREA DEMO WORDS',JSON.stringify(words.slice(0,6)));
 console.log(w,'RIBBON',(await p.$eval('.live-ribbon',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,150));
 console.log(w,'BOARD LINE',(await p.$eval('.board-broadcast-bar',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,160));
 console.log(w,'BOARD CARDS',await p.$$eval('.home-event-grid article',ns=>ns.length).catch(()=>0));
 console.log(w,'CARD 1',(await p.$eval('.home-event-grid article',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'')).slice(0,220));
 console.log(w,'BANNER',(await p.$eval('#featured-score',n=>n.innerText.replace(/\n+/g,' | ')).catch(()=>'NO BANNER')).slice(0,200));
 console.log(w,'ERRORS',JSON.stringify(errs));
 await p.screenshot({path:`/downloads/home-v2-${w}.png`});
 await p.goto('https://accadon.onrender.com/tournaments',{waitUntil:'networkidle'});await p.waitForTimeout(1500);
 console.log(w,'DIR CARDS',await p.$$eval('.tour-list-card',ns=>ns.length).catch(()=>0));
 await p.close();
}
await b.close();
