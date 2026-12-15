import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';const H={Origin:'http://127.0.0.1:5173'};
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
 await p.context().request.patch(API+'/academy/tables',{headers:H,data:{table_count:6}});
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Settings/}).click();
 await p.locator('.tour-ws-venues').waitFor();
 const note=await p.locator('.tour-ws-tables small').innerText();
 const value=await p.locator('.tour-ws-tables input').inputValue();
 console.log('tables field:',value,'| note:',note);
 assert.equal(value,'6');
 assert.match(note,/Inherited from the academy \(6\)/);
 await p.screenshot({path:'artifacts/ws/settings-venues-inherited.png',fullPage:true});
 console.log('PASS: with an academy count of 6 the event shows 6 and the inheritance line.');
}finally{await browser?.close();server.kill();vite.kill()}
