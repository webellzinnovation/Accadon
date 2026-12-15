import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
const args=process.argv.slice(2);
const widths=args.filter(a=>/^\d+$/.test(a)).map(Number);
const pages=args.filter(a=>!/^\d+$/.test(a));
mkdirSync('artifacts/ws',{recursive:true});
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
  for(const page of pages){
   await p.goto('http://127.0.0.1:5173/academy/'+page);await p.waitForTimeout(2000);
   await p.screenshot({path:`artifacts/ws/${page}-rm${width}.png`});
   const bad=await p.evaluate(()=>{
    const out=[];const root=document.querySelector('.ap')||document.body;
    for(const el of root.querySelectorAll('*')){
     const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')continue;
     const t=(el.textContent||'').trim();
     if(el.children.length===0&&t&&cs.whiteSpace!=='normal'){const lh=parseFloat(cs.lineHeight),r=el.getBoundingClientRect(),mh=parseFloat(cs.minHeight)||0;if(lh>0&&r.height>lh*1.6&&r.height>mh+1)out.push('WRAP '+t.slice(0,32));}
     if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0&&cs.overflowX!=='hidden'&&cs.overflowX!=='clip'){
      const ell=cs.textOverflow==='ellipsis';
      out.push((ell?'ELLIPSIS ':'OVER ')+String(el.className).slice(0,24)+' '+t.slice(0,22)+' '+el.scrollWidth+'/'+el.clientWidth);
     }
    }
    return out.slice(0,8);
   });
   console.log('SHOT',page,width,bad.length?JSON.stringify(bad):'clean');
  }
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
