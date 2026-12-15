/* The workspace side of the contrast floor: off-palette colours and 4.5:1
   failures per page, with the worst pair named. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const MEASURE=`(()=>{
 const hex=c=>{const m=c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);if(!m)return null;const [_,r,g,bb,al]=m;
  if(al!==undefined&&Number(al)<0.99)return null;return '#'+[r,g,bb].map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()};
 const ten=new Set(['#4169F5','#D7FF35','#111111','#FFFFFF','#F7F5F0','#9998A6','#EA87ED','#8EE5F0','#B6F5B9','#F9E99C','#000000']);
 const lum=c=>{const m=c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);if(!m)return null;
  const [r,g,b]=[m[1],m[2],m[3]].map(Number).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b};
 const bgOf=el=>{let n=el;while(n&&n!==document.documentElement){const st=getComputedStyle(n);
  if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)'&&st.backgroundColor!=='transparent')return st.backgroundColor;
  if(st.backgroundImage&&st.backgroundImage.includes('gradient'))return null;n=n.parentElement}return getComputedStyle(document.body).backgroundColor};
 const off={},fails=[];
 for(const el of document.querySelectorAll('body *')){
  const st=getComputedStyle(el);
  for(const prop of ['color','backgroundColor','borderTopColor','outlineColor']){const h=hex(st[prop]);if(!h||ten.has(h))continue;
   const k=h+' '+(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName);off[k]=(off[k]||0)+1}
  if(el.children.length)continue;
  const t=(el.textContent||'').trim();if(!t)continue;
  const bg=bgOf(el);if(!bg)continue;const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)continue;
  const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  const px=parseFloat(st.fontSize),bold=Number(st.fontWeight)>=700,large=px>=24||(bold&&px>=18.66);
  if(ratio<(large?3:4.5))fails.push({t:t.slice(0,20),cls:(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName),ratio:Number(ratio.toFixed(2))})}
 fails.sort((a,b)=>a.ratio-b.ratio);
 return {off:Object.keys(off).length,offList:Object.keys(off).slice(0,6),fails:fails.length,worst:fails.slice(0,3),classes:[...new Set(fails.map(f=>f.cls))].slice(0,10)}})()`;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const mk=async(role,width)=>{const c=await b.newContext({viewport:{width,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800);return p};
 const admin=await mk('academy_admin',390);
 const t=await admin.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await admin.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const pages=[['app','/app'],['players','/academy/players'],['subscriptions','/academy/subscriptions'],['assessments','/academy/assessments'],['account','/academy/account']];
 for(const [name,path] of pages){
  await admin.goto('http://127.0.0.1:5173'+path);await admin.waitForTimeout(1800);
  console.log('WS 390 '+name,JSON.stringify(await admin.evaluate(MEASURE)));
 }
 await admin.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await admin.waitForTimeout(2000);
 await admin.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await admin.waitForTimeout(1800);
 console.log('WS 390 event-schedule',JSON.stringify(await admin.evaluate(MEASURE)));
 await admin.setViewportSize({width:768,height:1024});await admin.waitForTimeout(800);
 console.log('WS 768 event-schedule',JSON.stringify(await admin.evaluate(MEASURE)));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
