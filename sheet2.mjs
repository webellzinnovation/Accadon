import { chromium } from 'playwright';
const id='37733773-963d-4f52-99dc-29bcb0cea005';
const api=await (await fetch('https://accadon.onrender.com/api/live/public/tournaments/'+id)).json();
console.log('best_of on category draw:',JSON.stringify((api.category_draws||[]).map(d=>d.best_of)));
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/'+id,{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1600);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(1800);
// group match: open a matrix cell
const mxBtn=(await p.$$('button')).find?null:null;
for(const el of await p.$$('.grp-mxbtn')){const t=(await el.innerText().catch(()=>'')).trim();if(/matrix/i.test(t)){await el.click();break}}
await p.waitForTimeout(900);
const cell=await p.$('.ds-mx-cell');
if(cell){await cell.click();await p.waitForTimeout(900)}
const g=await p.evaluate(()=>({meta:document.querySelector('.msheet-metaline')?.textContent||null,title:document.querySelector('.msheet-title')?.textContent||null}));
console.log('GROUP',JSON.stringify(g));
await p.screenshot({path:'/downloads/fmt-group-1280.png'});
await p.keyboard.press('Escape');await p.waitForTimeout(600);
// knockout: click a final card
const fin=await p.evaluate(()=>{const cs=[...document.querySelectorAll('.ds-match.is-final')];if(!cs.length)return false;cs[0].click();return true});
await p.waitForTimeout(1000);
const k=await p.evaluate(()=>({meta:document.querySelector('.msheet-metaline')?.textContent||null,title:document.querySelector('.msheet-title')?.textContent||null,text:(document.querySelector('.msheet')?.innerText||'').replace(/\n+/g,' | ').slice(0,200)}));
console.log('KNOCKOUT',JSON.stringify(k));
await p.screenshot({path:'/downloads/fmt-final-1280.png'});
await b.close();
