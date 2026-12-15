import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 /* superconsole by direct synthetic sign-in */
 const r=await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}).then(x=>x.status));
 console.log('SIGNIN status',r);
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
 const sup=await p.evaluate(()=>{const t=document.body.textContent.replace(/\s+/g,' ');
  const hits=[...t.matchAll(/(\d+)\s+(academ(?:y|ies)|accounts?|players?|parents?|staff|tournaments?|organi[sz]ers?|members?|entries|entry|published|live|onboarding)/gi)].map(m=>m[0]);
  const bad=/(\d+)\s+(academys|staffs|onboardings)\b/i.test(t);
  return {url:location.pathname,head:t.slice(0,180),hits:[...new Set(hits)].slice(0,10),badPlural:bad}});
 console.log('SUPER',JSON.stringify(sup).slice(0,600));
 /* dock measurement as academy admin */
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 for(const w of [390,320]){
  await p.setViewportSize({width:w,height:844});
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800);
  const m=await p.evaluate(()=>{
   const dock=document.querySelector('.rm-dock');const labels=[...dock.querySelectorAll('button>span,button>small')].filter(e=>e.textContent.trim());
   const read=()=>labels.map(e=>({t:e.textContent.trim(),sw:e.scrollWidth,cw:e.clientWidth,fs:getComputedStyle(e).fontSize}));
   const at9=read();
   const st=document.createElement('style');st.id='dock12';st.textContent='.rm-dock>button>span,.rm-dock>button>small{font-size:12px!important}';document.head.appendChild(st);
   const at12=read();
   const dockW={sw:dock.scrollWidth,cw:dock.clientWidth};
   document.getElementById('dock12')?.remove();
   return {dockW,at9,at12,overflowsAt12:at12.filter(x=>x.sw>x.cw+1).map(x=>x.t)}});
  console.log('DOCK '+w,JSON.stringify(m).slice(0,700));
 }
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
