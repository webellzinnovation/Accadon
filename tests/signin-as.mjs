import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The test-only sign-in picker: every account grouped by role, one click signing
   in as that person for real, sign out back to the picker, and the routes gone
   entirely when the flag is off. */

const startServer=(flag)=>spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',...(flag?{ACCADON_TEST_SIGNIN:'1'}:{})}});
const waitReady=(srv)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);srv.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let browser,server,vite;
try{
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});

 // 1. with the flag on
 server=startServer(true);vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173/signin-as');
 await p.locator('.signin-as-group').first().waitFor();
 const groups=await p.locator('.signin-as-group h2').allInnerTexts();
 console.log('groups:',groups.map(g=>g.replace(/\s+/g,' ')).join(' | '));
 const cards=await p.locator('.signin-as-card').count();
 console.log('accounts listed:',cards);
 assert(cards>=8,'every seeded account listed');
 assert(groups.some(g=>/Academy admin/.test(g)),'academy admin group');
 assert(groups.some(g=>/Player/.test(g)),'player group');
 await p.screenshot({path:'artifacts/ws/signin-as-desktop.png'});
 const phone=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await phone.goto('http://127.0.0.1:5173/signin-as');
 await phone.locator('.signin-as-group').first().waitFor();
 await phone.screenshot({path:'artifacts/ws/signin-as-390-top.png'});
 await phone.evaluate(()=>window.scrollTo(0,700));
 await phone.waitForTimeout(300);
 await phone.screenshot({path:'artifacts/ws/signin-as-390-scrolled.png'});
 await phone.close();

 // sign in as a player: real session, player home
 const player=p.locator('.signin-as-group').filter({hasText:'Player'}).locator('.signin-as-card').first();
 await player.click();
 await p.waitForURL(/live-preview/,{timeout:15000});
 await p.locator('.live-role').waitFor();
 console.log('landed on:',new URL(p.url()).pathname,'as',await p.locator('.live-sidebar-foot b').innerText());
 assert(/live-preview/.test(p.url()),'player lands on the player workspace');

 // sign out returns to the picker
 await p.getByRole('button',{name:'Sign out'}).click();
 await p.waitForURL(/signin-as/,{timeout:15000});
 await p.locator('.signin-as-group').first().waitFor();
 console.log('after sign out:',new URL(p.url()).pathname);

 // sign in as the academy admin and confirm a different home
 await p.locator('.signin-as-group').filter({hasText:'Academy admin'}).locator('.signin-as-card').first().click();
 await p.waitForURL(/partner/,{timeout:15000});
 await p.locator('.live-role').waitFor();
 console.log('admin landed on:',new URL(p.url()).pathname);
 assert.equal(errors.length,0,errors.join('\n'));
 await p.close();
 server.kill();await new Promise(r=>setTimeout(r,1500));

 // 2. with the flag off the routes are not registered: an authenticated admin
 //    gets 404, not a page and not a hidden button
 server=startServer(false);
 await waitReady(server);
 const ctx=await browser.newContext();
 const login=await ctx.request.post('http://127.0.0.1:5173/api/live/login',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:'draws-admin@example.test',password:'Browser-test-only-password',portal:'partner'}});
 assert.equal(login.status(),200,'signed in for the flag-off check');
 const res=await ctx.request.get('http://127.0.0.1:5173/api/live/test/accounts');
 const signin=await ctx.request.post('http://127.0.0.1:5173/api/live/test/signin',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:'draws-admin@example.test'}});
 console.log('flag off, authenticated:',res.status(),signin.status());
 assert.equal(res.status(),404,'accounts route 404 with the flag off');
 assert.equal(signin.status(),404,'signin route 404 with the flag off');
 console.log('PASS: picker lists every account by role, a click signs in for real and lands on that role home, sign out returns to the picker, and with ACCADON_TEST_SIGNIN unset both routes answer 404 to an authenticated admin.');
}finally{await browser?.close();server?.kill();vite?.kill()}
