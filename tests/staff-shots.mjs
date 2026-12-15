import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';
let browser;
const signIn=async(p,email)=>{await p.goto('http://127.0.0.1:5173/partner');await p.getByLabel('Email',{exact:true}).fill(email);await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await p.getByRole('button',{name:/Sign in/}).click();await p.locator('.live-role').waitFor()};
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const admin=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];admin.on('pageerror',e=>errors.push(e.message));
 await signIn(admin,'draws-admin@example.test');
 const H={Origin:'http://127.0.0.1:5173'};
 const list=await (await admin.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 await admin.context().request.post(`${API}/tournaments/${rr.id}/draw`,{headers:H,data:{}});
 await admin.context().request.post(`${API}/tournaments/${rr.id}/venues`,{headers:H,data:{name:'Hall A',address:'Pune'}});
 const venues=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/venues`)).json();
 const venueId=venues.venues[0].id;
 for(const n of ['Table 1','Table 2'])await admin.context().request.post(`${API}/venues/${venueId}/courts`,{headers:H,data:{name:n,kind:'table'}});
 const after=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/venues`)).json();
 const table1=after.venues[0].courts.find(c=>c.name==='Table 1');

 // two fixtures: one on Table 1, one on Table 2
 const draw=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/draw`)).json();
 const playable=draw.matches.filter(m=>m.player_a&&m.player_b&&m.status==='scheduled').slice(0,2);
 await admin.context().request.patch(`${API}/matches/${playable[0].id}/schedule`,{headers:H,data:{court:'Table 1'}});
 await admin.context().request.patch(`${API}/matches/${playable[1].id}/schedule`,{headers:H,data:{court:'Table 2'}});

 // assign draws-p1 as the umpire at Table 1, through the UI
 await admin.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await admin.locator('.tour-ws-tabs').waitFor();
 await admin.getByRole('tab',{name:/^Settings/}).click();
 await admin.getByLabel("Person's email").fill('draws-p1@example.test');
 await admin.getByRole('combobox',{name:'Role'}).selectOption('umpire');
 await admin.getByRole('combobox',{name:'Table'}).selectOption(table1.id);
 await admin.getByRole('button',{name:'Add',exact:true}).click();
 await admin.locator('.tour-ws-staff-list li').first().waitFor();
 const chip=await admin.locator('.tour-ws-staff-list li .ui-chip').first().innerText();
 assert.match(chip,/Umpire · Table 1/);
 await admin.screenshot({path:'artifacts/ws/settings-roles.png',fullPage:true});

 // the umpire's own account: scores at their table, refused at another
 const umpCtx=await browser.newContext();
 const login=await umpCtx.request.post(API+'/login',{headers:H,data:{email:'draws-p1@example.test',password:'Browser-test-only-password'}});
 assert.equal(login.status(),200,'umpire signed in');
 const ump={context:()=>umpCtx};
 const own=(await ump.context().request.post(`${API}/matches/${playable[0].id}/score`,{headers:H,data:{result_type:'played',sets:[{a:11,b:5}]}})).status();
 const other=(await ump.context().request.post(`${API}/matches/${playable[1].id}/score`,{headers:H,data:{result_type:'played',sets:[{a:11,b:5}]}})).status();
 console.log('umpire scores own table:',own,'| other table:',other);
 assert.equal(own,200,'umpire may score at their own table');
 assert.equal(other,404,'umpire may not score at another table');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: umpire assigned to Table 1 through the UI, scored a Table 1 fixture, refused a Table 2 fixture.');
}finally{await browser?.close();server.kill();vite.kill()}
