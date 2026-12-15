/* Radius audit: every element's computed corner radius, mapped to the scale.
   Off-scale = not 0, not a scale value, not a pill (radius reaches half the
   height), and not nested (container radius minus a scale gap, floor 6). */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const AUDIT=`(()=>{
 const SCALE=[12,16,18,24,32,36],GAPS=[4,8,12,16,24,32];
 const px=v=>{const m=String(v).match(/^([\\d.]+)px$/);return m?Math.round(parseFloat(m[1])*10)/10:null};
 const sel=el=>{const cls=(el.className&&typeof el.className==='string')?el.className.trim().split(/\\s+/).slice(0,2).join('.'):'';
  return el.tagName.toLowerCase()+(cls?'.'+cls:'')};
 const bad=[];let seen=0,checked=0;
 for(const el of document.querySelectorAll('body *')){
  const r=el.getBoundingClientRect();if(r.width<8||r.height<8)continue;
  const st=getComputedStyle(el);
  if(st.display==='none'||st.visibility==='hidden')continue;
  const radii=[st.borderTopLeftRadius,st.borderTopRightRadius,st.borderBottomLeftRadius,st.borderBottomRightRadius].map(px);
  if(radii.some(v=>v===null))continue;
  const max=Math.max(...radii);if(max===0)continue;
  checked++;
  const h=r.height,w=r.width;
  const pill=max>=Math.min(h,w)/2-0.5;
  const onScale=radii.every(v=>v===0||SCALE.includes(v)||v>=Math.min(h,w)/2-0.5);
  let nested=false;
  if(!onScale){const p=el.parentElement;if(p){const pr=px(getComputedStyle(p).borderTopLeftRadius);
   if(pr&&GAPS.includes(Math.round(pr-max))&&max>=6)nested=true}}
  if(!onScale&&!nested){seen++;if(bad.length<400)bad.push({s:sel(el),r:max,h:Math.round(h),w:Math.round(w)})}
 }
 const by={};for(const b of bad){const k=b.s+' @'+b.r;by[k]=(by[k]||0)+1}
 return {checked,offScale:seen,distinct:Object.keys(by).length,worst:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>k+' x'+v)}})()`;
async function main(){
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 for(const [name,path] of [['dashboard','/app'],['players','/academy/players']]){
  await p.goto('http://127.0.0.1:5173'+path);await p.waitForTimeout(1700);
  console.log('R 390 '+name,JSON.stringify(await p.evaluate(AUDIT)))}
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2000);
 const labels=await p.locator('.tour-ws-tabs [role=tab]').allInnerTexts();
 for(const lab of labels){const key=lab.trim().split(/[^A-Za-z]/)[0];
  await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+key)}).first().click();await p.waitForTimeout(900);
  console.log('R 390 event-'+key,JSON.stringify(await p.evaluate(AUDIT)))}
 await b.close();v.kill();server.kill();
}
main().catch(e=>{console.error('FAILED',String(e).slice(0,200));try{server.kill()}catch{}});
