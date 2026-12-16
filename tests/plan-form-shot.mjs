/* Real mouse clicks (input pipeline, hit-tested), not dispatched events. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let b,v,step='boot';
/* real mouse click at the centre of the first matching, laid-out button */
const mouseClick=async(p,src,flags='i')=>{
 const box=await p.evaluate(([s,f])=>{const rx=new RegExp(s,f);
  const el=[...document.querySelectorAll('button')].filter(x=>rx.test(x.textContent.trim())&&x.getBoundingClientRect().width>0)[0];
  if(!el)return null;el.scrollIntoView({block:'center'});
  const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,text:el.textContent.trim().slice(0,24)};},[src,flags]);
 if(!box)return {clicked:false};
 await p.mouse.click(box.x,box.y);await sleep(900);return {clicked:true,...box};};
const dial=async p=>p.evaluate(()=>{const d=document.querySelector('dialog.app-dialog');if(!d||!d.open)return{open:false};
 const ins=[...d.querySelectorAll('input')].map(i=>({n:i.getAttribute('name'),v:i.type==='checkbox'?i.checked:i.value}));
 const rows=[...d.querySelectorAll('.plan-feature-row input')].map(i=>i.value);
 const save=[...d.querySelectorAll('button')].find(x=>/^(Save|Create) plan$/.test(x.textContent.trim()));
 const sr=save?save.getBoundingClientRect():null;
 const hitAt=save?document.elementFromPoint(sr.left+sr.width/2,sr.top+sr.height/2):null;
 return{open:true,title:d.getAttribute('aria-label'),inputs:ins,featureRows:rows,
  addFeature:!![...d.querySelectorAll('button')].find(x=>/Add feature line/.test(x.textContent)),
  removeButtons:d.querySelectorAll('.plan-feature-row button').length,
  saveText:save?save.textContent.trim():null,saveInViewport:sr?sr.top>=0&&sr.bottom<=innerHeight:null,
  saveTop:sr?Math.round(sr.top):null,saveHitIsButton:hitAt?(hitAt===save||save.contains(hitAt)):null,
  scrollTop:Math.round(d.scrollTop),dialogScroll:{sh:d.scrollHeight,ch:d.clientHeight},viewportH:innerHeight};});
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
 await p.goto('http://127.0.0.1:5173/app');await sleep(500);
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/superadmin');await sleep(3200);
 step='nav';const nav=await mouseClick(p,'^plans & subscriptions$');await sleep(800);
 step='add';const add=await mouseClick(p,'\\+ add plan');
 const addState=await dial(p);
 await p.screenshot({path:'/downloads/plan-add-390.png'});const addMd5=md5('/downloads/plan-add-390.png');
 await p.keyboard.press('Escape');await sleep(700);
 const closedAfterEsc=await p.locator('dialog.app-dialog').count();
 step='pick';const pick=await p.evaluate(()=>{const cards=[...document.querySelectorAll('.live-record')];
  const withF=cards.map((c,i)=>({i,li:c.querySelectorAll('.plan-features-list li').length,h3:c.querySelector('h3')?.textContent||''}));
  const best=withF.filter(x=>x.li>0)[0];const card=best?cards[best.i]:cards[0];
  card.scrollIntoView({block:'center'});const btn=[...card.querySelectorAll('button')].find(x=>/^Edit plan$/.test(x.textContent.trim()));
  const r=btn.getBoundingClientRect();return {cards:withF,best:best?.i??0,x:r.left+r.width/2,y:r.top+r.height/2,title:card.querySelector('h3')?.textContent||''};});
 await p.mouse.click(pick.x,pick.y);await sleep(1000);
 const editState=await dial(p);
 await p.screenshot({path:'/downloads/plan-edit-390.png'});const editMd5=md5('/downloads/plan-edit-390.png');
 step='add-feature';const addF=await mouseClick(p,'add feature line');
 const afterAddFeature=await dial(p);
 /* scroll the sheet to its end with real wheel input */
 await p.mouse.move(195,500);await p.mouse.wheel(0,600);await sleep(700);
 const atEnd=await dial(p);
 await p.screenshot({path:'/downloads/plan-edit-end-390.png'});const endMd5=md5('/downloads/plan-edit-end-390.png');
 console.log('SHOT '+JSON.stringify({nav,add,addState,addMd5,closedAfterEsc,pickTitle:pick.title,cards:pick.cards,
  editState,editMd5,addF,afterAddFeatureRows:afterAddFeature.featureRows?.length,atEnd,endMd5,errs:errs.slice(0,2)}));
}catch(e){console.error('FAILED at '+step+' :: '+String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
