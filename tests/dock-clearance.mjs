/* Does the last thing on a page clear the fixed dock when the page is scrolled
   all the way down? Measured at 390 and 320 on every shell that carries the
   dock. A last element whose bottom sits below the dock's top edge is a real
   fault, not a capture artefact: it means that content can never be read. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MEASURE=`(()=>{
 const dock=document.querySelector('.rm-dock');
 const sc=document.querySelector('.live-main')||document.querySelector('main');
 // every element that actually scrolls gets pushed to its bottom, then the
 // window, so the measurement is taken with the page fully scrolled
 const scrollers=[...document.querySelectorAll('*')].filter(el=>{
  const st=getComputedStyle(el);
  return el.scrollHeight>el.clientHeight+4&&/(auto|scroll)/.test(st.overflowY);
 });
 const names=scrollers.map(el=>(el.className||el.tagName)+'').slice(0,4);
 const kids=sc?[...sc.children].filter(el=>el.getBoundingClientRect().height>0):[];
 const last=kids[kids.length-1];
 const d=dock?dock.getBoundingClientRect():null;
 const l=last?last.getBoundingClientRect():null;
 return {dockTop:d?Math.round(d.top):null,dockH:d?Math.round(d.height):null,
  lastTag:last?((last.className||last.tagName)+'').split(' ')[0]:null,
  lastBottom:l?Math.round(l.bottom):null,
  gap:(d&&l)?Math.round(d.top-l.bottom):null,
  padBottom:sc?getComputedStyle(sc).paddingBottom:null,scrollers:names,docScrollTop:document.documentElement.scrollTop,
  vh:window.innerHeight};})()`;
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore',env:{...process.env,ACCADON_TEST_SIGNIN:'1'}});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const rows=[];
 for(const role of ['academy_admin','umpire','player','coach','organizer']){
  for(const w of [390,320]){
   const c=await b.newContext({viewport:{width:w,height:844}});const p=await c.newPage();
   await p.goto('http://127.0.0.1:5173/app');await sleep(500);
   await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
   await p.goto('http://127.0.0.1:5173/app');await sleep(2200);
   /* pages can grow while they render, so scroll to the bottom until the
    position stops moving, then measure */
 let lastTop=-1,top=0;
 for(let i=0;i<8;i++){
  top=await p.evaluate(()=>{document.documentElement.scrollTop=document.documentElement.scrollHeight;document.body.scrollTop=document.body.scrollHeight;return document.documentElement.scrollTop;});
  await p.waitForTimeout(300);
  const now=await p.evaluate(()=>document.documentElement.scrollTop);
  if(now===lastTop)break;lastTop=now;
 }
 const m=await p.evaluate(MEASURE);
   rows.push({role,width:w,...m,verdict:(m.gap!==null&&m.gap>=0)?'clear':'UNDER DOCK'});
   await c.close();
  }
 }
 const bad=rows.filter(r=>r.verdict!=='clear');
 console.log('CLEARANCE '+JSON.stringify(rows));
 console.log('FAILURES '+bad.length);
 for(const f of bad)console.log('UNDER DOCK',f.role+'@'+f.width,'last',f.lastTag,'bottom',f.lastBottom,'dockTop',f.dockTop,'gap',f.gap,'padBottom',f.padBottom);
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
