// TEST-ONLY: visual check for the tournament creation form (event type first,
// sectioned layout, categories editor) and the public page category cards,
// at desktop and mobile widths.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/creation',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){
 const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
 try{const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:5173/partner');
 await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor();
 await page.getByRole('button',{name:'+ Create tournament'}).click();
 await page.locator('.tf-section').first().waitFor();
 // Event type section must come first
 const firstLegend=await page.locator('.tf-section legend').first().innerText();
 assert.equal(firstLegend,'Event type','event type section first');
 await page.getByRole('radio',{name:'Doubles'}).click();
 assert(await page.locator('.tf-et button.is-on').innerText()==='Doubles','doubles chip active');
 // Fill basics
 await page.getByLabel('Tournament name').fill('Visual Cup');
 await page.getByLabel('Start date').fill('2026-12-20');
 await page.getByLabel('End date').fill('2026-12-21');
 await page.getByLabel('Venue').fill('Test Arena');
 await page.getByLabel('Description').fill('Annual test doubles cup with grouped categories.');
 await page.getByLabel('Registration opens').fill('2026-12-01');
 await page.getByLabel('Registration closes').fill('2026-12-18');
 // Categories
 await page.getByRole('button',{name:'+ Add category'}).click();
 const card1=page.locator('.tf-cat').first();
 await card1.getByRole('combobox',{name:'Type'}).click();
 await page.getByRole('option',{name:'Under 15',exact:true}).click();
 // picking a band must hide the min/max inputs and auto-name the category
 assert.equal(await card1.getByLabel('Min age').count(),0,'age band hides min age input');
 await card1.getByRole('combobox',{name:'Gender'}).click();
 await page.getByRole('option',{name:'Boys / Men'}).click();
 assert.equal(await card1.locator('.tf-label-preview b').innerText(),'Under 15 Boys Doubles','generated category name');
 await card1.getByLabel('Fee (₹, blank = event fee)').fill('300');
 await card1.getByLabel('Entry cap').fill('16');
 await card1.getByRole('combobox',{name:'Format'}).click();
 await page.getByRole('option',{name:'Round robin'}).click();
 await card1.getByRole('button',{name:'+ Add prize'}).click();
 const prize1=card1.locator('.tf-prize').first();
 await prize1.getByRole('combobox',{name:'Prize type'}).click();
 await page.getByRole('option',{name:'Cash',exact:true}).click();
 await prize1.getByLabel('Amount (₹)').fill('5000');
 await page.getByRole('button',{name:'+ Add category'}).click();
 const card2=page.locator('.tf-cat').nth(1);
 await card2.getByRole('combobox',{name:'Type'}).click();
 await page.getByRole('option',{name:'Open',exact:true}).click();
 assert.equal(await card2.locator('.tf-label-preview b').innerText(),'Open Doubles','generated open category name');
 await page.getByRole('button',{name:'+ Add prize'}).last().click();
 await page.locator('.live-form-card').screenshot({path:`artifacts/creation/form-${width}.png`});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`form @${width}: no horizontal scroll`);
 // Save and check the public page
 await page.getByRole('button',{name:'Save tournament'}).click();
 const card=page.locator('.live-record').filter({hasText:'Visual Cup'});
 await card.waitFor();
 // publish it so the public page is available
 await card.getByRole('button',{name:'Edit details ↗'}).click();
 await page.locator('.tf-section').first().waitFor();
 // editing must restore the saved categories and event type
 assert.equal(await page.locator('.tf-et button.is-on').innerText(),'Doubles','edit restores event type');
 assert.equal(await page.locator('.tf-cat').count(),2,'edit restores both categories');
 const statusField=page.locator('.kit-select-field',{has:page.getByText('Status',{exact:true})});
 await statusField.getByRole('combobox').click();
 await page.getByRole('option',{name:'published'}).click();
 await page.getByRole('button',{name:'Save tournament'}).click();
 await page.locator('.live-record').filter({hasText:'Visual Cup'}).waitFor();
 const href=await page.locator('.live-record').filter({hasText:'Visual Cup'}).getByRole('link',{name:'Public page ↗'}).getAttribute('href');
 await page.goto('http://127.0.0.1:5173/'+href);
 await page.locator('.pub-t-cats').waitFor();
 assert(await page.locator('.pub-t-cats').getByText('Under 15 Boys Doubles').count()===1,'category 1 on public page');
 assert(await page.locator('.pub-t-cats').getByText('Open Doubles').count()===1,'category 2 on public page');
 assert(await page.locator('.pub-t-cats').getByText('Round robin').count()===1,'category format on public page');
 assert(await page.locator('.pub-t-cats').getByText('₹5,000').count()===1,'cash prize on public page');
 assert(await page.locator('.pub-t-prizes').getByText('Cup / trophy').count()===1,'event prize on public page');
 assert(await page.getByText('Annual test doubles cup with grouped categories.').count()===1,'description on public page');
 await page.screenshot({path:`artifacts/creation/public-${width}.png`,fullPage:true});
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS creation visual',width)}finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
}finally{await browser?.close();vite.kill()}
