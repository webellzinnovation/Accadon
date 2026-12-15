import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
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
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2200);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1800);
 const out=await p.evaluate(()=>{
  const grey=[];const bgOf=el=>{let n=el;while(n&&n!==document.documentElement){const st=getComputedStyle(n);
   if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)')return {bg:st.backgroundColor,at:(n.className||'').toString().split(' ')[0]||n.tagName};
   if(st.backgroundImage&&st.backgroundImage.includes('gradient'))return {bg:null,at:(n.className||'').toString().split(' ')[0]||n.tagName};
   n=n.parentElement}return {bg:getComputedStyle(document.body).backgroundColor,at:'body'}};
  for(const el of document.querySelectorAll('body *')){
   const st=getComputedStyle(el);
   if(st.color.replace(/\s/g,'')!=='rgb(153,152,166)')continue;
   const own=(el.textContent||'').trim();
   grey.push({tag:el.tagName,cls:(el.className||'').toString().slice(0,30),text:own.slice(0,24),
    children:el.children.length,display:st.display,vis:st.visibility,opacity:st.opacity,
    px:Math.round(parseFloat(st.fontSize)),weight:st.fontWeight,resolved:bgOf(el)})}
  return grey.slice(0,14)});
 console.log('GREY',JSON.stringify(out,null,0));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
