import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The gallery with real pictures: a PNG and a JPEG added through the file input,
   rendered in the tab and on the public page, and still rendered after a reload.
   Proved by pixels - naturalWidth of the <img> - not by a row in the database. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';
let browser;
const rendered=async(page,selector)=>page.locator(selector).evaluateAll(imgs=>imgs.map(i=>({w:i.naturalWidth,h:i.naturalHeight,shown:i.clientWidth>0})));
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
 const list=await (await p.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Gallery/}).click();
 await p.locator('.tour-ws-media-add').waitFor();

 // a real PNG through the file input
 await p.getByLabel('Photo caption').fill('Finals day');
 await p.getByLabel('Photo file').setInputFiles('artifacts/ws/photo.png');
 await p.getByRole('button',{name:'Add photo'}).click();
 await p.locator('.tour-ws-gallery img').first().waitFor();
 // a real JPEG too
 await p.getByLabel('Photo caption').fill('Presentation');
 await p.getByLabel('Photo file').setInputFiles('artifacts/ws/photo.jpg');
 await p.getByRole('button',{name:'Add photo'}).click();
 await p.waitForTimeout(900);

 const tiles=await rendered(p,'.tour-ws-gallery img');
 console.log('gallery tiles:',JSON.stringify(tiles));
 assert.equal(tiles.length,2,'two photo tiles');
 for(const t of tiles){assert(t.w>0&&t.h>0,`photo ${t} has pixels`);assert(t.shown,'photo is visible')}
 assert.equal(await p.locator('.tour-ws-gallery li').filter({hasText:'data:image'}).count(),0,'no data URI printed as text');
 await p.screenshot({path:'artifacts/ws/gallery-pictures.png'});

 // public page renders the same pictures
 await p.goto(`http://127.0.0.1:5173/#/t/${rr.id}`);
 await p.locator('.pub-hero').waitFor();
 await p.waitForTimeout(800);
 const pub=await rendered(p,'.pub-gallery img');
 console.log('public photos:',JSON.stringify(pub));
 assert.equal(pub.length,2,'two photos on the public page');
 for(const t of pub)assert(t.w>0&&t.shown,'public photo has pixels and is visible');
 await p.locator('.pub-gallery').screenshot({path:'artifacts/ws/public-photos.png'});

 // reload both and confirm again
 await p.reload();
 await p.locator('.pub-gallery img').first().waitFor();
 const afterReload=await rendered(p,'.pub-gallery img');
 assert.equal(afterReload.length,2,'public photos after reload');
 for(const t of afterReload)assert(t.w>0,'public photo still has pixels');
 await p.goto('http://127.0.0.1:5173/partner');
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Gallery/}).click();
 await p.locator('.tour-ws-gallery img').first().waitFor();
 const tabAfter=await rendered(p,'.tour-ws-gallery img');
 assert.equal(tabAfter.length,2,'gallery photos after reload');
 for(const t of tabAfter)assert(t.w>0,'gallery photo still has pixels');

 // a bad link is refused with a clear message rather than printed
 await p.getByLabel('Photo link').fill('not-a-link');
 await p.getByRole('button',{name:'Add photo'}).click();
 await p.waitForTimeout(500);
 assert.match(await p.locator('.tour-ws-gallery').locator('xpath=..').innerText(),/link starting with http|not supported/i,'bad link refused');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: a real PNG and JPEG render in the gallery and on the public page, survive a reload on both, and a bad link is refused with a message.');
}finally{await browser?.close();server.kill();vite.kill()}
