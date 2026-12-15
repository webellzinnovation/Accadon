/* A check that has never failed is not evidence: three planted cases, one per skip
   condition, run through the old walker (must miss all three) and the current one
   (must catch all three). Same page, same DOM, same run. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {MEASURE} from './contrast-walker.mjs';
const OLD=`(()=>{
 const hex=c=>{const m=c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);if(!m)return null;const [_,r,g,bb,al]=m;
  if(al!==undefined&&Number(al)<0.99)return null;return '#'+[r,g,bb].map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()};
 const lum=c=>{const m=c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);if(!m)return null;
  const [r,g,b]=[m[1],m[2],m[3]].map(Number).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b};
 const bgOf=el=>{let n=el;while(n&&n!==document.documentElement){const st=getComputedStyle(n);
  if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)'&&st.backgroundColor!=='transparent')return st.backgroundColor;
  if(st.backgroundImage&&st.backgroundImage.includes('gradient'))return null;n=n.parentElement}return getComputedStyle(document.body).backgroundColor};
 const fails=[];
 for(const el of document.querySelectorAll('body *')){
  const st=getComputedStyle(el);
  if(el.children.length)continue;
  const t=(el.textContent||'').trim();if(!t)continue;
  const bg=bgOf(el);if(!bg)continue;const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)continue;
  const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  const px=parseFloat(st.fontSize),bold=Number(st.fontWeight)>=700,large=px>=24||(bold&&px>=18.66);
  if(ratio<(large?3:4.5))fails.push({t:t.slice(0,20),ratio:Number(ratio.toFixed(2))})}
 return {fails:fails.length,worst:fails.slice(0,6),all:fails.slice(0,80)}})()`;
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
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800);
 const planted=await p.evaluate(()=>{
  const host=document.createElement('div');host.id='planted-host';host.style.cssText='background:#ffffff;padding:8px';
  host.innerHTML='<div id="plant-child" style="color:#9998A6;font-size:12px">PLANTCHILD <span>&middot;</span> LABEL</div>'
   +'<div style="background-image:linear-gradient(#ffffff,#ffffff);padding:4px"><div id="plant-gradient" style="color:#9998A6;font-size:12px">PLANTGRADIENT</div></div>'
   +'<div style="background:#ffffff;padding:4px"><div id="plant-alpha" style="color:rgba(17,17,17,0.45);font-size:12px">PLANTALPHA</div></div>'
   +'<div style="background-color:#ffffff;background-image:linear-gradient(rgba(153,152,166,0.18) 6px,transparent 6px);background-size:100% 12px;padding:4px"><div id="plant-stop" style="color:#9998A6;font-size:12px">PLANTSTOP</div></div>'
   +'<div style="background-color:#ffffff;background-image:linear-gradient(rgba(153,152,166,0.6) 1px,transparent 1px);background-size:100% 2px;padding:4px"><div id="plant-hairline" style="color:#9998A6;font-size:12px">PLANTHAIRLINE</div></div>';
  document.body.appendChild(host);
  const r=el=>{const b=el.getBoundingClientRect();return {top:Math.round(b.top),h:Math.round(b.height)}};
  return {child:r(document.getElementById('plant-child')),gradient:r(document.getElementById('plant-gradient')),alpha:r(document.getElementById('plant-alpha')),stop:r(document.getElementById('plant-stop')),hairline:r(document.getElementById('plant-hairline'))}});
 const oldRun=await p.evaluate(OLD);
 const newRun=await p.evaluate(MEASURE);
 const has=(run,k)=>run.all.some(w=>String(w.t).startsWith(k));
 console.log('PLANTED',JSON.stringify({positions:planted,
  old:{fails:oldRun.fails,caught:{child:has(oldRun,'PLANTCHILD'),gradient:has(oldRun,'PLANTGRADIENT'),alpha:has(oldRun,'PLANTALPHA'),stop:has(oldRun,'PLANTSTOP'),hairline:has(oldRun,'PLANTHAIRLINE')}},
  now:{fails:newRun.fails,caught:{child:has(newRun,'PLANTCHILD'),gradient:has(newRun,'PLANTGRADIENT'),alpha:has(newRun,'PLANTALPHA'),stop:has(newRun,'PLANTSTOP'),hairline:has(newRun,'PLANTHAIRLINE')},pairs:newRun.all.filter(w=>/^PLANT/.test(String(w.t))).map(w=>({t:w.t,fg:w.fg,bg:w.bg,from:w.bgFrom,ratio:w.ratio}))}}));
 await p.evaluate(y=>window.scrollTo(0,y),Math.max(0,planted.child.top-120));await p.waitForTimeout(400);await p.screenshot({path:'/downloads/planted-390.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
