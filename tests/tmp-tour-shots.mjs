import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
const dir='/tmp/tour-page'; mkdirSync(dir,{recursive:true});
const env={...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',FIXTURE_WEBSITE:'1'};
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const fx=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env});
await new Promise(r=>setTimeout(r,9000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--hide-scrollbars']});
for(const [w,h,sfx] of [[1280,900,'desktop'],[390,844,'mobile']]){
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  const p=await ctx.newPage(); p.setDefaultTimeout(9000);
  await p.goto('http://127.0.0.1:5173/#/partner',{waitUntil:'networkidle'}); await p.waitForTimeout(600);
  await p.locator('form input[name=email]').fill('draws-admin@example.test');
  await p.locator('form input[name=password]').fill('Browser-test-only-password');
  await p.locator('form button.button.primary').click();
  await p.waitForTimeout(2400);
  await p.screenshot({path:`${dir}/list-${sfx}.png`});
  const open=p.locator('button.live-secondary',{hasText:'Open tournament'}).first();
  console.log(sfx,'open buttons',await open.count());
  await open.click(); await p.waitForTimeout(2200);
  console.log(sfx,'url',p.url());
  await p.screenshot({path:`${dir}/page-${sfx}.png`});
  await p.screenshot({path:`${dir}/page-${sfx}-full.png`,fullPage:true});
  const tabs=p.locator('.tour-page-tabs button');
  for(let i=0;i<await tabs.count();i++){
    await tabs.nth(i).click(); await p.waitForTimeout(1500);
    await p.screenshot({path:`${dir}/tab-${sfx}-${i}.png`,fullPage:true});
  }
  await ctx.close();
}
await b.close(); vite.kill(); fx.kill();
