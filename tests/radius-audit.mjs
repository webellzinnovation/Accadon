/* Concentric corners: for every rounded element inside a rounded container, the
   child should read as parallel to the parent, i.e. parent radius minus the gap.
   Prints each pair, what it is now, and what concentric would be. */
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
 const p=await (await b.newContext()).newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 const out=[];
 for(const page of ['dashboard','players','assessments','subscriptions','account']){
  await p.goto('http://127.0.0.1:5173/academy/'+page);await p.waitForTimeout(1600);
  const found=await p.evaluate(()=>{
   const px=(v)=>parseFloat(v)||0;
   const res=[];
   for(const el of document.querySelectorAll('main *')){
    const cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden')continue;
    const r=px(cs.borderTopLeftRadius);
    if(r<=0)continue;
    const box=el.getBoundingClientRect();
    if(box.width<8||box.height<8)continue;
    // nearest rounded ancestor that actually contains it with padding
    let par=el.parentElement;
    while(par&&par!==document.body){
     const pcs=getComputedStyle(par);
     const pr=px(pcs.borderTopLeftRadius);
     if(pr>0&&par.getBoundingClientRect().width>box.width+2){break}
     par=par.parentElement;
    }
    if(!par||par===document.body)continue;
    const pcs=getComputedStyle(par);
    const pr=px(pcs.borderTopLeftRadius);
    const pb=par.getBoundingClientRect();
    const gap=Math.min(box.left-pb.left,pb.right-box.right,box.top-pb.top,pb.bottom-box.bottom);
    if(gap<0||gap>40)continue;
    const cls=String(el.className||'');const tag=el.tagName.toLowerCase();
    // the nested rule governs nested surfaces (cards, panels, rows, sheets), not
    // chips, inputs, buttons or avatars, whose radius comes from the size scale
    const isSurface=/card|panel|sheet|tile|row|acc|box|list|stat|surface|field/.test(cls)&&!/paid|unpaid|neutral|count|chip|avatar|button|icon/.test(cls);
    if(!isSurface)continue;
    const want=Math.max(6,pr-gap);
    const off=Math.abs(r-want);
    if(off>2)res.push({el:el.className?String(el.className).slice(0,26):el.tagName.toLowerCase(),now:+r.toFixed(1),parent:par.className?String(par.className).slice(0,20):par.tagName.toLowerCase(),parentR:+pr.toFixed(1),gap:+gap.toFixed(1),want:+want.toFixed(1)});
   }
   return res;
  });
  out.push({page,found});
 }
 console.log(JSON.stringify(out,null,1));
}finally{await b?.close();v?.kill();server.kill()}
