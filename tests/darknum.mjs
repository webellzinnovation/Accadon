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
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/academy/subscriptions');await p.waitForTimeout(2000);
 const out=await p.evaluate(()=>{const b=[...document.querySelectorAll('b')].find(e=>e.textContent.trim()==='28');
  if(!b)return {found:false};
  const chain=[];let n=b;while(n&&n!==document.documentElement){const st=getComputedStyle(n);chain.push({t:n.tagName,c:(n.className||'').toString().slice(0,30),col:st.color,bg:st.backgroundColor});n=n.parentElement}
  return {found:true,chain:chain.slice(0,5),parentText:b.parentElement.textContent.replace(/\s+/g,' ').trim().slice(0,60)}});
 console.log('DARKNUM',JSON.stringify(out));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,150))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
