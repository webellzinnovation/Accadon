import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';
let browser;
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await p.goto('http://127.0.0.1:5173/partner');
 await p.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
 await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await p.getByRole('button',{name:/Sign in/}).click();
 await p.locator('.live-role').waitFor();
 await p.locator('.live-record').first().waitFor();
 console.log('records before reload:',await p.locator('.live-record').count());
 await p.reload();
 await p.waitForTimeout(3000);
 console.log('url after reload:',p.url());
 console.log('records after reload:',await p.locator('.live-record').count());
 console.log('body:',(await p.locator('body').innerText()).slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/after-reload.png',fullPage:true});
}finally{await browser?.close();server.kill();vite.kill()}
