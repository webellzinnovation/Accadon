import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* More options: the two registration rules save, survive a reload, and are
   enforced by the entry route rather than only displayed. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';const H={Origin:'http://127.0.0.1:5173'};
let browser;
const signIn=async(page,email,path)=>{
 await page.goto('http://127.0.0.1:5173'+path);
 await page.getByLabel('Email',{exact:true}).fill(email);
 await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await page.getByRole('button',{name:/Sign in/}).click();
 await page.locator('.live-role').waitFor();
};
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});

 const admin=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];admin.on('pageerror',e=>errors.push(e.message));
 await signIn(admin,'draws-admin@example.test','/partner');
 const list=await (await admin.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 const cup=list.tournaments.find(t=>t.name==='Two Category Cup');

 await admin.locator('.live-record').filter({hasText:'Two Category Cup'}).first().getByRole('button',{name:/Open tournament/}).click();
 await admin.locator('.tour-ws-tabs').waitFor();
 await admin.getByRole('tab',{name:/^Settings/}).click();
 await admin.locator('.tour-ws-options').waitFor();
 await admin.getByLabel('Accept entries automatically').check();
 await admin.getByLabel('Entries one player may take').fill('1');
 await admin.getByRole('button',{name:'Save rules'}).click();
 await admin.waitForTimeout(700);
 const savedNote=await admin.locator('.tour-ws-options .tour-page-counts').innerText();
 assert.match(savedNote,/entries accepted on arrival/);
 assert.match(savedNote,/1 entry per player/);
 await admin.screenshot({path:'artifacts/ws/settings-more-options.png',fullPage:true});

 await admin.reload();
 await admin.locator('.tour-ws-tabs').waitFor();
 await admin.getByRole('tab',{name:/^Settings/}).click();
 await admin.locator('.tour-ws-options').waitFor();
 assert.equal(await admin.getByLabel('Entries one player may take').inputValue(),'1','limit persisted across a reload');
 assert.equal(await admin.getByLabel('Accept entries automatically').isChecked(),true,'auto-accept persisted across a reload');

 // enforcement: a player with no entry is accepted on arrival, a second entry is refused
 const cats=await (await admin.context().request.get(`${API}/tournaments/${cup.id}/categories`)).json();
 const openA=cats.categories.find(c=>c.label==='Open A'),openB=cats.categories.find(c=>c.label==='Open B');
 const optNow=await (await admin.context().request.get(`${API}/tournaments/${cup.id}/options`)).json();
 console.log('options now:',JSON.stringify(optNow));
 const p5=await browser.newContext();
 const login=await p5.request.post(API+'/login',{headers:H,data:{email:'draws-p5@example.test',password:'Browser-test-only-password'}});
 assert.equal(login.status(),200,'player signed in');
 const first=await p5.request.post(API+'/entries',{headers:H,data:{tournament_id:cup.id,category_id:openA.id}});
 if(first.status()!==201)console.log('first entry said:',first.status(),await first.text());
 assert.equal(first.status(),201,'first category accepted on arrival');
 const same=await p5.request.post(API+'/entries',{headers:H,data:{tournament_id:cup.id,category_id:openA.id}});
 assert.equal(same.status(),409,'the same category cannot be entered twice');
 assert.match((await same.json()).error,/already entered in this category/);
 const mineNow=await (await p5.request.get(API+'/entries')).json();
 console.log('player sees:',JSON.stringify((mineNow.entries||[]).filter(e=>e.tournament_id===cup.id)));
 const second=await p5.request.post(API+'/entries',{headers:H,data:{tournament_id:cup.id,category_id:openB.id}});
 assert.equal(second.status(),409,'a second category is refused by the per-player limit');
 assert.match((await second.json()).error,/allows 1 entry per player/);
 const mine=await (await admin.context().request.get(`${API}/entries`)).json();
 const entry=mine.entries.find(e=>e.tournament_id===cup.id&&e.status==='accepted'&&e.player_name?.includes('Player 5'));
 assert(entry,'auto-accepted entry is visible to the organiser');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: rules saved, survived a reload, first entry auto-accepted, second entry refused with the limit message, entry visible to the organiser.');
}finally{await browser?.close();server.kill();vite.kill()}
