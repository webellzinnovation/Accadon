// TEST-ONLY: visual check for the matchday slice (game scores, walkover/retired, seeds, swap) in the console DrawPanel and the public draw page.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/matchday',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:5173/partner');
 await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor();
 const apiH={'Origin':'http://127.0.0.1:5173'};
 const tlist=(await (await page.request.get('http://127.0.0.1:5173/api/live/tournaments')).json()) as {tournaments:{id:string;name:string}[]};
 const tid=tlist.tournaments.find(t=>t.name==='Bracket 8')!.id;
 // seeds 1-8 on the accepted entries, in entry order
 const entries=((await (await page.request.get('http://127.0.0.1:5173/api/live/entries')).json()) as {entries:{id:string;tournament_id:string;status:string}[]}).entries.filter(e=>e.tournament_id===tid&&e.status==='accepted');
 assert.equal(entries.length,8);
 for(let i=0;i<8;i++){const r=await page.request.patch(`http://127.0.0.1:5173/api/live/entries/${entries[i].id}`,{headers:apiH,data:{seed:i+1}});assert(r.ok(),'seed saved')}
 let r=await page.request.post(`http://127.0.0.1:5173/api/live/tournaments/${tid}/draw`,{headers:apiH,data:{}});assert(r.ok(),'draw generated');
 const view=((await (await page.request.get(`http://127.0.0.1:5173/api/live/tournaments/${tid}/draw`)).json()) as {matches:{id:string;round:number;position:number;status:string}[]}).matches;
 const qf=view.filter(m=>m.round===1).sort((a,b)=>a.position-b.position);
 const score=(id:string,data:unknown)=>page.request.post(`http://127.0.0.1:5173/api/live/matches/${id}/score`,{headers:apiH,data});
 assert((await score(qf[0].id,{sets:[{a:11,b:9},{a:8,b:11},{a:11,b:7}]})).ok(),'QF1 by games');
 assert((await score(qf[1].id,{result_type:'walkover',winner_side:'a'})).ok(),'QF2 walkover');
 assert((await score(qf[2].id,{result_type:'retired',winner_side:'b',sets:[{a:11,b:6},{a:7,b:11}]})).ok(),'QF3 retired');
 assert((await score(qf[3].id,{score_a:3,score_b:1})).ok(),'QF4 total');
 const view2=((await (await page.request.get(`http://127.0.0.1:5173/api/live/tournaments/${tid}/draw`)).json()) as {matches:{id:string;round:number;position:number;status:string}[]}).matches;
 const sf=view2.filter(m=>m.round===2).sort((a,b)=>a.position-b.position);
 assert((await score(sf[0].id,{sets:[{a:11,b:5},{a:11,b:5}]})).ok(),'SF1 straight games');
 const sched=await page.request.patch(`http://127.0.0.1:5173/api/live/matches/${sf[1].id}/schedule`,{headers:apiH,data:{scheduled_at:'2026-12-13T10:30:00.000Z',court:'Court 2'}});assert(sched.ok(),'SF2 fixture set');
 // console DrawPanel: seeds + game scores + scoring editor
 await page.getByRole('button',{name:'Draw & scoring ↗',exact:true}).first().waitFor();
 const card=page.locator('.live-record',{hasText:'Bracket 8'});
 await card.getByRole('button',{name:'Draw & scoring ↗'}).click();
 await page.getByText('Seeds',{exact:true}).waitFor();
 await page.waitForTimeout(700);
 await page.screenshot({path:'artifacts/matchday/panel-1440.png',fullPage:true});
 // open the SF2 result dock so the editing pattern is visible
 const sfCard=page.locator('.wttx-node',{hasText:'Player 2'}).last();
 await sfCard.getByRole('button',{name:'Result ↗',exact:true}).click();
 await page.getByRole('dialog').waitFor();await page.waitForTimeout(300);
 await page.screenshot({path:'artifacts/matchday/panel-dock-1440.png',fullPage:true});
 await page.getByRole('button',{name:'Close detail',exact:true}).click();
 await page.setViewportSize({width:390,height:1000});await page.waitForTimeout(400);await page.screenshot({path:'artifacts/matchday/panel-390.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1000});
 // public page: draw tab with game scores, walkover, retired
 for(const width of [1440,390]){
  const pub=await browser.newPage({viewport:{width,height:1000}});const perr:string[]=[];pub.on('pageerror',e=>perr.push(e.message));
  await pub.goto(`http://127.0.0.1:5173/#/t/${tid}`);
  await pub.getByText('Quarter-finals',{exact:true}).first().waitFor();
  await pub.waitForTimeout(900);
  await pub.screenshot({path:`artifacts/matchday/public-draw-${width}.png`,fullPage:true});
  await pub.getByRole('tab',{name:/Matches/}).click();await pub.waitForTimeout(400);
  await pub.screenshot({path:`artifacts/matchday/public-matches-${width}.png`,fullPage:true});
  assert.deepEqual(perr,[]);
  await pub.close();console.log('PASS public matchday',width);}
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS matchday visual');
}finally{server.kill();await new Promise(r=>setTimeout(r,500))}
}finally{await browser?.close();vite.kill()}
