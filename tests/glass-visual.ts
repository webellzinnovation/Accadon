// TEST-ONLY: visual check for the glass theme mock + text reveal in the workspace.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/glass',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:1000}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:5173/partner');
  await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
  await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor();
  await page.waitForTimeout(1600);
  assert(await page.locator('main.live-shell.glass-theme').count(),'glass theme on by default');
  assert(await page.evaluate(()=>document.body.classList.contains('glass-on')),'body flag set');
  // scope: glass lives on the sidebar only; content stays the approved white look
  const sideBg=await page.locator('.live-sidebar').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert(sideBg.includes('radial-gradient'),`sidebar has brand gradient, got ${sideBg}`);
  const cardBg=await page.locator('.live-metrics article').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  assert.equal(cardBg,'rgb(255, 255, 255)',`content cards stay white, got ${cardBg}`);
  const shellBg=await page.locator('main.live-shell').evaluate(el=>getComputedStyle(el).backgroundColor);
  assert.equal(shellBg,'rgb(248, 250, 252)',`workspace stays white, got ${shellBg}`);
  await page.screenshot({path:`artifacts/glass/workspace-glass-${width}.png`});
  // mid-sweep capture: retrigger the kit sweep deterministically, shoot the sidebar mid-flight
  await page.addStyleTag({content:'.live-shell.glass-theme .live-sidebar::after{animation:glassKitSweep 1.6s ease-in-out infinite!important}'});
  await page.waitForTimeout(600);
  await page.locator('.live-sidebar').screenshot({path:`artifacts/glass/sidebar-sweep-${width}.png`});
  await page.addStyleTag({content:'.live-shell.glass-theme .live-sidebar::after{animation:glassKitIdle 6s ease-in-out infinite!important}'});
  // reveal on view change: capture mid-decode, then settled
  await page.getByRole('button',{name:'Batches',exact:true}).click();
  await page.waitForTimeout(260);
  const mid=await page.locator('.live-page-heading h1').textContent();
  await page.locator('.live-page-heading').screenshot({path:`artifacts/glass/reveal-mid-${width}.png`});
  await page.waitForTimeout(1800);
  const done=await page.locator('.live-page-heading h1').textContent();
  assert.equal(done,'Batches',`heading settles, got ${done}`);
  await page.screenshot({path:`artifacts/glass/batches-glass-${width}.png`});
  console.log(width,'mid-decode sample:',JSON.stringify(mid),'-> settled:',JSON.stringify(done));
  // toggle off: white workspace comparison
  await page.getByRole('button',{name:/Glass: on/}).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('main.live-shell.glass-theme').count(),0,'toggle removes glass');
  const plainBg=await page.locator('.live-sidebar').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert(!plainBg.includes('radial-gradient'),'toggle restores plain sidebar');
  await page.screenshot({path:`artifacts/glass/batches-white-${width}.png`});
  await page.getByRole('button',{name:/Glass: off/}).click();
  await page.waitForTimeout(300);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no page-level horizontal scroll');
  assert.deepEqual(errors,[]);
  await page.close();console.log('PASS glass workspace',width);
 }
}finally{server.kill();await new Promise(r=>setTimeout(r,500))}
}finally{await browser?.close();vite.kill()}
