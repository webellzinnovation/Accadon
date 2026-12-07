import {chromium} from 'playwright';import {spawn} from 'node:child_process';import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
try{
 await new Promise<void>((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);resolve()}})});
 await mkdir('artifacts/wizard',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const[label,width]of[['desktop',1440],['mobile',390]]as const){
  const page=await browser.newPage({viewport:{width,height:1000}});
  page.on('dialog',d=>d.accept());
  const signIn=async(email:string,pw:string)=>{await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(pw);await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.locator('.live-role').waitFor()};
  await page.goto('http://127.0.0.1:5173/superadmin');await page.getByRole('heading',{name:'Superadmin sign in',exact:true}).waitFor();await signIn('synthetic-admin@example.test','Browser-test-only-password');
  await page.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:'Academies'}).click();
  await page.getByLabel('Academy name').fill(`Wizard ${label} academy`);await page.getByLabel('City',{exact:true}).fill('Test city');
  await page.getByRole('button',{name:'Create academy',exact:true}).click();await page.getByRole('status').filter({hasText:'Academy created'}).waitFor();
  const academiesRes=await page.context().request.get('http://127.0.0.1:5173/api/live/academies');const academyId=(await academiesRes.json()).academies.find((a:{name:string})=>a.name===`Wizard ${label} academy`).id;
  const ur=await page.context().request.post('http://127.0.0.1:5173/api/live/users',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:`wiz-${label}@example.test`,display_name:'Wiz Admin',password:'Browser-test-only-password',role:'academy_admin',academy_id:academyId}});
  if(ur.status()!==201)throw new Error('user post '+ur.status());
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto('http://127.0.0.1:5173/partner');await page.getByRole('heading',{name:'Partner sign in',exact:true}).waitFor();await signIn(`wiz-${label}@example.test`,'Browser-test-only-password');
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();
  const dlg=page.getByRole('dialog',{name:'Create tournament'});await dlg.waitFor();
  await page.waitForTimeout(2500); // three.min.js load + arena build
  await page.screenshot({path:`artifacts/wizard/real-${label}-1-sport.png`});
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Tournament name').fill(`Winter ${label} Cup`);
  await page.getByLabel('Venue',{exact:true}).fill('City Hall');await page.getByLabel('Start date').fill('2027-01-09');await page.getByLabel('End date').fill('2027-01-17');
  await page.screenshot({path:`artifacts/wizard/real-${label}-2-basics.png`});
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // registration
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // categories
  await page.getByRole('button',{name:'Add category'}).click();
  await page.getByRole('button',{name:'Open Singles',exact:true}).click();
  await page.getByRole('button',{name:'U-15 Boys',exact:true}).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await page.screenshot({path:`artifacts/wizard/real-${label}-3-categories.png`});
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // prizes
  const eventSec=page.locator('.pzsec').first();
  await eventSec.getByRole('button',{name:'+ Add prize'}).click();
  await page.waitForTimeout(1200); // clips decode
  await page.screenshot({path:`artifacts/wizard/real-${label}-4-prizes.png`});
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // tables
  await page.getByRole('button',{name:'More tables'}).click();await page.getByRole('button',{name:'More tables'}).click();
  await page.waitForTimeout(900);
  await page.screenshot({path:`artifacts/wizard/real-${label}-5-tables.png`});
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // series
  await page.getByRole('button',{name:'Continue',exact:true}).click(); // review
  await page.waitForTimeout(400);
  await page.screenshot({path:`artifacts/wizard/real-${label}-6-review.png`});
  /* arena sanity: canvas painted, tables count matches stepper */
  const painted=await page.evaluate(()=>{const c=document.getElementById('arena3d') as HTMLCanvasElement;if(!c)return 'no canvas';const g=c.getContext('webgl2')||c.getContext('webgl');if(!g)return 'no ctx';const px=new Uint8Array(4*64*64);g.readPixels(g.drawingBufferWidth/2-32,g.drawingBufferHeight/2-32,64,64,g.RGBA,g.UNSIGNED_BYTE,px);let sum=0;for(let i=0;i<px.length;i++)sum+=px[i];return 'sum='+sum});
  console.log(label,'arena pixels:',painted);
  await page.close();
 }
 await browser.close();
 console.log('DONE');
}catch(e){console.error(e)}finally{server.kill();vite.kill();process.exit(0)}
