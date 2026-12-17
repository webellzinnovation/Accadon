import {chromium} from 'playwright';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:200}});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle'});await p.waitForTimeout(1800);
await p.screenshot({path:'/downloads/hdr-sample.png'});
const boxes=await p.evaluate(()=>{
 const btns=[...document.querySelectorAll('a,button')].map(n=>({t:(n.textContent||'').trim().slice(0,14),r:n.getBoundingClientRect().toJSON()})).filter(x=>/LOGIN/i.test(x.t));
 const brand=document.querySelector('.tb-brand, .brand, header img, header svg');
 return {login:btns[0]?btns[0].r:null, brand:brand?brand.getBoundingClientRect().toJSON():null};
});
console.log(JSON.stringify(boxes));
await b.close();
