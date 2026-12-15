import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let browser,vite;
try{
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await browser.newContext({reducedMotion:'reduce'});
 const p=await ctx.newPage();await p.setViewportSize({width:1440,height:1000});
 await p.goto('http://127.0.0.1:5173/signin-as');
 await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/app');
 await p.waitForTimeout(2200);
 await p.screenshot({path:'artifacts/ws/kit-home-desktop.png'});
 const phone=await ctx.newPage();await phone.setViewportSize({width:390,height:844});
 await phone.goto('http://127.0.0.1:5173/app');
 await phone.waitForTimeout(2200);
 await phone.screenshot({path:'artifacts/ws/kit-home-390-top.png'});
 await phone.evaluate(()=>window.scrollTo(0,620));await phone.waitForTimeout(300);
 await phone.screenshot({path:'artifacts/ws/kit-home-390-scrolled.png'});
 const styles=await phone.evaluate(()=>{const g=(s)=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return {font:c.fontSize,line:c.lineHeight,weight:c.fontWeight,radius:c.borderRadius,pad:c.padding,color:c.color}};return {h1:g('.live-page-heading h1'),p:g('.live-page-heading p'),strong:g('.live-metrics strong'),card:g('.live-record'),primary:g('.button.primary'),secondary:g('.live-secondary'),chip:g('.ui-chip'),body:getComputedStyle(document.body).fontSize}});
 console.log(JSON.stringify(styles,null,1));
 console.log('shots written');
}finally{await browser?.close();vite?.kill();server.kill()}
