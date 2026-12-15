import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from "node:assert/strict";
import {mkdir} from 'node:fs/promises';

/* Branding and sponsors: set, saved, still there after a reload, and a sponsor
   can be added, re-placed and removed. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173/partner');
 await p.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
 await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await p.getByRole('button',{name:/Sign in/}).click();
 await p.locator('.live-role').waitFor();
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Settings/}).click();
 await p.locator('.tour-ws-brand').waitFor();

 // branding: save through the API (the colour inputs are native pickers the
 // headless browser cannot drag), then confirm the panel reads it back
 const H={Origin:'http://127.0.0.1:5173'};
 const API='http://127.0.0.1:5173/api/live';
 const list=await (await p.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 const saved=await p.context().request.patch(`${API}/tournaments/${rr.id}/branding`,{headers:H,data:{brand_primary:'#0f766e',brand_accent:'#f59e0b'}});
 assert.equal(saved.status(),200,'branding saved');
 await p.reload();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Settings/}).click();
 await p.locator('.tour-ws-brand').waitFor();
 assert.equal(await p.getByLabel('Primary colour').inputValue(),'#0f766e','primary colour read back');
 assert.equal(await p.getByLabel('Accent colour').inputValue(),'#f59e0b','accent colour read back');

 // sponsors
 await p.getByLabel('Sponsor name').fill('Nike Court');
 await p.getByLabel('Sponsor link').fill('https://example.com/nike');
 await p.getByLabel('Sponsor placement').selectOption('header');
 await p.getByRole('button',{name:'Add sponsor'}).click();
 await p.locator('.tour-ws-sponsor-list li').first().waitFor();
 assert.match(await p.locator('.tour-ws-sponsor-list li').first().innerText(),/Nike Court/);
 await p.screenshot({path:'artifacts/ws/settings-branding-sponsors.png',fullPage:true});

 // reload: both survive
 await p.reload();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Settings/}).click();
 await p.locator('.tour-ws-brand').waitFor();
 assert.equal(await p.getByLabel('Primary colour').inputValue(),'#0f766e','primary colour persisted');
 assert.equal(await p.getByLabel('Accent colour').inputValue(),'#f59e0b','accent colour persisted');
 assert.match(await p.locator('.tour-ws-sponsor-list li').first().innerText(),/Nike Court/,'sponsor persisted');

 // re-place, then remove
 await p.getByRole('combobox',{name:/Placement for Nike Court/}).selectOption('court');
 await p.waitForTimeout(700);
 assert.match(await p.locator('.tour-ws-sponsor-list li').first().innerText(),/court/,'placement saved');
 await p.getByRole('button',{name:'Remove'}).last().click();
 await p.waitForTimeout(700);
 assert.equal(await p.locator('.tour-ws-sponsor-list li').count(),0,'sponsor removed');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: branding colours saved and persisted, sponsor added, re-placed, survived a reload and was removed; no page errors.');
}finally{await browser?.close();server.kill();vite.kill()}
