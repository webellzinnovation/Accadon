import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{env:{...process.env,FIXTURE_DRAWS:'1'},stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 await new Promise<void>(r=>server.stdout.on('data',d=>{if(String(d).includes('TEST FIXTURE READY'))r()}));
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const ctx=await browser.newContext();
 const login=await ctx.request.post('http://127.0.0.1:5173/api/live/login',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:'draws-admin@example.test',password:'Browser-test-only-password',portal:'partner'}});
 assert.equal(login.status(),200);
 const list=await (await ctx.request.get('http://127.0.0.1:5173/api/live/tournaments')).json();
 const rr=list.tournaments.find((t:{name:string})=>t.name==='Winter Round Robin');
 const se=list.tournaments.find((t:{name:string})=>t.name==='Winter Knockout');
 for(const t of [rr,se]){const r=await ctx.request.post(`http://127.0.0.1:5173/api/live/tournaments/${t.id}/draw`,{headers:{Origin:'http://127.0.0.1:5173'},data:{}});assert.equal(r.status(),201,JSON.stringify(await r.json()))}
 // score some matches
 const d=await (await ctx.request.get(`http://127.0.0.1:5173/api/live/tournaments/${se.id}/draw`)).json();
 for(const m of d.matches.filter((x:{round:number})=>x.round===1))await ctx.request.post(`http://127.0.0.1:5173/api/live/matches/${m.id}/score`,{headers:{Origin:'http://127.0.0.1:5173'},data:{score_a:3,score_b:1}});
 const dr=await (await ctx.request.get(`http://127.0.0.1:5173/api/live/tournaments/${rr.id}/draw`)).json();
 for(const m of dr.matches.slice(0,3))await ctx.request.post(`http://127.0.0.1:5173/api/live/matches/${m.id}/score`,{headers:{Origin:'http://127.0.0.1:5173'},data:{score_a:2,score_b:0}});
 for(const [label,width] of [['desktop',1440],['mobile',390]] as const){
  const page=await ctx.newPage();await page.setViewportSize({width,height:1000});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  // logged-out view: fresh context page without cookies
  const anon=await browser!.newContext();const ap=await anon.newPage();await ap.setViewportSize({width,height:1000});ap.on('pageerror',e=>errors.push(e.message));
  await ap.goto(`http://127.0.0.1:5173/#/t/${se.id}`);await ap.locator('.pub-t-head').waitFor();
  await ap.screenshot({path:`artifacts/public-tournament-knockout-${label}.png`,fullPage:true});
  assert(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' knockout overflow');
  await ap.goto(`http://127.0.0.1:5173/#/t/${rr.id}`);await ap.locator('.pub-t-head').waitFor();
  await ap.getByRole('tab',{name:'Matches & standings'}).click();
  await ap.screenshot({path:`artifacts/public-tournament-rr-${label}.png`,fullPage:true});
  assert(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' rr overflow');
  // unknown id
  await ap.goto('http://127.0.0.1:5173/#/t/'+crypto.randomUUID());await ap.getByRole('heading',{name:/not available/}).waitFor();
  assert.equal(errors.length,0,errors.join('\n'));
  await anon.close();await page.close();
 }
 console.log('PASS: public tournament page knockout bracket + round robin standings, anonymous, 1440/390, no overflow, no JS errors, unknown id honest 404 page.');
}finally{await browser?.close();vite.kill();server.kill()}
