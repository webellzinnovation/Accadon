import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const srv=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});
await new Promise(r=>setTimeout(r,8000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
async function rec(name,url,sel,W,H,after){
 const ctx=await b.newContext({viewport:{width:W,height:H},recordVideo:{dir:'artifacts/vid',size:{width:W,height:H}}});
 const p=await ctx.newPage();
 await p.goto(url,{waitUntil:'domcontentloaded'});
 if(after)await after(p);
 await p.locator(sel).first().waitFor();
 await p.waitForTimeout(2600);
 const box=await p.locator(sel).first().boundingBox();
 await ctx.close();
 const vid=await p.video().path();
 console.log(name,JSON.stringify({vid,box}));
}
await rec('land-1440','http://127.0.0.1:5173/','h1',1440,900);
await rec('login-390','http://127.0.0.1:5173/app','h1',390,844);
await rec('console-1440','http://127.0.0.1:5173/superadmin','.live-page-heading h1',1440,900,async p=>{
 await p.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test');
 await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await p.getByRole('button',{name:'Sign in ↗',exact:true}).click();
});
await b.close();vite.kill();srv.kill();
