import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const widths=process.argv.slice(2).map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const p=await ctx.newPage();await p.setViewportSize({width,height:900});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(2000);
  const out=await p.evaluate(()=>{
   const dock=document.querySelector('.rm-dock'), last=document.querySelector('.dx > *:last-child');
   const d=dock&&getComputedStyle(dock).display!=='none'?dock.getBoundingClientRect():null;
   const l=last?last.getBoundingClientRect():null;
   const labels=[...document.querySelectorAll('.rm-dock>button>span')].map(s=>({t:s.textContent,clip:s.scrollWidth>s.clientWidth}));
   const hero=document.querySelector('.dx-welcome');const hs=hero?getComputedStyle(hero):null;
   const h1=hero?hero.querySelector('h1').getBoundingClientRect():null;const hp=hero?hero.querySelector('p').getBoundingClientRect():null;const hb=hero?hero.getBoundingClientRect():null;
   return {dock:d?{top:Math.round(d.top),h:Math.round(d.height)}:null,lastBottom:l?Math.round(l.bottom+window.scrollY):null,scrollBottom:Math.round(document.documentElement.scrollHeight),labels,
    hero:hs?{padT:hs.paddingTop,padB:hs.paddingBottom,aboveHead:Math.round(h1.top-hb.top),belowSub:Math.round(hb.bottom-hp.bottom)}:null};
  });
  console.log('DOCK',width,JSON.stringify(out));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
