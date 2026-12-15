import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const widths=process.argv.slice(2).map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const p=await ctx.newPage();await p.setViewportSize({width,height:width<500?844:900});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(2000);
  const o=await p.evaluate(()=>{
   const card=document.querySelector('.dx-chips');if(!card)return null;
   const cs=getComputedStyle(card);const cb=card.getBoundingClientRect();
   const cells=[...card.children].map(c=>c.getBoundingClientRect());
   const first=card.children[0];
   const label=first.firstElementChild.getBoundingClientRect();
   const lastCell=card.children[card.children.length-1];
   const pb=lastCell.lastElementChild?lastCell.lastElementChild.getBoundingClientRect():null;
   const pb2=[...lastCell.children].map(c=>Math.round(cb.bottom-c.getBoundingClientRect().bottom));
   const rows=[...new Set(cells.map(c=>Math.round(c.top)))].sort((a,b)=>a-b);
   const cols=[...new Set(cells.map(c=>Math.round(c.left)))].sort((a,b)=>a-b);
   return {pad:cs.padding,gap:cs.gap,cols:cs.gridTemplateColumns.split(' ').length,
    labelTop:Math.round(label.top-cb.top),pctBottom:pb?Math.round(cb.bottom-pb.bottom):null,pctBottomAll:pb2,
    rowGap:rows.length>1?Math.round(rows[1]-rows[0]-cells[0].height):null,
    colGap:cols.length>1?Math.round(cols[1]-cols[0]-cells[0].width):null};
  });
  console.log('CHIPS',width,JSON.stringify(o));
  await p.screenshot({path:`artifacts/ws/dash-rm${width}.png`});
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
