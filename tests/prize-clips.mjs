import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const CLIP={'Cup / trophy':'cup','Cash':'cash','Cup + cash':'cupcash','Cup + medal':'cupmedal','Medal':'medal'};
let fails=0;
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const[label,width]of[['desktop',1440],['mobile',390]]){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const signIn=async(e,pw)=>{await page.getByLabel('Email',{exact:true}).fill(e);await page.getByLabel('Password',{exact:true}).fill(pw);await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.locator('.live-role').waitFor()};
  await page.goto('http://127.0.0.1:5173/superadmin');await page.getByRole('heading',{name:'Superadmin sign in',exact:true}).waitFor();await signIn('synthetic-admin@example.test','Browser-test-only-password');
  await page.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:'Academies'}).click();
  await page.getByLabel('Academy name').fill(`PZ ${label}`);await page.getByLabel('City',{exact:true}).fill('Test city');
  await page.getByRole('button',{name:'Create academy',exact:true}).click();await page.getByRole('status').filter({hasText:'Academy created'}).waitFor();
  const aid=(await (await page.context().request.get('http://127.0.0.1:5173/api/live/academies')).json()).academies.find(a=>a.name===`PZ ${label}`).id;
  await page.context().request.post('http://127.0.0.1:5173/api/live/users',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:`pz-${label}@example.test`,display_name:'PZ',password:'Browser-test-only-password',role:'academy_admin',academy_id:aid}});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto('http://127.0.0.1:5173/partner');await page.getByRole('heading',{name:'Partner sign in',exact:true}).waitFor();await signIn(`pz-${label}@example.test`,'Browser-test-only-password');
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();
  await page.getByRole('dialog',{name:'Create tournament'}).waitFor();
  const next=()=>page.getByRole('button',{name:'Continue',exact:true}).click();
  await next();await page.getByLabel('Tournament name').fill(`PZ ${label}`);await next();await next();
  await page.getByRole('button',{name:'Add category'}).click();
  await page.getByRole('button',{name:'Open Singles',exact:true}).click();
  await page.keyboard.press('Escape');await page.waitForTimeout(400);
  await next();
  // check: every row's clip equals the function of its own select value
  const check=async(tag)=>{
   const rows=await page.locator('.prow').evaluateAll(els=>els.map(r=>{const sel=r.querySelectorAll('select')[1];const v=r.querySelector('video');const img=r.querySelector('.pzprev img.pzvid');return{kind:sel.value,clip:v?v.getAttribute('data-clip'):null,src:v?v.currentSrc:'',img:!!img,wrapKind:r.querySelector('.pzprev')?.getAttribute('data-kind')}}));
   rows.forEach((r,i)=>{const want=CLIP[r.kind];const ok=r.kind==='Gear'?(r.clip===null&&r.wrapKind===null):(r.wrapKind===r.kind&&(r.img||(r.clip===want&&r.src.includes(`prize-${want}.`))));if(!ok){fails++;console.log('FAIL',label,tag,i,JSON.stringify(r),'want',want)}});
   console.log(label,tag,rows.length,'rows',rows.map(r=>r.kind+'>'+r.clip).join(' | '));
  };
  const sec=(i)=>page.locator('.pzsec').nth(i);
  const addRows=async(i,n)=>{for(let k=0;k<n;k++)await sec(i).getByRole('button',{name:'+ Add prize'}).click()};
  const setKind=async(i,k,v)=>sec(i).locator('.prow').nth(k).locator('select').nth(1).selectOption(v);
  await addRows(0,5);await addRows(1,3);await page.waitForTimeout(800);await check('defaults');
  const kinds=['Cup + cash','Cup + cash','Cup + cash','Cup + medal','Medal'];
  for(let k=0;k<5;k++)await setKind(0,k,kinds[k]);
  for(let k=0;k<3;k++)await setKind(1,k,['Cup / trophy','Cup + cash','Cash'][k]);
  await page.waitForTimeout(800);await check('mixed');
  await page.screenshot({path:`artifacts/wizard/prize-clips-${label}.png`,fullPage:true});
  // back and forth
  for(const v of ['Cash','Cup + medal','Cup + cash','Medal','Cup / trophy','Cup + cash']){await setKind(0,1,v);await setKind(1,2,v);await page.waitForTimeout(300);await check('flip '+v)}
  // remove middle row then re-check, add one more
  await sec(0).locator('.prow').nth(1).getByRole('button',{name:'Remove prize'}).click();await page.waitForTimeout(300);await check('after remove');
  await addRows(0,1);await page.waitForTimeout(400);await check('after add');
  await page.close();
 }
 await browser.close();console.log(fails?'FAILED '+fails:'ALL PASS');
}catch(e){console.error(e);fails++}finally{server.kill();vite.kill();process.exit(fails?1:0)}
