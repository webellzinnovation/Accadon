import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore','pipe','inherit'},)||null;
const srv=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(srv);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:900}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/tournaments');await p.waitForTimeout(2500);
 const out=await p.evaluate(()=>{const t=document.body.textContent.replace(/\s+/g,' ');
  const hits=[...t.matchAll(/(\d+)\s+(fixtures?|entrants?|matches?|participants?)/g)].map(m=>m[0]);
  return {hits:[...new Set(hits)].slice(0,8),badSingular:/1\s+(fixtures|entrants|matches|participants)\b/.test(t),len:t.length}});
 console.log('TOURNAMENTS',JSON.stringify(out));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{srv.kill()}catch{};try{b&&await b.close()}catch{}}
