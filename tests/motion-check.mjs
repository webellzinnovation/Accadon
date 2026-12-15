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
 const tileAnim=await p.locator('.ap-tile').first().evaluate(el=>getComputedStyle(el).animationName+' '+getComputedStyle(el).animationDuration);
 await p.locator('.ap-tile .ap-icon-btn[title=Pause]').first().click();await p.waitForTimeout(350);
 const flash=await p.locator('.ap-flash').first().evaluate(el=>({text:el.textContent,anim:getComputedStyle(el).animationName}));
 await p.screenshot({path:'artifacts/ws/motion-flash.png'});
 await p.goto('http://127.0.0.1:5173/academy/assessments');await p.waitForTimeout(2000);
 const row=p.locator('.ap-rows li').filter({hasText:'No assessment recorded yet'}).first();
 await row.locator('button',{hasText:'Assess'}).click();await p.waitForTimeout(400);
 await p.locator('.app-dialog button',{hasText:'Save assessment'}).click();await p.waitForTimeout(700);
 const cel=await p.locator('.celebration').count();const celText=cel?await p.locator('.celebration-card b').innerText():'none';
 await p.screenshot({path:'artifacts/ws/motion-celebration.png'});
 console.log('tile animation:',tileAnim);
 console.log('flash:',JSON.stringify(flash));
 console.log('celebration nodes:',cel,'| headline:',celText);
 const reduced=await b.newContext({reducedMotion:'reduce'});const rp=await reduced.newPage();await rp.setViewportSize({width:1280,height:900});
 await rp.goto('http://127.0.0.1:5173/signin-as');await rp.locator('.signin-as-group').first().waitFor();
 await rp.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await rp.goto('http://127.0.0.1:5173/academy/players');await rp.waitForTimeout(2000);
 const reducedAnim=await rp.locator('.ap-tile').first().evaluate(el=>getComputedStyle(el).animationName);
 console.log('tile animation:',tileAnim);
 console.log('flash:',JSON.stringify(flash));
 console.log('celebration nodes:',cel,'| headline:',celText);
 console.log('reduced-motion tile animation:',reducedAnim);
}finally{await b?.close();v?.kill();server.kill()}
