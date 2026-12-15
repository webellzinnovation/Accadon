/* The public event page as a visitor: which colours it paints, whether the
   bracket rail overflows there too, and whether any contact detail reaches the
   payload or the DOM. */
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
 const mk=async(role,width=390)=>{const c=await b.newContext({viewport:{width,height:844}});const p=await c.newPage();
  if(role){await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
   await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
   await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800)}
  return p};
 const admin=await mk('academy_admin');
 const t=await admin.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 const gen=await admin.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.status},t.id);
 const scored=await admin.evaluate(async id=>{const d=await (await fetch(`/api/live/tournaments/${id}/draw`)).json();
  const m=(d.matches||[]).find(x=>x.status==='scheduled'&&x.player_a&&x.player_b);
  const r=await fetch(`/api/live/matches/${m.id}/score`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({result_type:'played',score_a:11,score_b:7})});return r.status},t.id);
 console.log('SETUP draw',gen,'scored',scored);
 // the payload a visitor's browser receives
 const visitor=await mk(null,390);
 await visitor.goto('http://127.0.0.1:5173/');await visitor.waitForTimeout(600);
 const payload=await visitor.evaluate(async id=>{const r=await fetch(`/api/live/public/tournaments/${id}`);const text=await r.text();
  return {status:r.status,text}},t.id);
 const bad={email:/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,phone:/(\+91[\s-]?)?[6-9]\d{9}\b/,dob:/\b(19|20)\d{2}-\d{2}-\d{2}\b/};
 const hits=Object.entries(bad).filter(([k,re])=>re.test(payload.text)).map(([k])=>k);
 console.log('PUBLIC PAYLOAD',payload.status,'bytes',payload.text.length,'contact hits',JSON.stringify(hits),'keys',JSON.stringify(Object.keys(JSON.parse(payload.text||'{}'))));
 const audit=async(p,label,width)=>{
  await p.setViewportSize({width,height:844});
  const out=await p.evaluate(()=>{
   const hex=c=>{const m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);if(!m)return null;
    const [_,r,g,bb,al]=m;if(al!==undefined&&Number(al)<0.99)return null;
    return '#'+[r,g,bb].map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()};
   const ten=new Set(['#4169F5','#D7FF35','#111111','#FFFFFF','#F7F5F0','#9998A6','#EA87ED','#8EE5F0','#B6F5B9','#F9E99C','#000000']);
   const off={};const shadows=new Set();
   for(const el of document.querySelectorAll('body *')){
    const st=getComputedStyle(el);
    for(const prop of ['color','backgroundColor','borderTopColor','borderLeftColor','outlineColor']){
     const h=hex(st[prop]);if(!h||ten.has(h))continue;
     const k=h+' on '+(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName)+' '+prop;
     off[k]=(off[k]||0)+1}
    if(st.boxShadow&&st.boxShadow!=='none')shadows.add(st.boxShadow.slice(0,40));
    /* gradients are not backgroundColor: read every colour stop in the image */
    const bg=st.backgroundImage;
    if(bg&&bg.includes('gradient')){
     for(const mm of bg.matchAll(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g)){
      const h=hex(mm[0]);if(!h||ten.has(h)){if(!h)continue;continue}
      const k=h+' in a gradient on '+(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName);
      off[k]=(off[k]||0)+1}}}
   const past=[];
   for(const el of document.querySelectorAll('body *')){
    const r=el.getBoundingClientRect();
    if(r.width>0&&r.right>innerWidth+1)past.push({cls:(el.className||'').toString().slice(0,30),right:Math.round(r.right)});
    if((getComputedStyle(el).overflowX==='auto'||getComputedStyle(el).overflowX==='scroll')&&el.scrollWidth>el.clientWidth+1)
     past.push({scroller:(el.className||'').toString().slice(0,30),sw:el.scrollWidth,cw:el.clientWidth});
   }
   /* WCAG contrast: each text element's colour against the nearest painted background */
   const lum=c=>{const m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);if(!m)return null;
    const [r,g,b]=[m[1],m[2],m[3]].map(Number).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});
    return 0.2126*r+0.7152*g+0.0722*b};
   const bgOf=el=>{let n=el;while(n&&n!==document.documentElement){const st=getComputedStyle(n);
    if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)'&&st.backgroundColor!=='transparent')return st.backgroundColor;
    if(st.backgroundImage&&st.backgroundImage.includes('gradient'))return null;n=n.parentElement}return getComputedStyle(document.body).backgroundColor};
   const fails=[];
   for(const el of document.querySelectorAll('body *')){
    if(el.children.length)continue;const st=getComputedStyle(el);
    if(st.display==='none'||st.visibility==='hidden'||Number(st.opacity)===0)continue;
    const t=(el.textContent||'').trim();if(!t)continue;
    const bg=bgOf(el);if(!bg)continue;
    const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)continue;
    const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    const px=parseFloat(st.fontSize),bold=Number(st.fontWeight)>=700;
    const large=px>=24||(bold&&px>=18.66);
    const floor=large?3:4.5;
    if(ratio<floor)fails.push({t:t.slice(0,22),cls:(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName),ratio:Number(ratio.toFixed(2)),fg:st.color,bg,px:Math.round(px)})}
   fails.sort((a,b)=>a.ratio-b.ratio);
   const text=document.body.innerText;
   return {off,shadows:[...shadows].slice(0,4),past:past.slice(0,8),pastCount:past.length,
    textHits:{email:/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text),phone:/(\+91[\s-]?)?[6-9]\d{9}\b/.test(text),dob:/\b(19|20)\d{2}-\d{2}-\d{2}\b/.test(text)},
    bracketCols:document.querySelectorAll('.wttx-bcol, .draw-round').length,
    sample:text.replace(/\s+/g,' ').slice(0,90),contrastFails:fails.length,worst:fails.slice(0,4),byClass:[...new Set(fails.map(f=>f.cls))].slice(0,14)};
  });
  console.log('AUDIT '+label,JSON.stringify(out));
 };
 await visitor.goto('http://127.0.0.1:5173/app#/t/'+t.id);await visitor.waitForTimeout(2600);
 await audit(visitor,'visitor-390',390);
 await visitor.screenshot({path:'artifacts/ws/public-390.png',fullPage:false});
 await audit(visitor,'visitor-768',768);
 await visitor.screenshot({path:'artifacts/ws/public-768.png',fullPage:false});
 const parent=await mk('parent',390);
 await parent.goto('http://127.0.0.1:5173/app#/t/'+t.id);await parent.waitForTimeout(2600);
 await audit(parent,'parent-390',390);
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
