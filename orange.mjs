import {chromium} from 'playwright';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle'});await p.waitForTimeout(2000);
const out=await p.evaluate(()=>{
 const pick=(sel)=>{const n=document.querySelector(sel);if(!n)return null;const s=getComputedStyle(n);return {sel,bg:s.backgroundColor,color:s.color,fill:s.fill};};
 const logo=document.querySelector('.tb-brand svg path,.brand svg path,header svg path');
 return {login:pick('.tb-account-btn')||pick('a[href*=login]')||pick('.tb-login'), logoFill: logo?getComputedStyle(logo).fill:null, tokens:{orange:getComputedStyle(document.documentElement).getPropertyValue('--brand-orange'), action:getComputedStyle(document.documentElement).getPropertyValue('--action')}};
});
console.log(JSON.stringify(out));
await b.close();
