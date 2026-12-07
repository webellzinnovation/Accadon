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
  const tid=(await (await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json()).tournaments.find(t=>t.name==='Two Category Cup').id;
  await page.goto(`http://127.0.0.1:5173/#/t/${tid}`);await page.getByRole('heading',{name:'Two Category Cup'}).first().waitFor();await page.waitForTimeout(1500);
  const tabsOf=async()=>await page.locator('.pub-bar [role=tab]').allInnerTexts();
  const cats=await page.locator('.pub-cats [role=tab]').allInnerTexts();
  if(cats.join('|')!=='Open A|Open B')bad(`${width} category tabs wrong: ${cats}`);
  // Open A (round robin): Matches + Standings + Info, no Draw
  const tA=await page.locator('.pub-bar .pub-t-tabs [role=tab]').allInnerTexts();
  if(tA.join('|')!=='Matches|Standings|Info')bad(`${width} Open A tabs wrong: ${tA}`);
  if(await page.locator('.pub-panel .wttx-match').count()<1)bad(`${width} Open A matches panel empty`);
  await page.screenshot({path:`artifacts/wizard/pub2-${SHOT}-matches-${width}.png`,fullPage:true});
  await page.getByRole('tab',{name:'Standings'}).click();
  if(!/Cat Player 3/.test(await page.locator('.pub-panel').innerText()))bad(`${width} standings panel missing players`);
  await page.screenshot({path:`artifacts/wizard/pub2-${SHOT}-standings-${width}.png`,fullPage:true});
  await page.locator('.pub-cats').getByRole('tab',{name:'Open B'}).click();
  const tB=await page.locator('.pub-bar .pub-t-tabs [role=tab]').allInnerTexts();
  if(tB.join('|')!=='Draw|Matches|Info')bad(`${width} Open B tabs wrong: ${tB}`);
  await page.waitForTimeout(500);
  if(!/Cat Player 4/.test(await page.locator('.pub-panel').innerText()))bad(`${width} Open B draw missing players`);
  await page.screenshot({path:`artifacts/wizard/pub2-${SHOT}-draw-${width}.png`,fullPage:true});
  await page.getByRole('tab',{name:'Info'}).click();
  await page.screenshot({path:`artifacts/wizard/pub2-${SHOT}-info-${width}.png`,fullPage:true});
  await page.screenshot({path:`artifacts/wizard/catdraw-${SHOT}-public-${width}.png`,fullPage:true});
  const pos=await page.evaluate(()=>getComputedStyle(document.querySelector('.pub-bar')).position);if(pos!=='sticky')bad(`${width} tab bar not sticky`);
  const ov2=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(ov2>0)bad(`${width} public overflow ${ov2}`);
  await page.close();server.kill();await new Promise(r=>setTimeout(r,800));
 }
 console.log(fails?`FAILED ${fails}`:'ALL PASS');await browser.close();
}catch(e){console.error(e);fails++}finally{server.kill();vite.kill();process.exit(fails?1:0)}
