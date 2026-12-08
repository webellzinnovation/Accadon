import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const s=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});await new Promise(r=>setTimeout(r,7000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
async function login(p,th,email,portal){await p.addInitScript(t=>localStorage.setItem('accadon:theme',t),th);await p.goto('http://127.0.0.1:5173/'+portal);await p.getByLabel('Email',{exact:true}).fill(email);await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await p.getByRole('button',{name:'Sign in ↗',exact:true}).click();await p.waitForTimeout(2500)}
for(const th of ['light','dark'])for(const w of [1440,390]){
 let p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(8000);
 try{await login(p,th,'synthetic-admin@example.test','superadmin');const nav=p.getByRole('navigation',{name:'Superadmin console'});
 for(const [n,f] of [['Academies','academies'],['Plans','plans']]){await nav.getByRole('button',{name:new RegExp(n)}).click({force:true});await p.waitForTimeout(700);await p.screenshot({path:`artifacts/glass/ap-${f}-${th}-${w}.png`,fullPage:true})}}catch(e){console.log('super',th,w,String(e).slice(0,120))}
 await p.close();
 p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(8000);
 try{await login(p,th,'draws-admin@example.test','partner');await p.getByRole('button',{name:/Subscription/}).first().click({force:true});await p.waitForTimeout(800);await p.screenshot({path:`artifacts/glass/sub-${th}-${w}.png`,fullPage:true});await p.getByRole('button',{name:/Student requests/}).click({force:true});await p.waitForTimeout(900);await p.screenshot({path:`artifacts/glass/sr-${th}-${w}.png`,fullPage:true});
 if(th==='light'&&w===1440){await p.getByRole('button',{name:'Accept'}).first().click();await p.waitForTimeout(900);await p.screenshot({path:`artifacts/glass/sr-accepted-${w}.png`,fullPage:true})}}catch(e){console.log('req',th,w,String(e).slice(0,120))}
 await p.close()}
await b.close();v.kill();s.kill();
