/* The create sheet's motion, and the blur it leaves behind: shots plus the
   checks that matter (blur on, blur off after every close route). */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const log=[];
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 const state=async p=>await p.evaluate(()=>{const bd=document.querySelector('.cr-backdrop');const ac=document.querySelector('.app-content');const cs=ac?getComputedStyle(ac):null;return {sheet:!!document.querySelector('.cr-sheet'),backdrop:bd?getComputedStyle(bd).backdropFilter:null,pageTransform:cs?cs.transform:null,hoverThird:(()=>{const b=document.querySelectorAll('.cr-sheet li>button')[2];return b?getComputedStyle(b).backgroundColor:null})()}});

 // 390: at rest with the page blurred
 const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1600);
 const scrollBefore=await p.evaluate(()=>window.scrollY);
 await p.click('.rm-dock-centre');await p.waitForTimeout(500);
 await p.mouse.move(5,5);await p.waitForTimeout(200); // pointer away from the rows, as on a phone
 log.push({shot:'rest 390',state:await state(p)});
 await p.screenshot({path:'artifacts/ws/motion-rest-390.png'});

 // mid drag
 const box=await p.locator('.cr-sheet').boundingBox();
 await p.mouse.move(box.x+box.width/2,box.y+18);await p.mouse.down();
 for(let i=1;i<=6;i++){await p.mouse.move(box.x+box.width/2,box.y+18+i*15);await p.waitForTimeout(30)}
 await p.waitForTimeout(150);
 log.push({shot:'mid drag 390',state:await state(p)});
 await p.screenshot({path:'artifacts/ws/motion-drag-390.png'});

 // release past the threshold -> dismiss, blur gone
 for(let i=1;i<=6;i++){await p.mouse.move(box.x+box.width/2,box.y+18+90+i*22);await p.waitForTimeout(25)}
 await p.mouse.up();await p.waitForTimeout(700);
 log.push({shot:'after dismiss 390',state:await state(p),scrollKept:(await p.evaluate(()=>window.scrollY))===scrollBefore});
 await p.screenshot({path:'artifacts/ws/motion-after-390.png'});

 // close routes: Escape and the back button must not leave the page blurred
 await p.click('.rm-dock-centre');await p.waitForTimeout(400);
 await p.keyboard.press('Escape');await p.waitForTimeout(500);
 log.push({shot:'after escape',state:await state(p)});
 await p.click('.rm-dock-centre');await p.waitForTimeout(400);
 await p.goBack();await p.waitForTimeout(900);
 log.push({shot:'after back button',state:await state(p)});

 // 768 at rest
 const q=await ctx.newPage();await q.setViewportSize({width:768,height:1024});
 await q.goto('http://127.0.0.1:5173/signin-as');await q.locator('.signin-as-group').first().waitFor();
 await q.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await q.goto('http://127.0.0.1:5173/academy/dashboard');await q.waitForTimeout(1600);
 await q.click('.rm-dock-centre');await q.waitForTimeout(500);await q.mouse.move(5,5);await q.waitForTimeout(200);
 log.push({shot:'rest 768',state:await state(q)});
 await q.screenshot({path:'artifacts/ws/motion-rest-768.png'});
 console.log(JSON.stringify(log,null,1));
}finally{await b?.close();v?.kill();server.kill()}
