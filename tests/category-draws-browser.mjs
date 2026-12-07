import {chromium} from 'playwright';import {spawn} from 'node:child_process';
let server;const start=async()=>{server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})})};
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const SHOT=process.env.SHOT||'after';let fails=0;const bad=m=>{fails++;console.log('FAIL',m)};
try{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const width of [1440,390,320]){await start();
  const page=await browser.newPage({viewport:{width,height:1000}});
  await page.goto('http://127.0.0.1:5173/partner');await page.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor({timeout:8000}).catch(async e=>{await page.screenshot({path:'/tmp/dbg.png'});console.log((await page.locator('body').innerText()).slice(0,300));throw e});
  await page.locator('.live-record').filter({hasText:'Two Category Cup'}).getByRole('button',{name:'Draw & scoring ↗'}).click();
  const dp=page.locator('.live-main');await page.getByRole('heading',{name:'No draw yet'}).waitFor({timeout:8000}).catch(async e=>{await page.screenshot({path:'/tmp/dbg2.png'});throw e});
  const cat=async()=>await page.locator('.draw-cat-switch .kit-select-trigger, .draw-cat-switch button').first().innerText();
  console.log(width,'category switcher shows:',await cat());
  // generate Open A (round robin)
  await page.getByRole('button',{name:/Generate draw/}).first().click();await page.waitForTimeout(1500);
  const a=await dp.innerText();if(!/Standings/.test(a))bad(`${width} Open A should show round robin standings`);
  await page.screenshot({path:`artifacts/wizard/catdraw-${SHOT}-A-${width}.png`,fullPage:true});
  // switch to Open B
  await page.locator('.draw-cat-switch button').first().click();await page.getByRole('option',{name:/Open B/}).click();await page.waitForTimeout(1200);
  const b0=await dp.innerText();if(!/No draw yet/.test(b0))bad(`${width} Open B must start with no draw (own entries/format)`);
  await page.getByRole('button',{name:/Generate draw/}).first().click();await page.waitForTimeout(1500);
  const b=await dp.innerText();if(/Standings/.test(b))bad(`${width} Open B is single elimination, no standings`);
  await page.screenshot({path:`artifacts/wizard/catdraw-${SHOT}-B-${width}.png`,fullPage:true});
  const ov=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(ov>0)bad(`${width} horizontal overflow ${ov}`);
  await page.close();server.kill();await new Promise(r=>setTimeout(r,800));
 }
 console.log(fails?`FAILED ${fails}`:'ALL PASS');await browser.close();
}catch(e){console.error(e);fails++}finally{server.kill();vite.kill();process.exit(fails?1:0)}
