import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const p=await (await b.newContext()).newPage();await p.setViewportSize({width:768,height:1024});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
 console.log('768',JSON.stringify(await p.evaluate(()=>{const d=e=>{if(!e)return null;const b=e.getBoundingClientRect(),c=getComputedStyle(e);return{x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),disp:c.display,dir:c.flexDirection,pos:c.position,mt:c.marginTop,ws:c.whiteSpace}};
  return {head:d(document.querySelector('.ap-head')),h1:d(document.querySelector('.ap-head h1')),actions:d(document.querySelector('.ap-head .ap-actions')),tile:d(document.querySelector('.ap-tile'))};})));
 await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(800);
 console.log('1280',JSON.stringify(await p.evaluate(()=>{
  const bars=[...document.querySelectorAll('.ap-tile')].map(t=>{const li=t.getBoundingClientRect(),sp=t.querySelector('.ap-progress span'),tr=t.querySelector('.ap-progress');
   const nm=t.querySelector('.ap-tile-name')?.textContent,left=t.querySelector('.ap-tile-pack span')?.textContent;
   return {nm,left,fill:sp?Math.round(sp.getBoundingClientRect().width):null,track:tr?Math.round(tr.getBoundingClientRect().width):null,style:sp?sp.getAttribute('style'):null};});
  const paused=document.querySelector('.ap-tile.is-paused');const pr=paused?paused.getBoundingClientRect():null;
  const cs=paused?getComputedStyle(paused,'::after'):null;
  return {bars:paused?{tile:{x:Math.round(pr.x),y:Math.round(pr.y),w:Math.round(pr.width),h:Math.round(pr.height)},after:{top:cs.top,right:cs.right,pos:cs.position}}:null,
   filters:d=>d};
 }),null,1));
}finally{await b?.close();v?.kill();server.kill()}
