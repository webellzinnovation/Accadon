import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
const widths=process.argv.slice(2).map(Number);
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
  await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
  await p.getByRole('button',{name:/list/i}).first().click();await p.waitForTimeout(700);
  await p.screenshot({path:`artifacts/ws/list-rm${width}.png`});
  const probe=await p.evaluate(()=>{
   const row=document.querySelector('.ap-list-row');if(!row)return {error:'no row'};
   const pick=el=>{if(!el)return null;const c=getComputedStyle(el);return {tag:el.tagName,cls:el.className,td:c.textDecorationLine,borderB:c.borderBottomWidth+' '+c.borderBottomStyle+' '+c.borderBottomColor,bg:c.backgroundImage,h:Math.round(el.getBoundingClientRect().height)}};
   const rows=[...document.querySelectorAll('.ap-list-row')].slice(0,3).map(r=>Math.round(r.getBoundingClientRect().height));
   const head=document.querySelector('.ap-list-head');
   return {rowH:Math.round(row.getBoundingClientRect().height),first3:rows,b:pick(row.querySelector('.ap-row-name b')),small:pick(row.querySelector('.ap-row-name small')),headShown:head?getComputedStyle(head).display:'absent',name:pick(row.querySelector('.ap-row-name')),sub:pick(row.querySelector('.ap-row-sub')),controls:row.querySelectorAll('button').length};
  });
  console.log('LIST',width,JSON.stringify(probe));
  await p.locator('.ap-list-row .ap-icon-btn').first().click();await p.waitForTimeout(900);
  const sheet=await p.evaluate(()=>{
   const d=document.querySelector('dialog.app-dialog');if(!d)return {error:'no dialog'};
   const r=d.getBoundingClientRect(),c=getComputedStyle(d);
   return {w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),bottomGap:Math.round(window.innerHeight-r.bottom),padTop:c.paddingTop,padBottom:c.paddingBottom,scrollH:d.scrollHeight,clientH:d.clientHeight,canScroll:d.scrollHeight>d.clientHeight+4,marker:d.dataset.scrollEnd||'unset',mask:(c.maskImage||c.webkitMaskImage||'none').slice(0,60)};
  });
  console.log('SHEET',width,JSON.stringify(sheet));
  await p.screenshot({path:`artifacts/ws/sheet-rm${width}.png`});
  const d2=await p.$('dialog.app-dialog');if(d2){await p.evaluate(()=>{const d=document.querySelector('dialog.app-dialog');d.scrollTop=d.scrollHeight});await p.waitForTimeout(500);
   await p.screenshot({path:`artifacts/ws/sheet-rm${width}-end.png`});
   const end=await p.evaluate(()=>{const d=document.querySelector('dialog.app-dialog');return {marker:d.dataset.scrollEnd||'unset',scrollTop:Math.round(d.scrollTop)}});
   console.log('SHEETEND',width,JSON.stringify(end));}
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
