import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,8000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const th of ['light','dark'])for(const w of [1440,390]){
 const p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
 try{
  await p.addInitScript(t=>localStorage.setItem('accadon:theme',t),th);
  await p.goto('http://127.0.0.1:5173/overview-concept',{waitUntil:'networkidle'});
  await p.waitForTimeout(1200);
  await p.screenshot({path:`artifacts/glass/ov-${th}-${w}.png`,fullPage:true});
  await p.getByRole('button',{name:'Expand sidebar'}).click();
  await p.waitForTimeout(700);
  await p.screenshot({path:`artifacts/glass/ov-${th}-${w}-open.png`,fullPage:true});
  console.log('ok',th,w);
 }catch(e){console.log('fail',th,w,String(e).slice(0,180))}
 await p.close();
}
await b.close();v.kill();
