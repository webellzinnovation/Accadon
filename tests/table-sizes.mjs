import {chromium} from 'playwright';import {spawn} from 'node:child_process';
// usage: node tests/table-sizes.mjs <tag> <waitMs> [counts]
const tag=process.argv[2]||'x', waitMs=+(process.argv[3]||1500), counts=(process.argv[4]||'1,2,4,8').split(',').map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const[label,width]of[['desktop',1440],['mobile',390]]){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const signIn=async(email,pw)=>{await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(pw);await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.locator('.live-role').waitFor()};
  await page.goto('http://127.0.0.1:5173/superadmin');await page.getByRole('heading',{name:'Superadmin sign in',exact:true}).waitFor();await signIn('synthetic-admin@example.test','Browser-test-only-password');
  await page.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:'Academies'}).click();
  await page.getByLabel('Academy name').fill(`TS ${tag} ${label}`);await page.getByLabel('City',{exact:true}).fill('Test city');
  await page.getByRole('button',{name:'Create academy',exact:true}).click();await page.getByRole('status').filter({hasText:'Academy created'}).waitFor();
  const academiesRes=await page.context().request.get('http://127.0.0.1:5173/api/live/academies');const academyId=(await academiesRes.json()).academies.find(a=>a.name===`TS ${tag} ${label}`).id;
  await page.context().request.post('http://127.0.0.1:5173/api/live/users',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:`ts-${tag}-${label}@example.test`,display_name:'TS',password:'Browser-test-only-password',role:'academy_admin',academy_id:academyId}});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto('http://127.0.0.1:5173/partner');await page.getByRole('heading',{name:'Partner sign in',exact:true}).waitFor();await signIn(`ts-${tag}-${label}@example.test`,'Browser-test-only-password');
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();
  await page.getByRole('dialog',{name:'Create tournament'}).waitFor();
  // to tables step
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Tournament name').fill('Table size check');
  for(let i=0;i<4;i++)await page.getByRole('button',{name:'Continue',exact:true}).click();
  const arena=page.locator('.stage');
  for(const n of counts){
   const cur=await page.locator('.stepper b, .stepper .n').first().textContent().catch(()=>null);
   // set count via +/- buttons
   const readN=async()=>parseInt(await page.locator('[class*=stepper]').first().textContent().then(t=>(t.match(/\d+/)||['0'])[0]));
   let c=await readN();
   while(c<n){await page.getByRole('button',{name:'More tables'}).click();c++;}
   while(c>n){await page.getByRole('button',{name:'Fewer tables'}).click();c--;}
   await page.waitForTimeout(waitMs);
   await arena.screenshot({path:`artifacts/wizard/tbl-${tag}-${label}-${n}.png`});
  }
  await page.close();
 }
 await browser.close();console.log('DONE');
}catch(e){console.error(e)}finally{server.kill();vite.kill();process.exit(0)}
