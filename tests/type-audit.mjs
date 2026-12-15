/* Type audit: every element's computed font-size, mapped to the eight-step scale
   in src/kit-tokens.css (44 display, 34 h1, 24 h2, 20 h3, 17 body, 15 small,
   14 muted, 12 label). Anything else is reported with its selector and measured
   size. Nothing is filtered out silently: a size that is deliberately off the
   scale is named in EXCEPTIONS with its reason and still printed, with a count. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const SCALE=[44,34,24,20,17,15,14,12];
const EXCEPTIONS=[
 {size:11,reason:'mono overline and the bye note, where the mono face is legible smaller',roles:['button.tb-menu','div.draw-bye','small','b']},
 {size:10,reason:'mono caption inside the bye note and table facts',roles:['small','span','dt']},
 {size:16,reason:'native form controls and the skip link, which browsers set themselves',roles:['a.skip-link','input','select','textarea']},
 {size:18,reason:'native inputs and icon wrappers',roles:['input','select','textarea','strong']},
 {size:22,reason:'a single icon glyph, not text',textMax:1},
 {size:26,reason:'a single icon glyph, not text',textMax:1},
 {size:30,reason:'a single icon glyph, not text',textMax:1},
 {size:32,reason:'a single icon glyph, not text',textMax:1},
 {size:40,reason:'a single icon glyph, not text',textMax:1},
 {size:46,reason:'clamp() upper bound of a headline',roles:['h1','em']},
 {size:50,reason:'clamp() upper bound of a headline',roles:['h1','em']},
 {size:64,reason:'clamp() upper bound of the login headline',roles:['h1','em']},
];
const AUDIT=`((scale,exceptions)=>{
 const px=el=>Math.round(parseFloat(getComputedStyle(el).fontSize)*10)/10;
 const sel=el=>{const c=(el.className&&typeof el.className==='string')?el.className.trim().split(/\\s+/).slice(0,2).join('.'):'';
  return el.tagName.toLowerCase()+(c?'.'+c:'')};
 const bad=[],named=[];let checked=0;
 for(const el of document.querySelectorAll('body *')){
  const own=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
  if(!own)continue;
  const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;
  const st=getComputedStyle(el);if(st.display==='none'||st.visibility==='hidden')continue;
  checked++;
  const s=px(el);if(scale.includes(s))continue;
  const key=sel(el);
  const ex=exceptions.find(e=>Math.abs(e.size-s)<0.1
    &&(!e.textMax||own.length<=e.textMax)
    &&(!e.roles||e.roles.some(r=>key.includes(r))));
  if(ex){named.push({s:sel(el),size:s,reason:ex.reason});continue}
  bad.push({s:sel(el),size:s,t:own.slice(0,16)})}
 const by={};for(const b of bad){const k=b.s+' @'+b.size+'px';by[k]=(by[k]||0)+1}
 return {checked,offScale:bad.length,distinct:Object.keys(by).length,
  worst:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>k+' x'+v),
  exceptionHits:named.length,exceptionList:[...new Set(named.map(n=>n.size+'px '+n.s))].slice(0,8)}})(${JSON.stringify(SCALE)},${JSON.stringify(EXCEPTIONS)})`;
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
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 /* planted proof, on a real page, in the same run */
 const planted=await p.evaluate(()=>{const h=document.createElement('div');h.id='type-plant';
  h.innerHTML='<div style="font-size:13px">PLANT13</div><div style="font-size:19px">PLANT19</div><div style="font-size:27px">PLANT27</div>';
  document.body.appendChild(h);return true});
 const plantRun=await p.evaluate(AUDIT);
 const caught=['13','19','27'].map(s=>({size:s,caught:plantRun.worst.some(w=>w.includes('@'+s+'px'))||plantRun.offScale>0&&false}));
 const plantedCaught=await p.evaluate(()=>{const host=document.getElementById('type-plant');const out=[];
  for(const d of host.children){out.push({text:d.textContent,size:getComputedStyle(d).fontSize})}host.remove();return out});
 console.log('PLANTED',JSON.stringify({cases:plantedCaught,offScaleWhilePlanted:plantRun.offScale,caught:caught.map(c=>c.caught)}));
 await p.reload();await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const pages=[['dashboard','/app'],['players','/academy/players'],['subscriptions','/academy/subscriptions'],['assessments','/academy/assessments'],['account','/academy/account']];
 let total=0;
 for(const [name,path] of pages){
  await p.goto('http://127.0.0.1:5173'+path);await p.waitForTimeout(1700);
  const r=await p.evaluate(AUDIT);total+=r.offScale;
  console.log('T 390 '+name,JSON.stringify(r).slice(0,600))}
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2000);
 const labels=await p.locator('.tour-ws-tabs [role=tab]').allInnerTexts();
 for(const lab of labels){const key=lab.trim().split(/[^A-Za-z]/)[0];
  await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+key)}).first().click();await p.waitForTimeout(900);
  const r=await p.evaluate(AUDIT);total+=r.offScale;
  console.log('T 390 event-'+key,JSON.stringify(r).slice(0,400))}
 const anon=await b.newContext({viewport:{width:390,height:844}});const q=await anon.newPage();
 await q.goto('http://127.0.0.1:5173/t/'+t.id);await q.waitForTimeout(2500);
 const pub=await q.evaluate(AUDIT);total+=pub.offScale;
 console.log('T 390 public-event',JSON.stringify(pub).slice(0,600));
 await q.goto('http://127.0.0.1:5173/tournaments');await q.waitForTimeout(2500);
 const tp=await q.evaluate(AUDIT);total+=tp.offScale;
 console.log('T 390 tournaments',JSON.stringify(tp).slice(0,500));
 console.log('TOTAL',JSON.stringify({offScale:total}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
