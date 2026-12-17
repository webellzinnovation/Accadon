import {chromium} from 'playwright';
const url='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(url,{waitUntil:'networkidle'});await p.waitForTimeout(2000);
console.log('SELECTS',JSON.stringify(await p.$$eval('select',ns=>ns.map(s=>({name:s.name||s.className,opts:[...s.options].map(o=>o.text)})))));
await b.close();
