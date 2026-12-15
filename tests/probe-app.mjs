import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'player'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);
 console.log(JSON.stringify(await p.evaluate(()=>{
  const g=e=>getComputedStyle(e);
  const shell=document.querySelector('main')||document.body;
  const eyebrow=document.querySelector('.eyebrow'),h1=document.querySelector('h1');
  const cards=[...document.querySelectorAll('article,.live-card,.live-stat,.tour-live-card')].slice(0,4).map(c=>({cls:String(c.className).slice(0,40),bg:g(c).backgroundColor,radius:g(c).borderTopLeftRadius,border:g(c).borderTopWidth+' '+g(c).borderTopColor,shadow:g(c).boxShadow.slice(0,40)}));
  const dock=[...document.querySelectorAll('nav button,nav a,.live-tabs button,.app-dock button')].slice(0,6).map(x=>({t:x.textContent.trim().slice(0,24),cls:String(x.className).slice(0,24),sw:x.scrollWidth,cw:x.clientWidth}));
  const bodyG=g(document.body);
  return {shellCls:String(shell.className).slice(0,60),bodyBg:bodyG.backgroundColor,bodyImg:bodyG.backgroundImage.slice(0,60),htmlBg:g(document.documentElement).backgroundColor,
   eyebrow:eyebrow?{t:eyebrow.textContent.trim().slice(0,30),cls:String(eyebrow.className),color:g(eyebrow).color,font:g(eyebrow).fontFamily.slice(0,30),size:g(eyebrow).fontSize}:null,
   h1:h1?{t:h1.textContent.trim().slice(0,30),cls:String(h1.className),color:g(h1).color,font:g(h1).fontFamily.slice(0,30)}:null,
   cards,dock,docH:document.documentElement.scrollHeight,vh:innerHeight};
 }),null,1));
}finally{await b?.close();v?.kill();server.kill()}
