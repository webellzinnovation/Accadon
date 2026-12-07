// TEST-ONLY: visual check for the first-sign-in role chooser and the parent
// workspace child form with date of birth, at desktop and mobile widths.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/onboarding',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){
 const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
 try{const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173/#/app');
 await page.getByLabel('Email',{exact:true}).fill('pending-parent@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('heading',{name:'How will you use Accadon?'}).waitFor();
 await page.screenshot({path:`artifacts/onboarding/chooser-${width}.png`});
 await page.getByRole('button',{name:/Parent \/ guardian/}).click();
 await page.getByRole('button',{name:'My kids',exact:true}).waitFor();
 await page.getByRole('button',{name:'My kids',exact:true}).click();
 await page.getByRole('button',{name:'+ Add a kid'}).click();
 await page.getByLabel('Child name').fill('Asha');
 await page.getByLabel('Date of birth').fill('2016-05-04');
 await page.locator('.parent-sport-picker input[type=checkbox]').first().check();
 await page.locator('.live-checkbox input[type=checkbox]').check();
 await page.getByRole('button',{name:'Save child profile'}).click();
 await page.getByRole('button',{name:'Family overview',exact:true}).click();
 await page.getByText('Age 10').waitFor();
 await page.screenshot({path:`artifacts/onboarding/kid-${width}.png`,fullPage:true});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`@${width}: no horizontal scroll`);
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS onboarding visual',width)}finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
}finally{await browser?.close();vite.kill()}
