import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const widths=process.argv.slice(2).map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const h=width<500?844:width<900?1024:900;
  const p=await ctx.newPage();await p.setViewportSize({width,height:h});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(2200);
  const report=await p.evaluate(()=>{
   const out={overflow:[],wrapped:[]};
   const root=document.querySelector('.dx')||document.body;
   for(const el of root.querySelectorAll('*')){
    const cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden')continue;
    if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0&&cs.overflowX!=='auto'&&cs.overflowX!=='scroll'){
      out.overflow.push({tag:el.tagName,cls:el.className&&String(el.className).slice(0,60),text:(el.textContent||'').trim().slice(0,40),sw:el.scrollWidth,cw:el.clientWidth});
    }
    const t=(el.textContent||'').trim();
    if(el.children.length===0&&t&&cs.whiteSpace!=='normal'&&cs.lineHeight!=='normal'){
      const lh=parseFloat(cs.lineHeight);
      const r=el.getBoundingClientRect();
      if(lh>0&&r.height>lh*1.6) out.wrapped.push({text:t.slice(0,40),h:+r.height.toFixed(1),lh});
    }
   }
   return out;
  });
  console.log('== '+width+' overflow='+report.overflow.length+' wrapped='+report.wrapped.length);
  console.log(JSON.stringify(report.overflow.slice(0,10)));
  console.log(JSON.stringify(report.wrapped.slice(0,10)));
  const acc=await p.$('.dx-accordion');
  if(acc){await acc.scrollIntoViewIfNeeded();await p.waitForTimeout(400);
   const box=await acc.boundingBox();
   await p.screenshot({path:`artifacts/ws/acc-rm${width}.png`});
   const em=await p.$eval('.dx-accordion .dx-em',e=>{const c=getComputedStyle(e);return {text:e.textContent,font:c.fontFamily,style:c.fontStyle}});
   console.log('accbox',JSON.stringify(box),'em',JSON.stringify(em));}
  const doc=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:window.innerWidth,ov:getComputedStyle(document.querySelector('article.is-mint')).overflowX}));
  console.log('doc',JSON.stringify(doc));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
