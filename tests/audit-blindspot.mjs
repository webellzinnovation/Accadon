import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const PROBE=`(()=>{
 const hex=c=>{const m=c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);if(!m)return null;const [_,r,g,bb,al]=m;
  if(al!==undefined&&Number(al)<0.99)return null;return '#'+[r,g,bb].map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()};
 const bgOf=el=>{let n=el;while(n&&n!==document.documentElement){const st=getComputedStyle(n);
  if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)'&&st.backgroundColor!=='transparent')return {bg:st.backgroundColor,at:(n.className||'').toString().split(' ')[0]||n.tagName};
  if(st.backgroundImage&&st.backgroundImage.includes('gradient'))return {bg:null,at:(n.className||'').toString().split(' ')[0]||n.tagName};n=n.parentElement}
  return {bg:getComputedStyle(document.body).backgroundColor,at:'body'}};
 const skipped=[],alphaGrey=[],greyLeaf=[];
 for(const el of document.querySelectorAll('body *')){
  if(el.children.length)continue;const t=(el.textContent||'').trim();if(!t)continue;
  const st=getComputedStyle(el);const r=bgOf(el);
  if(!r.bg){skipped.push({t:t.slice(0,18),cls:(el.className||'').toString().split(' ')[0],col:st.color,at:r.at});continue}
  const h=hex(st.color);
  if(!h)alphaGrey.push({t:t.slice(0,18),cls:(el.className||'').toString().split(' ')[0],col:st.color,bg:r.bg});
  if(/^#9[0-9A-F]{5}$/.test(h||'')||st.color.replace(/\\s/g,'')==='rgb(153,152,166)')greyLeaf.push({t:t.slice(0,18),cls:(el.className||'').toString().split(' ')[0],col:st.color,bg:r.bg})}
 return {skippedCount:skipped.length,skipped:skipped.slice(0,6),alphaCount:alphaGrey.length,alpha:alphaGrey.slice(0,6),greyCount:greyLeaf.length,grey:greyLeaf.slice(0,6)}})()`;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2200);
 const labels=await p.locator('.tour-ws-tabs [role=tab]').allInnerTexts();console.log('TABS',JSON.stringify(labels));for(const tab of labels.map(s=>s.trim().replace(/[^A-Za-z].*$/,'')).filter(Boolean)){
  const loc=p.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+tab)}).first().first();
  if(!await loc.count())continue;
  await loc.click();await p.waitForTimeout(1500);
  console.log('TAB '+tab,JSON.stringify(await p.evaluate(PROBE)));
 }
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
