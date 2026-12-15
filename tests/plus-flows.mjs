/* Drives the dock's lime plus end to end and proves each create by reading the
   row back from the database through the API afterwards. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const out=[];
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const p=await (await b.newContext()).newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 const api=async(path,method='GET',body)=>await p.evaluate(async([path,method,body])=>{const r=await fetch('/api/live'+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json().catch(()=>null)}},[path,method,body]);

 // 1. dashboard: the plus opens the list
 await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1500);
 await p.click('.rm-dock-centre');await p.waitForTimeout(500);
 const sheet=await p.evaluate(()=>[...document.querySelectorAll('.cr-sheet b')].map(b=>b.textContent));
 await p.screenshot({path:'artifacts/ws/plus-sheet-390.png'});
 out.push({flow:'plus on dashboard',result:JSON.stringify(sheet)});
 await p.keyboard.press('Escape').catch(()=>{});
 await p.click('.cr-sheet .app-circle-button');await p.waitForTimeout(300);

 // 2. players: the plus opens the add-player form, and the player is in the database after saving
 const before=(await api('/academy/players')).body.counts.players;
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(1500);
 await p.click('.rm-dock-centre');await p.waitForTimeout(2000);
 const addOpen=await p.evaluate(()=>document.querySelector('.app-dialog')?.getAttribute('aria-label')||null);
 await p.fill('.app-dialog input[name=name]','Plus Flow Player');
 await p.click('.app-dialog button:has-text("Add player")');await p.waitForTimeout(2000);
 const afterP=(await api('/academy/players')).body;
 const made=afterP.players.find(x=>x.name==='Plus Flow Player');
 out.push({flow:'plus on players -> new player',dialog:addOpen,before,after:afterP.counts.players,rowInDatabase:!!made,code:made?.code||null});
 await p.screenshot({path:'artifacts/ws/plus-player-390.png'});

 // 3. assessments: the plus opens the assessment form and the rating is stored
 await p.goto('http://127.0.0.1:5173/academy/assessments');await p.waitForTimeout(1800);
 await p.click('.rm-dock-centre');await p.waitForTimeout(2000);
 const assessOpen=await p.evaluate(()=>document.querySelector('.app-dialog')?.getAttribute('aria-label')||null);
 const logsBefore=(await api('/academy/assessments')).body.totals.logs;
 if(assessOpen){
  await p.selectOption('.app-dialog select[name=rating]','4').catch(()=>{});
  await p.fill('.app-dialog textarea[name=strengths]','Steady rally under pressure');
  await p.fill('.app-dialog textarea[name=focus]','Serve variation');
  await p.click('.app-dialog button:has-text("Save assessment")');await p.waitForTimeout(2000);
 }
 const logsAfter=(await api('/academy/assessments')).body.totals.logs;
 out.push({flow:'plus on assessments -> assessment log',dialog:assessOpen,logsBefore,logsAfter});
 await p.screenshot({path:'artifacts/ws/plus-assessment-390.png'});

 // 4. subscriptions: the plus opens the plan form and the plan is stored
 await p.goto('http://127.0.0.1:5173/academy/subscriptions');await p.waitForTimeout(1800);
 await p.click('.rm-dock-centre');await p.waitForTimeout(2000);
 const planOpen=await p.evaluate(()=>document.querySelector('.app-dialog')?.getAttribute('aria-label')||null);
 const packsBefore=(await api('/academy/subscriptions')).body.packages.length;
 if(planOpen){
  await p.fill('.app-dialog input[name=name]','Plus Flow Plan');
  await p.fill('.app-dialog input[name=price]','4200');
  await p.click('.app-dialog button:has-text("Create plan")');await p.waitForTimeout(2200);
 }
 const packsAfter=(await api('/academy/subscriptions')).body;
 out.push({flow:'plus on subscriptions -> new plan',dialog:planOpen,packsBefore,packsAfter:packsAfter.packages.length,rowInDatabase:!!packsAfter.packages.find(x=>x.name==='Plus Flow Plan'),price:packsAfter.packages.find(x=>x.name==='Plus Flow Plan')?.price_paise??null});
 await p.screenshot({path:'artifacts/ws/plus-plan-390.png'});
 console.log(JSON.stringify(out,null,1));
}finally{await b?.close();v?.kill();server.kill()}
