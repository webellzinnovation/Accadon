import {chromium} from 'playwright';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/tournaments',{waitUntil:'networkidle'});await p.waitForTimeout(800);
console.log('NOTE:', (await p.$eval('.home-concept-note',n=>n.textContent)).slice(0,200));
const hits=await p.$$eval('*',ns=>ns.filter(n=>n.children.length===0&&/DEMO|FICTIONAL|fictional/i.test(n.textContent||'')).map(n=>n.tagName+':'+(n.textContent||'').trim().slice(0,90)));
console.log(JSON.stringify(hits.slice(0,10)));
await b.close();
