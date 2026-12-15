import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const waitReady=()=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),25000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let browser;
const TABS=['Home','Participants','Schedule','Standings','All Results','Statistics','Gallery','Streams','Finances','Settings'];
try{
 await waitReady();
 for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 for(const [label,width] of [['desktop',1440],['mobile',390]]){
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5173/partner');
  await page.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
  await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await page.getByRole('button',{name:/Sign in/}).click();
  await page.locator('.live-role').waitFor();
  if(label==='desktop'){
   // Seed a draw and two results so Schedule, Standings, Results and Statistics carry real rows.
   const list=await (await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json();
   const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
   const ko=list.tournaments.find(t=>t.name==='Winter Knockout');
   const post=(url,data)=>page.context().request.post('http://127.0.0.1:5173/api/live'+url,{headers:{Origin:'http://127.0.0.1:5173'},data});
   await post(`/tournaments/${rr.id}/draw`,{});
   await post(`/tournaments/${ko.id}/draw`,{});
   for(const t of [rr,ko]){
    const d=await (await page.context().request.get(`http://127.0.0.1:5173/api/live/tournaments/${t.id}/draw`)).json();
    const playable=d.matches.filter(m=>m.player_a&&m.player_b&&m.status==='scheduled').slice(0,2);
    for(const m of playable)await post(`/matches/${m.id}/score`,{result_type:'played',sets:[{a:11,b:7},{a:11,b:9}]});
   }
  }
  if(label==='mobile'){
   await page.screenshot({path:'artifacts/ws/mobile-shell-closed.png'});
   await page.getByRole('button',{name:'Workspace menu'}).click();
   await page.waitForTimeout(200);
   await page.screenshot({path:'artifacts/ws/mobile-shell-open.png'});
   await page.getByRole('navigation',{name:'Live workspace'}).getByRole('button',{name:'Tournament entries'}).click();
   await page.waitForTimeout(400);
   const moved=await page.locator('.live-page-heading h1').innerText();
   console.log('menu navigates to:',moved);
   await page.getByRole('button',{name:'Workspace menu'}).click();
   await page.getByRole('navigation',{name:'Live workspace'}).getByRole('button',{name:'Tournaments'}).click();
   await page.waitForTimeout(400);
  }
  await page.reload();
  const card=page.locator('.live-record').filter({hasText:'Winter Round Robin'}).first();
  await card.getByRole('button',{name:/Open tournament/}).click();
  await page.locator('.tour-ws-tabs').waitFor();
  for(const tab of TABS){
   await page.getByRole('tab',{name:new RegExp('^'+tab)}).click();
   await page.waitForTimeout(250);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   if(overflow)errors.push(`page overflow on ${tab}`);
   await page.screenshot({path:`artifacts/ws/${label}-${tab.toLowerCase().replace(' ','-')}.png`,fullPage:true});
  }
  console.log(label,'errors:',errors.length?errors:'none');
  await page.close();
 }
}finally{await browser?.close();server.kill();vite.kill()}
