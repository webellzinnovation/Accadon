import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 console.log(w,'CARDS',await p.$$eval('.home-event-grid article h3',ns=>ns.map(n=>n.textContent)));
 console.log(w,'ACADEMIES',await p.$$eval('.academy-network-grid b',ns=>ns.map(n=>n.textContent)));
 await p.$eval('#event-board',n=>n.scrollIntoView({block:'start'}));await p.waitForTimeout(600);
 await p.screenshot({path:`/downloads/board-${w}.png`});
 await p.close();
}
await b.close();
