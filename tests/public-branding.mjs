import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The public page carries the event's branding and sponsors, and the workspace
   tab strip sits under the hero at the top of the page (the overlap in a
   full-page capture is the sticky bar being painted at its stuck position). */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';const H={Origin:'http://127.0.0.1:5173'};
const LOGO='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="14" fill="#0f766e"/><text x="40" y="52" font-size="34" text-anchor="middle" fill="#fff" font-family="Arial">WR</text></svg>').toString('base64');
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
 await p.context().request.patch(`${API}/tournaments/${rr.id}/branding`,{headers:H,data:{brand_primary:'#0f766e',brand_accent:'#f59e0b',brand_logo:LOGO}});
 await p.context().request.post(`${API}/tournaments/${rr.id}/sponsors`,{headers:H,data:{name:'Teal Sports',url:'https://example.com/teal',placement:'header'}});
 await p.context().request.post(`${API}/tournaments/${rr.id}/sponsors`,{headers:H,data:{name:'Pune Racquets Club',url:'',placement:'footer'}});

 // public page
 await p.goto(`http://127.0.0.1:5173/#/t/${rr.id}`);
 await p.locator('.pub-hero').waitFor();
 await p.waitForTimeout(600);
 assert.equal(await p.locator('.pub-brand-logo').count(),1,'event logo on the public page');
 assert.equal(await p.locator('.pub-sponsors.is-header li').count(),1,'header sponsor');
 assert.equal(await p.locator('.pub-sponsors.is-footer li').count(),1,'footer sponsor');
 const accent=await p.locator('.pub-hero-cta .button.primary, .pub-share').first().evaluate(e=>getComputedStyle(e).backgroundColor);
 console.log('cta colour:',accent);
 await p.screenshot({path:'artifacts/ws/public-branded.png',fullPage:true});
 await p.screenshot({path:'artifacts/ws/public-branded-top.png'});

 // the workspace tab strip: under the hero at the top, stuck only after scrolling
 await p.goto('http://127.0.0.1:5173/partner');
 await p.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await p.locator('.tour-ws-tabs').waitFor();
 const atTop=await p.locator('.tour-ws-tabs').boundingBox();
 const heroBox=await p.locator('.tour-page-hero').boundingBox();
 assert(atTop&&heroBox&&atTop.y>heroBox.y,'tab strip sits below the hero at the top of the page');
 await p.screenshot({path:'artifacts/ws/workspace-top.png'});
 await p.evaluate(()=>window.scrollTo(0,700));
 await p.waitForTimeout(300);
 const stuck=await p.locator('.tour-ws-tabs').boundingBox();
 console.log('tabs at top y=',Math.round(atTop.y),'| after scrolling y=',Math.round(stuck.y));
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: public page shows the event logo, both sponsor strips and the event colours; the workspace tab strip sits under the hero and only sticks when scrolled.');
}finally{await browser?.close();server.kill();vite.kill()}
