import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const SHOT=process.env.SHOT||'after';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const srv=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});
await new Promise(r=>setTimeout(r,8000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
async function clip(page,sel,out){
  const box=await page.locator(sel).first().boundingBox();
  if(!box){console.log('no box',sel);return}
  await page.screenshot({path:out,clip:{x:Math.max(0,Math.floor(box.x-10)),y:Math.max(0,Math.floor(box.y-10)),width:Math.ceil(Math.min(box.width+20,1180)),height:Math.ceil(box.height+20)}});
}
async function caseShot(page,name,sel){
  if(SHOT==='after'){
    let mid=false;
    try{await page.waitForFunction(s=>{const e=document.querySelector(s);return e&&e.dataset.revealFinal&&e.textContent!==e.dataset.revealFinal},sel,{timeout:5000});mid=true}catch{}
    if(mid)await clip(page,sel,`artifacts/glass/ev-${name}-mid.png`);
    await page.waitForFunction(s=>{const e=document.querySelector(s);return e&&e.dataset.revealFinal&&e.textContent===e.dataset.revealFinal},sel,{timeout:5000}).catch(()=>{});
    console.log(name,'mid caught:',mid);
  }else{
    await page.waitForTimeout(1200);
  }
  await clip(page,sel,`artifacts/glass/ev-${name}-${SHOT}.png`);
}
for(const w of [1440,390]){
  let p=await b.newPage({viewport:{width:w,height:900}});
  await p.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
  await p.locator('h1').first().waitFor();
  await caseShot(p,`land-${w}`,'h1');
  await p.close();
  p=await b.newPage({viewport:{width:w,height:900}});
  await p.goto('http://127.0.0.1:5173/app',{waitUntil:'domcontentloaded'});
  await p.locator('h1').first().waitFor();
  await caseShot(p,`login-${w}`,'h1');
  await p.close();
}
const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://127.0.0.1:5173/superadmin');
await p.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test');
await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
await p.getByRole('button',{name:'Sign in ↗',exact:true}).click();
await p.locator('.live-page-heading h1').waitFor();
await caseShot(p,'console-1440','.live-page-heading h1');
await p.close();
await b.close();vite.kill();srv.kill();
