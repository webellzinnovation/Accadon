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
 const c=await b.newContext({viewport:{width:390,height:900}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2000);
 const before=await p.evaluate(()=>{const h=document.querySelector('.tour-page-hero h1');const r=h.getBoundingClientRect();const lh=parseFloat(getComputedStyle(h).lineHeight);return {fs:getComputedStyle(h).fontSize,lines:Math.round(r.height/lh),h:Math.round(r.height)}});
 await p.locator('.tour-page-hero').first().screenshot({path:'/downloads/title-ws-390-at24.png'});
 await p.evaluate(()=>{const st=document.createElement('style');st.id='t34';st.textContent='.tour-page-hero h1{font-size:34px!important}';document.head.appendChild(st)});
 await p.waitForTimeout(400);
 const after=await p.evaluate(()=>{const h=document.querySelector('.tour-page-hero h1');const r=h.getBoundingClientRect();const lh=parseFloat(getComputedStyle(h).lineHeight);return {fs:getComputedStyle(h).fontSize,lines:Math.round(r.height/lh),h:Math.round(r.height)}});
 await p.locator('.tour-page-hero').first().screenshot({path:'/downloads/title-ws-390-at34.png'});
 console.log('CMP',JSON.stringify({at24:before,at34:after}));
 console.log('MD5',JSON.stringify({at24:md5('/downloads/title-ws-390-at24.png'),at34:md5('/downloads/title-ws-390-at34.png')}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
