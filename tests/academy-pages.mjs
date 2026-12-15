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
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 const open=async(label)=>{await p.goto('http://127.0.0.1:5173/academy/'+label.toLowerCase());await p.waitForTimeout(2200);};
 const shots=async(name)=>{await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200);await p.screenshot({path:`artifacts/ws/${name}-390-top.png`});
  await p.evaluate(()=>window.scrollTo(0,760));await p.waitForTimeout(250);await p.screenshot({path:`artifacts/ws/${name}-390-scrolled.png`});};
 for(const [label,name] of [['Players','players'],['Assessments','assessments'],['Subscriptions','subscriptions']]){
  await open(label);await shots(name);
  if(label==='Players'){await p.evaluate(()=>window.scrollTo(0,0));await p.locator('.ap-toggle-view button',{hasText:'List'}).click();await p.waitForTimeout(400);await p.screenshot({path:'artifacts/ws/players-390-list.png'});await p.evaluate(()=>window.scrollTo(0,900));await p.waitForTimeout(300);await p.screenshot({path:'artifacts/ws/players-390-list-scrolled.png'});await p.locator('.ap-toggle-view button',{hasText:'Tiles'}).click();await p.waitForTimeout(300)}
  console.log('nav:',(await p.locator('.app-nav button').allInnerTexts()).join('|'));
  console.log('active:',await p.locator('.app-nav button[aria-current=page]').allInnerTexts());
  const txt=await p.locator('.app-content').innerText();
  console.log(name,'| chars',txt.length,'| head:',txt.split('\n').slice(0,3).join(' / '));
 }
 const d=await ctx.newPage();await d.setViewportSize({width:1440,height:1000});
 for(const [label,name] of [['Players','players'],['Assessments','assessments'],['Subscriptions','subscriptions']]){
  await d.goto('http://127.0.0.1:5173/academy/'+name);await d.waitForTimeout(2200);
  await d.screenshot({path:`artifacts/ws/${name}-desktop.png`});
  if(name==='players'){await d.locator('.ap-toggle-view button',{hasText:'List'}).click();await d.waitForTimeout(500);await d.screenshot({path:'artifacts/ws/players-desktop-list.png'});console.log('list cols:',await d.locator('.ap-list-row').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns));console.log('email cell:',await d.locator('.ap-list-row .ap-cell-contact small').last().evaluate(el=>({txt:el.textContent,ws:getComputedStyle(el).whiteSpace,sw:el.scrollWidth,cw:el.clientWidth})))}
 }
 console.log('shots written');
}finally{await b?.close();v?.kill();server.kill()}
