import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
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
 for(const w of [390,320]){
  await p.setViewportSize({width:w,height:844});
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1900);
  const m=await p.evaluate(()=>{const d=document.querySelector('.rm-dock');const dr=d.getBoundingClientRect();
   const btns=[...d.querySelectorAll('button')].map(b=>{const s=b.querySelector('span');const br=b.getBoundingClientRect();
    return {label:s?s.textContent.trim():null,fs:s?getComputedStyle(s).fontSize:null,
     labelW:s?Math.round(s.getBoundingClientRect().width):0,labelScroll:s?s.scrollWidth:0,
     boxW:Math.round(br.width),clipped:s?s.scrollWidth>s.clientWidth+1:false}});
   return {dockW:Math.round(dr.width),dockScroll:d.scrollWidth,dockClient:d.clientWidth,
    overflowX:d.scrollWidth>d.clientWidth+1,labels:btns,anyClipped:btns.filter(x=>x.clipped).map(x=>x.label)}});
  console.log('DOCK'+w,JSON.stringify(m).slice(0,700));
  await p.locator('.rm-dock').screenshot({path:`/downloads/dock-${w}.png`});
 }
 console.log('MD5',JSON.stringify({d390:md5('/downloads/dock-390.png'),d320:md5('/downloads/dock-320.png')}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
