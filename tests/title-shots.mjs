import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const lines=`el=>{const r=el.getBoundingClientRect();const lh=parseFloat(getComputedStyle(el).lineHeight)||parseFloat(getComputedStyle(el).fontSize)*1.2;return {fs:getComputedStyle(el).fontSize,h:Math.round(r.height),lines:Math.round(r.height/lh),w:Math.round(r.width)}}`;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const shots={};
 for(const w of [390]){
  await p.setViewportSize({width:w,height:900});
  await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(1900);
  const m=await p.evaluate(()=>{const h=document.querySelector('.tour-page-hero h1');if(!h)return null;const r=h.getBoundingClientRect();const lh=parseFloat(getComputedStyle(h).lineHeight)||parseFloat(getComputedStyle(h).fontSize)*1.2;return {fs:getComputedStyle(h).fontSize,h:Math.round(r.height),lines:Math.round(r.height/lh),text:h.textContent.trim()}});
  const info=await p.evaluate(()=>{const h=document.querySelector('.tour-page-hero h1');
   const three=[];for(const el of document.querySelectorAll('.tour-page-hero *')){const own=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    if(!own)continue;const fs=Math.round(parseFloat(getComputedStyle(el).fontSize));
    if([30,11,16].includes(fs))three.push({fs,tag:el.tagName,cls:(el.className||'').toString().slice(0,30),t:own.slice(0,14)})}
   return {h1:document.querySelector('.tour-page-hero h1')?.textContent.trim().slice(0,30),three:three.slice(0,6)}});
  const hero=await p.locator('.tour-page-hero').first();
  await hero.screenshot({path:`/downloads/title-ws-${w}.png`});
  console.log('WS'+w,JSON.stringify({measure:m,info}).slice(0,500));
 }
 const anon=await b.newContext({viewport:{width:390,height:844}});const q=await anon.newPage();
 for(const w of [390]){
  await q.setViewportSize({width:w,height:900});
  await q.goto('http://127.0.0.1:5173/t/'+t.id);await q.waitForTimeout(2200);
  const m=await q.evaluate(()=>{const h=document.querySelector('.pub-t h1');if(!h)return null;const r=h.getBoundingClientRect();const lh=parseFloat(getComputedStyle(h).lineHeight)||parseFloat(getComputedStyle(h).fontSize)*1.2;
   return {fs:getComputedStyle(h).fontSize,h:Math.round(r.height),lines:Math.round(r.height/lh),text:h.textContent.trim()}});
  await q.locator('.pub-t-hero,.pub-hero,.pub-t-card').first().screenshot({path:`/downloads/title-pub-${w}.png`}).catch(async()=>{await q.screenshot({path:`/downloads/title-pub-${w}.png`})});
  console.log('PUB'+w,JSON.stringify(m));
 }
 const files=['/downloads/title-ws-390.png','/downloads/title-ws-320.png','/downloads/title-pub-390.png','/downloads/title-pub-320.png'].filter(f=>fs.existsSync(f));
 console.log('MD5',JSON.stringify(Object.fromEntries(files.map(f=>[f.split('/').pop(),md5(f)]))));
 /* superconsole: every nav item, scan for count strings */
 const s2=await b.newContext({viewport:{width:1280,height:900}});const r2=await s2.newPage();
 await r2.goto('http://127.0.0.1:5173/signin-as');await r2.waitForTimeout(500);
 await r2.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}));
 await r2.goto('http://127.0.0.1:5173/app');await r2.waitForTimeout(2200);
 const items=await r2.evaluate(()=>[...document.querySelectorAll('.tb-nav button,.tb-more-menu button,nav button')].map(e=>e.textContent.trim()).filter(Boolean).slice(0,12));
 const found=[];
 for(const it of items){const el=r2.locator('.tb-nav button,nav button').filter({hasText:new RegExp('^'+it.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).first();
  if(!(await el.count()))continue;await el.click().catch(()=>{});await r2.waitForTimeout(1200);
  const hits=await r2.evaluate(()=>{const t=document.body.textContent.replace(/\s+/g,' ');
   return [...new Set([...t.matchAll(/(\d+)\s+(academies|academy|accounts?|players?|parents?|staff|tournaments?|organi[sz]ers?|members?|entries|published|live|onboarding)\b/gi)].map(m=>m[0]))].slice(0,8)});
  if(hits.length)found.push({it,hits})}
 console.log('SUPER',JSON.stringify({items,found}).slice(0,700));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
