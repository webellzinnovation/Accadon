import {chromium} from 'playwright';import {spawn} from 'node:child_process';import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 await mkdir('artifacts/ws',{recursive:true});
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext({reducedMotion:'reduce'});
 const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 const signIn=async e=>{await p.evaluate(async x=>{await fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:x})})},e)};
 const shot=async(path)=>{await p.waitForTimeout(1800);await p.evaluate(()=>{const b=document.querySelector('.app-menu-toggle');if(b&&b.getAttribute('aria-expanded')==='false')b.click()});await p.waitForTimeout(400);await p.screenshot({path})};
 const metrics=async()=>p.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);const r=e.getBoundingClientRect();return{w:Math.round(r.width),h:Math.round(r.height),font:c.fontSize,weight:c.fontWeight,radius:c.borderRadius,bg:c.backgroundColor,pad:c.padding}};return{sidebar:q('.app-sidebar'),nav:q('.app-nav button'),badge:q('.app-role-badge'),foot:q('.app-sidebar-foot'),topbar:q('.app-topbar'),brand:q('.app-sidebar-brand small')}});
 await signIn('draws-admin@example.test');await p.goto('http://127.0.0.1:5173/app');
 await shot('artifacts/ws/shell-academy-390.png');
 const a=await metrics();
 await signIn('synthetic-admin@example.test');await p.goto('http://127.0.0.1:5173/superadmin');
 await shot('artifacts/ws/shell-superadmin-390.png');
 const s2=await metrics();
 console.log('academy',JSON.stringify(a));
 console.log('superadmin',JSON.stringify(s2));
 const same=JSON.stringify(a)===JSON.stringify(s2);
 const desk=await ctx.newPage();await desk.setViewportSize({width:1440,height:900});
 await signIn('draws-admin@example.test');
 await desk.goto('http://127.0.0.1:5173/app');await desk.waitForTimeout(1600);
 await desk.screenshot({path:'artifacts/ws/shell-academy-desktop.png'});
 await signIn('synthetic-admin@example.test');
 await desk.goto('http://127.0.0.1:5173/superadmin');await desk.waitForTimeout(1600);
 await desk.screenshot({path:'artifacts/ws/shell-superadmin-desktop.png'});
 console.log('identical geometry and type:',same);
}finally{await b?.close();v?.kill();server.kill()}
