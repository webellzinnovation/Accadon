import {chromium} from 'playwright';
const url='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(url,{waitUntil:'networkidle'});await p.waitForTimeout(2500);
console.log('TABS',JSON.stringify(await p.$$eval('button,[role=tab]',ns=>ns.map(n=>n.textContent.trim()).filter(t=>t.length<24).slice(0,24))));
console.log('CLASSES',JSON.stringify(await p.$$eval('[class*=bracket],[class*=draw]',ns=>[...new Set(ns.map(n=>String(n.className)))].slice(0,20))));
console.log('BODY-TAIL',(await p.$eval('body',n=>n.innerText.replace(/\n+/g,' | '))).slice(0,700));
await b.close();
