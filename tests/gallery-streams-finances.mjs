import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* Gallery, streams and finances end to end: add a photo and see it, go live and
   see it on the public page, record a payment and watch the totals change, then
   reload and find all three still there. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';
const PHOTO='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><rect width="400" height="260" fill="#0f766e"/><text x="200" y="140" font-size="30" text-anchor="middle" fill="#fff" font-family="Arial">Winter Round Robin</text></svg>').toString('base64');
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
 const list=await (await p.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();

 // gallery: a photo through the panel
 await p.getByRole('tab',{name:/^Gallery/}).click();
 await p.locator('.tour-ws-media-add').waitFor();
 await p.getByLabel('Photo caption').fill('Finals day');
 await p.getByLabel('Photo link').fill(PHOTO);
 await p.getByRole('button',{name:'Add photo'}).click();
 await p.locator('.tour-ws-gallery li').first().waitFor();
 assert.equal(await p.locator('.tour-ws-gallery li').count(),1,'photo added');
 await p.screenshot({path:'artifacts/ws/tab-gallery.png'});

 // streams: add a link and go live
 await p.getByRole('tab',{name:/^Streams/}).click();
 await p.getByLabel('Stream label').fill('Court 1 live');
 await p.getByLabel('Stream link').fill('https://example.com/live/court-1');
 await p.getByRole('button',{name:'Add stream'}).click();
 await p.locator('.tour-ws-streams li').first().waitFor();
 await p.getByRole('button',{name:'Go live'}).click();
 await p.waitForTimeout(600);
 assert.match(await p.locator('.tour-ws-streams li').first().innerText(),/live/,'stream is live');
 await p.screenshot({path:'artifacts/ws/tab-streams.png'});

 // finances: record a fee, then mark it paid
 await p.getByRole('tab',{name:/^Finances/}).click();
 await p.getByLabel('Money label').fill('Entry fee · Draws Player 1');
 await p.getByLabel('Amount in rupees').fill('500');
 await p.getByRole('button',{name:'Record'}).click();
 await p.locator('.tour-page-table tbody tr').first().waitFor();
 const dueBefore=await p.locator('.tour-ws-facts dd').nth(1).innerText();
 assert.match(dueBefore,/500/,'amount due counts the new fee');
 await p.getByRole('button',{name:'Mark paid'}).click();
 await p.waitForTimeout(700);
 const paidAfter=await p.locator('.tour-ws-facts dd').first().innerText();
 assert.match(paidAfter,/500/,'paid total counts the fee');
 await p.screenshot({path:'artifacts/ws/tab-finances.png'});

 // public page shows the live stream and the photo
 await p.goto(`http://127.0.0.1:5173/#/t/${rr.id}`);
 await p.locator('.pub-hero').waitFor();
 await p.waitForTimeout(600);
 assert.equal(await p.locator('.pub-live').count(),1,'live banner on the public page');
 assert.equal(await p.locator('.pub-gallery li').count(),1,'photo on the public page');
 await p.screenshot({path:'artifacts/ws/public-live-and-photo.png'});

 // reload: all three still there
 await p.goto('http://127.0.0.1:5173/partner');
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 await p.getByRole('tab',{name:/^Gallery/}).click();
 await p.locator('.tour-ws-gallery li').first().waitFor();
 assert.equal(await p.locator('.tour-ws-gallery li').count(),1,'photo survived');
 await p.getByRole('tab',{name:/^Streams/}).click();
 assert.match(await p.locator('.tour-ws-streams li').first().innerText(),/live/,'stream still live');
 await p.getByRole('tab',{name:/^Finances/}).click();
 assert.match(await p.locator('.tour-ws-facts dd').first().innerText(),/500/,'paid total survived');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: photo added and shown, stream added and live, fee recorded and paid with totals following, all three on the public page, all three still there after a reload.');
}finally{await browser?.close();server.kill();vite.kill()}
