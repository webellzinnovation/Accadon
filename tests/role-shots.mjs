import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const PAGES={academy_admin:'academy/dashboard',coach:'academy/players',player:'app',parent:'app',family:'app'};
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 // the picker itself, both widths
 for(const width of [390,768]){
  const c=await b.newContext();const p=await c.newPage();await p.setViewportSize({width,height:width<500?844:1024});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.waitForTimeout(1500);
  console.log(width,'picker',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.signin-as-card')].map(b=>({label:b.querySelector('b').textContent,detail:b.querySelector('small').textContent,disabled:b.disabled,box:[Math.round(b.getBoundingClientRect().width),Math.round(b.getBoundingClientRect().height)]})))));
  console.log(width,'emails-on-page',await p.evaluate(()=>/[@]\w/.test(document.body.innerText)?'EMAIL VISIBLE':'none'));
  console.log(width,'colours',JSON.stringify(await p.evaluate(()=>{const c=document.querySelector('.signin-as-card');const can=c.querySelector('.signin-as-can'),span=c.querySelector('span');const g=e=>getComputedStyle(e);return {cardBg:g(c).backgroundColor,cardBorder:g(c).borderTopColor,canColor:g(can).color,canBg:g(can).backgroundColor,spanColor:g(span).color,spanH:Math.round(span.getBoundingClientRect().height),h1em:g(document.querySelector('.signin-as h1 em')).color,lime:g(document.querySelector('.signin-as-group h2 span')).backgroundColor}})));
  await p.screenshot({path:`artifacts/ws/roles-picker-${width}.png`});
  await c.close();
 }
 // one page as each role
 for(const [role,page] of Object.entries(PAGES)){
  const c=await b.newContext();const p=await c.newPage();await p.setViewportSize({width:390,height:844});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  const r=await p.evaluate(async(role)=>{const res=await fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});return {status:res.status,body:await res.json().catch(()=>null)}},role);
  console.log(role,'signin',r.status,JSON.stringify(r.body).slice(0,90));
  await p.goto('http://127.0.0.1:5173/'+page);await p.waitForTimeout(2000);
  const seen=await p.evaluate(()=>({h1:(document.querySelector('h1')||{}).textContent||null,url:location.hash||location.pathname,body:document.body.innerText.slice(0,120).replace(/\n/g,' | ')}));
  console.log(role,'page',JSON.stringify(seen).slice(0,200));
  await p.screenshot({path:`artifacts/ws/role-${role}-390.png`});
  await c.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
