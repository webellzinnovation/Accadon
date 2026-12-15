import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
 const before=await p.locator('.ap-tile').count();
 await p.locator('.ap-head button',{hasText:'Add new player'}).click();await p.waitForTimeout(400);
 p.on('response',async r=>{if(r.url().includes('/academy/players')&&r.request().method()==='POST')console.log('POST status',r.status(),(await r.text()).slice(0,300))});
 await p.locator('.app-dialog input[name=name]').fill('Nisha Verifier');
 await p.locator('.app-dialog button',{hasText:'Add player'}).click();
 await p.waitForTimeout(900);
 const cel=await p.locator('.celebration').count();
 const headline=cel?await p.locator('.celebration-card b').innerText():'none';
 const line=cel?await p.locator('.celebration-card small').innerText():'none';
 await p.screenshot({path:'artifacts/ws/motion-celebration.png'});
 const after=await p.locator('.ap-tile').count();
 console.log('dialog error:',await p.locator('.app-dialog .live-error').innerText().catch(()=>'none'));
 console.log(JSON.stringify({before,after,celebrationNodes:cel,headline,line,flash:await p.locator('.ap-flash').innerText().catch(()=>'none')}));
}finally{await b?.close();v?.kill();server.kill()}
