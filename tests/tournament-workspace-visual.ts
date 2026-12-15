import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The ten-section tournament workspace: tab order, real panels, no page
   overflow at three widths, and the two defects this run found - a round robin
   labelled "Semi-finals", and a nowrap tab strip stretching the page at 390. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const TABS=['Home','Participants','Schedule','Standings','All Results','Statistics','Gallery','Streams','Finances','Settings'];
let browser;
try{
 await new Promise<void>((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('fixture timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);resolve()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const seed=await browser.newPage();
 await seed.goto('http://127.0.0.1:5173/partner');
 await seed.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
 await seed.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await seed.getByRole('button',{name:/Sign in/}).click();
 await seed.locator('.live-role').waitFor();
 const list=await (await seed.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json();
 const rr=list.tournaments.find((t:{name:string})=>t.name==='Winter Round Robin');
 const post=(url:string,data:unknown)=>seed.context().request.post('http://127.0.0.1:5173/api/live'+url,{headers:{Origin:'http://127.0.0.1:5173'},data});
 await post(`/tournaments/${rr.id}/draw`,{});
 const draw=await (await seed.context().request.get(`http://127.0.0.1:5173/api/live/tournaments/${rr.id}/draw`)).json();
 const playable=draw.matches.filter((m:{player_a:string|null;player_b:string|null;status:string})=>m.player_a&&m.player_b&&m.status==='scheduled').slice(0,2);
 for(const m of playable)await post(`/matches/${m.id}/score`,{result_type:'played',sets:[{a:11,b:7},{a:11,b:9}]});
 await seed.close();

 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5173/partner');
  await page.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
  await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await page.getByRole('button',{name:/Sign in/}).click();
  await page.locator('.live-role').waitFor();
  await page.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
  await page.locator('.tour-ws-tabs').waitFor();

  const labels=await page.locator('.tour-ws-tabs [role=tab]').allInnerTexts();
  assert.deepEqual(labels.map(l=>l.replace(/\s*\(\d+\)$/,'')),TABS,`tab order at ${width}`);

  for(const tab of TABS){
   await page.getByRole('tab',{name:new RegExp('^'+tab)}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`page overflow on ${tab} at ${width}`);
   assert(await page.getByRole('tab',{name:new RegExp('^'+tab)}).getAttribute('aria-selected')==='true');
  }

  await page.getByRole('tab',{name:/^Schedule/}).click();
  const rounds=await page.locator('.tour-ws-round h3').allInnerTexts();
  assert(rounds.length>0,`fixtures listed at ${width}`);
  for(const r of rounds)assert(!/Semi-finals|Final|Quarter-finals/.test(r),`round robin labelled as a knockout round: ${r}`);

  await page.getByRole('tab',{name:/^Standings/}).click();
  const standingRows=await page.locator('.tour-page-table tbody tr').count();
  assert.equal(standingRows,4,`four players in the round robin table at ${width}`);

  await page.getByRole('tab',{name:/^Statistics/}).click();
  assert.equal(await page.locator('.tour-page-table tbody tr').count(),4,`statistics rows at ${width}`);

  await page.getByRole('tab',{name:/^Settings/}).click();
  assert.equal(await page.locator('.tour-ws-setting').count(),9,`nine settings sections at ${width}`);

  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();
 }
 console.log('PASS: ten tabs in order, every panel free of page overflow at 1440/390/320, round robin labelled by round, four-player standings, statistics from results, nine settings sections, no page errors.');
}finally{await browser?.close();server.kill();vite.kill()}
