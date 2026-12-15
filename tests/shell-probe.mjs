import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
await p.goto('http://127.0.0.1:5173/partner');
await p.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
await p.getByRole('button',{name:/Sign in/}).click();
await p.locator('.live-role').waitFor();
console.log(JSON.stringify(await p.evaluate(()=>{
 const sh=document.querySelector('.live-shell'),sb=document.querySelector('.live-sidebar'),mn=document.querySelector('.live-main');
 const g=e=>e?{d:getComputedStyle(e).display,cols:getComputedStyle(e).gridTemplateColumns,w:e.getBoundingClientRect().width,x:e.getBoundingClientRect().x}:null;
 return {shell:g(sh),sidebar:g(sb),main:g(mn),docW:document.documentElement.scrollWidth,vw:innerWidth};
}),null,1));
await b.close();server.kill();vite.kill();
