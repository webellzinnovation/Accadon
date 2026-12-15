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
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800);
 const out=await p.evaluate(()=>{
  const parse=c=>{const m=String(c).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);if(!m)return null;return {r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]}};
  const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
  const over=(fg,bg)=>({r:fg.a*fg.r+(1-fg.a)*bg.r,g:fg.a*fg.g+(1-fg.a)*bg.g,b:fg.a*fg.b+(1-fg.a)*bg.b,a:1});
  const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return Number(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2))};
  const em=[...document.querySelectorAll('em')].find(e=>e.textContent.trim()==='desk');
  if(!em)return {found:false};
  let n=em;const stops=[];let base=null,baseAt='';
  while(n&&n!==document.documentElement){const st=getComputedStyle(n);const bi=st.backgroundImage||'';
   if(bi.includes('gradient'))for(const m of bi.matchAll(/rgba?\([^)]+\)/g)){const c=parse(m[0]);if(c)stops.push({...c,from:(n.className||'').toString().split(' ')[0]||n.tagName,bi:bi.slice(0,60)})}
   const bg=parse(st.backgroundColor);
   if(bg&&bg.a>0.001){base=bg;baseAt=(n.className||'').toString().split(' ')[0]||n.tagName;break}
   n=n.parentElement}
  const fg=parse(getComputedStyle(em).color);
  return {found:true,fg,base,baseAt,stops:stops.map(s=>({...s,ratio:ratio(over(fg,s),s)})),
   ratios:{base:base?ratio(over(fg,base),base):null,white:ratio(over(fg,{r:255,g:255,b:255,a:1}),{r:255,g:255,b:255,a:1})}}});
 console.log('INTERNALS',JSON.stringify(out));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,150))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
