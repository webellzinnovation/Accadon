/* Every bottom dock and tab strip, every label, at 390 and at 320: the label's
   own rendered box against the box the dock gives it. A label that overruns its
   cell is a failure, and so is one clipped by overflow. This is the check that
   should have caught "family overview" colliding with "parent profile". */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MEASURE=`(()=>{
 const groups=[];
 const add=(name,els)=>{const vis=[...els].filter(el=>el.offsetParent!==null&&el.getBoundingClientRect().width>0);if(!vis.length)return;groups.push({name,items:vis.map(el=>{
  const r=el.getBoundingClientRect();const st=getComputedStyle(el);
  const range=document.createRange();range.selectNodeContents(el);
  const tw=range.getBoundingClientRect().width;
  const pad=(parseFloat(st.paddingLeft)||0)+(parseFloat(st.paddingRight)||0);
  return {label:(el.textContent||'').trim().replace(/\\s+/g,' '),text:Math.round(tw),cell:Math.round(r.width),inner:Math.round(r.width-pad),
   overflows:el.scrollWidth-el.clientWidth>1,fs:st.fontSize}})});};
 add('dock',document.querySelectorAll('.rm-dock>button,.rm-dock button'));
 add('topnav',document.querySelectorAll('.tb-nav>button'));
 add('drawer',document.querySelectorAll('.tb-drawer button'));
 add('ws-tabs',document.querySelectorAll('[role=tab]'));
 add('academy-tabs',document.querySelectorAll('.ac-tabs button,.tabs button'));
 return groups;})()`;
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore',env:{...process.env,ACCADON_TEST_SIGNIN:'1'}});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const out={};
 for(const role of ['academy_admin','umpire','player','coach','organizer']){
  for(const w of [390,320]){
   const c=await b.newContext({viewport:{width:w,height:900}});const p=await c.newPage();
   await p.goto('http://127.0.0.1:5173/app');await sleep(600);
   await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
   await p.goto('http://127.0.0.1:5173/app');await sleep(2200);
   const groups=await p.evaluate(MEASURE);
   const rows=[];
   for(const g of groups)for(const it of g.items){
    const over=it.text>it.inner+0.5||it.overflows;
    rows.push({group:g.name,label:it.label,text:it.text,cell:it.cell,inner:it.inner,fs:it.fs,verdict:over?'OVER':'ok'});
   }
   out[role+'@'+w]=rows;
   await c.close();
  }
 }
 const bad=Object.entries(out).flatMap(([k,rows])=>rows.filter(r=>r.verdict==='OVER').map(r=>({at:k,...r})));
 console.log('TABLE '+JSON.stringify(out));
 console.log('FAILURES '+bad.length);
 for(const f of bad)console.log('OVER',f.at,'|',f.label,'| text',f.text,'| inner',f.inner,'| cell',f.cell);
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
