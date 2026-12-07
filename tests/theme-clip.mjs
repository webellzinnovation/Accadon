import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,4000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
const ctx=await b.newContext({viewport:{width:1100,height:700},recordVideo:{dir:'/tmp/clip',size:{width:1100,height:700}}});
const page=await ctx.newPage();await page.goto('http://127.0.0.1:5173/');await page.waitForTimeout(1500);
for(let i=0;i<2;i++){await page.locator('.theme-toggle').first().click();await page.waitForTimeout(1500)}
await ctx.close();await b.close();vite.kill();
