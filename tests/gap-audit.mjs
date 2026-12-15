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
   const bar=document.querySelector('.tb-bar').getBoundingClientRect();
   const dx=document.querySelector('.dx');const kids=[...dx.children];const gaps=[];
   for(let i=1;i<kids.length;i++){const a=kids[i-1].getBoundingClientRect(),c=kids[i].getBoundingClientRect();gaps.push([kids[i-1].className.split(' ')[0]+'→'+kids[i].className.split(' ')[0],Math.round(c.top-a.bottom)])}
   const hero=document.querySelector('.dx-welcome').getBoundingClientRect();
   const card=document.querySelector('.dx-card');const cs=getComputedStyle(card);
   const h=card.querySelector('header').getBoundingClientRect();const big=card.querySelector('.dx-big')?card.querySelector('.dx-big').getBoundingClientRect():null;
   const bars=card.querySelector('.dx-bars').getBoundingClientRect();
   return {barToHero:Math.round(hero.top-bar.bottom),blockGaps:gaps,cardPad:cs.paddingTop+'/'+cs.paddingLeft,headerToBig:big?Math.round(big.top-h.bottom):null,bigToBars:big?Math.round(bars.top-big.bottom):null};
  });
  console.log('GAPS',width,JSON.stringify(out));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
