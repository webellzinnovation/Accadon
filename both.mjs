import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2200);
const head=await p.evaluate(()=>{
 const chips=[...document.querySelectorAll('span,div')].map(n=>(n.textContent||'').trim()).filter(t=>/^(Completed|In progress|Live)$/.test(t));
 const lines=[...document.querySelectorAll('p')].map(n=>(n.textContent||'').trim()).filter(t=>/done|live|final/i.test(t)&&t.length<120).slice(0,3);
 return {chip:[...new Set(chips)],lines};
});
console.log('TOURNAMENT',JSON.stringify(head));
await p.screenshot({path:'/downloads/v6-pagetop-1280.png'});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2500);
const opened=await p.evaluate(()=>{
 const btns=[...document.querySelectorAll('button,a')].filter(n=>/match centre|watch|featured|open match/i.test(n.textContent||''));
 if(btns[0]){btns[0].click();return (btns[0].textContent||'').trim().slice(0,40)}
 return null;
});
await p.waitForTimeout(1200);
console.log('BANNER',opened,JSON.stringify(await p.evaluate(()=>({eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,meta:document.querySelector('.msheet-metaline')?.textContent||null,status:document.querySelector('.msheet-status')?.textContent||null}))));
await p.screenshot({path:'/downloads/v6-banner-1280.png'});
await b.close();
