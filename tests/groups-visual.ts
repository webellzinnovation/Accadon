// TEST-ONLY: visual check for groups + elimination: league tables on console and public, score popup.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/groups',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:5173/partner');
 await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor();
 const apiH={'Origin':'http://127.0.0.1:5173'};
 const tlist=(await (await page.request.get('http://127.0.0.1:5173/api/live/tournaments')).json()) as {tournaments:{id:string;name:string}[]};
 const tid=tlist.tournaments.find(t=>t.name==='Groups Cup 8')!.id;
 const entries=((await (await page.request.get('http://127.0.0.1:5173/api/live/entries')).json()) as {entries:{id:string;tournament_id:string;status:string}[]}).entries.filter(e=>e.tournament_id===tid&&e.status==='accepted');
 assert.equal(entries.length,8);
 for(let i=0;i<8;i++){const r=await page.request.patch(`http://127.0.0.1:5173/api/live/entries/${entries[i].id}`,{headers:apiH,data:{seed:i+1}});assert(r.ok(),'seed saved')}
 const gen=await page.request.post(`http://127.0.0.1:5173/api/live/tournaments/${tid}/draw`,{headers:apiH,data:{groups:2}});assert(gen.ok(),'draw generated');
 const view=((await (await page.request.get(`http://127.0.0.1:5173/api/live/tournaments/${tid}/draw`)).json()) as {matches:{id:string;group_label:string|null;player_a_name:string|null;player_b_name:string|null}[]}).matches;
 const num=(n:string)=>Number(n.split(' ')[1]);
 for(const m of view.filter(m=>m.group_label)){const aWins=num(m.player_a_name!)>num(m.player_b_name!);
  const r=await page.request.post(`http://127.0.0.1:5173/api/live/matches/${m.id}/score`,{headers:apiH,data:{sets:[{a:11,b:5},{a:8,b:11},{a:11,b:7}].map(g=>aWins?g:{a:g.b,b:g.a})}});assert(r.ok(),'group match scored');}
 // console: group tables + matches + knockout
 const card=page.locator('.live-record',{hasText:'Groups Cup 8'});
 await card.getByRole('button',{name:'Draw & scoring ↗'}).click();
 await page.getByRole('heading',{name:'Group A',exact:true}).waitFor();
 await page.waitForTimeout(700);
 await page.screenshot({path:'artifacts/groups/panel-1440.png',fullPage:true});
 // popup open state on a seeded semifinal
 const ko=page.locator('.draw-round',{hasText:'Knockout'});
 await ko.locator('.draw-match').first().getByRole('button',{name:'Result ↗',exact:true}).click();
 await page.getByRole('dialog').waitFor();await page.waitForTimeout(300);
 await page.screenshot({path:'artifacts/groups/popup-1440.png'});
 await page.getByRole('button',{name:'Close detail',exact:true}).click();
 // public page: tables on Matches tab, knockout bracket on Draw tab
 for(const width of [1440,390]){
  const pub=await browser.newPage({viewport:{width,height:1000}});const perr:string[]=[];pub.on('pageerror',e=>perr.push(e.message));
  await pub.goto(`http://127.0.0.1:5173/#/t/${tid}`);
  await pub.getByRole('heading',{name:'Group A',exact:true}).waitFor();
  await pub.waitForTimeout(500);
  await pub.screenshot({path:`artifacts/groups/public-matches-${width}.png`,fullPage:true});
  await pub.getByRole('tab',{name:'Draw',exact:true}).click();
  await pub.getByText('Semi-finals',{exact:true}).first().waitFor();
  await pub.waitForTimeout(500);
  await pub.screenshot({path:`artifacts/groups/public-draw-${width}.png`,fullPage:true});
  assert.deepEqual(perr,[]);
  await pub.close();}
 assert.deepEqual(errors,[]);
 console.log('PASS groups visual');
}finally{server.kill();await browser.close()}}finally{vite.kill()}
