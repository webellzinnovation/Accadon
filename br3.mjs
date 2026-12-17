import {chromium} from 'playwright';
const url='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(url,{waitUntil:'networkidle'});await p.waitForTimeout(2500);
const grids=await p.evaluate(()=>[...document.querySelectorAll('*')].filter(n=>{const s=getComputedStyle(n);return s.display.includes('grid')&&s.gridTemplateColumns.split(' ').length>=2&&n.children.length>=2;}).map(n=>({cls:String(n.className).slice(0,60),cols:getComputedStyle(n).gridTemplateColumns.slice(0,60),kids:n.children.length,text:(n.innerText||'').replace(/\n+/g,'|').slice(0,60)})).slice(0,12));
console.log(JSON.stringify(grids,null,1).slice(0,2000));
console.log('SECTIONS',JSON.stringify(await p.$$eval('section,h2,h3',ns=>ns.map(n=>n.tagName+':'+(n.className||'')+':'+(n.innerText||'').slice(0,30)).slice(0,14))));
await b.close();
