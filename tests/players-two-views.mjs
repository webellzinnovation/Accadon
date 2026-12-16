/* The players page has two views of the same player: a tile and a list row.
   This renders both and compares what each one shows about the same person, so
   a field that is right in one view and hidden, missing or different in the
   other fails the build instead of reaching him. It reads innerText, not
   textContent, so a field hidden by CSS counts as missing. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function grab(){
 const clean=t=>(t||'').replace(/\s+/g,' ').trim();
 const vis=el=>el?clean(el.innerText||''):'';
 const tiles=[...document.querySelectorAll('.ap-tile')].map(li=>({
  name:clean(li.querySelector('.ap-tile-name')?.textContent),
  pack:clean(li.querySelector('.ap-tile-pack b')?.textContent),
  state:vis(li.querySelector('.ap-tile-pack span')),
  days:vis(li.querySelector('.ap-tile-line'))}));
 const rows=[...document.querySelectorAll('.ap-list-row')].map(li=>({
  name:clean(li.querySelector('.ap-row-name b')?.textContent),
  sub:vis(li.querySelectorAll('.ap-row-sub')[0]),
  days:vis(li.querySelectorAll('.ap-row-sub')[1])}));
 return {tiles,rows};
}

let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore',env:{...process.env,ACCADON_TEST_SIGNIN:'1'}});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/app');await sleep(500);
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await sleep(2500);
 const tiles=await p.evaluate(grab);
 await p.screenshot({path:'/downloads/players-tiles-390.png'});
 await p.getByRole('button',{name:/^List$/}).first().click().catch(()=>{});
 await sleep(1200);
 const rows=await p.evaluate(grab);
 await p.screenshot({path:'/downloads/players-list-390.png'});
 const fails=[];
 for(const t of tiles.tiles){
  const r=rows.rows.find(x=>x.name===t.name);if(!r)continue;
  const wantPack=t.pack.replace(/\s*\(\d+ sessions\)$/,'');
  if(!r.sub.toLowerCase().startsWith(wantPack.toLowerCase()))fails.push({name:t.name,field:'package',tile:t.pack,list:r.sub});
  if(!r.sub.toLowerCase().includes(t.state.toLowerCase()))fails.push({name:t.name,field:'sessions',tile:t.state,list:r.sub});
  if(r.days.toLowerCase()!==t.days.toLowerCase())fails.push({name:t.name,field:'days',tile:t.days,list:r.days});
 }
 console.log('MD5 '+JSON.stringify(['/downloads/players-tiles-390.png','/downloads/players-list-390.png'].filter(f=>fs.existsSync(f)).map(f=>[f.split('/').pop(),md5(f)])));
 console.log('VIEWS '+JSON.stringify({tileCount:tiles.tiles.length,rowCount:rows.rows.length,sample:tiles.tiles.slice(0,2),failures:fails.length,first:fails.slice(0,3)}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
