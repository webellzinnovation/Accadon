import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const[label,width]of[['desktop',1440],['mobile',390],['narrow',320]]){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const signIn=async(email,pw)=>{await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(pw);await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.locator('.live-role').waitFor()};
  await page.goto('http://127.0.0.1:5173/superadmin');await page.getByRole('heading',{name:'Superadmin sign in',exact:true}).waitFor();await signIn('synthetic-admin@example.test','Browser-test-only-password');
  await page.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:'Academies'}).click();
  await page.getByLabel('Academy name').fill(`PubT ${label}`);await page.getByLabel('City',{exact:true}).fill('Test city');
  await page.getByRole('button',{name:'Create academy',exact:true}).click();await page.getByRole('status').filter({hasText:'Academy created'}).waitFor();
  const academiesRes=await page.context().request.get('http://127.0.0.1:5173/api/live/academies');const academyId=(await academiesRes.json()).academies.find(a=>a.name===`PubT ${label}`).id;
  await page.context().request.post('http://127.0.0.1:5173/api/live/users',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:`pt-${label}@example.test`,display_name:'PT',password:'Browser-test-only-password',role:'academy_admin',academy_id:academyId}});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto('http://127.0.0.1:5173/partner');await page.getByRole('heading',{name:'Partner sign in',exact:true}).waitFor();await signIn(`pt-${label}@example.test`,'Browser-test-only-password');
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();
  await page.getByRole('dialog',{name:'Create tournament'}).waitFor();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Tournament name').fill(`Public page ${label} Open`);
  await page.getByLabel('Status',{exact:true}).selectOption('published');
  await page.getByLabel('Venue',{exact:true}).fill('KSHA Hall, Indiranagar');
  for(let i=0;i<6;i++)await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:'Create tournament',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Tournament saved'}).waitFor();
  const tr=await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments');
  const tid=(await tr.json()).tournaments.find(t=>t.name===`Public page ${label} Open`).id;
  await page.goto(`http://127.0.0.1:5173/#/t/${tid}`);
  await page.getByRole('heading',{name:`Public page ${label} Open`}).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({path:`artifacts/wizard/pubt-${label}.png`,fullPage:true});
  await page.close();
 }
 await browser.close();console.log('DONE');
}catch(e){console.error(e)}finally{server.kill();vite.kill();process.exit(0)}
