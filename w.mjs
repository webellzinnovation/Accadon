import {chromium} from 'playwright';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(2000);
console.log(JSON.stringify(await p.$$eval('body *',ns=>ns.filter(n=>n.children.length===0&&/fictional|no live connection/i.test(n.textContent||'')).map(n=>(n.textContent||'').trim().slice(0,90)))));
await b.close();
