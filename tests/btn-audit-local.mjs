import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const SHOT=process.env.SHOT||'before';const CLIP={'Cup / trophy':'cup','Cash':'cash','Cup + cash':'cupcash','Cup + medal':'cupmedal','Medal':'medal'};
let fails=0;
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const[label,width]of(process.env.WIDTHS||'1440').split(',').map(w=>[w==='1440'?'desktop':'w'+w,+w])){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const signIn=async(e,pw)=>{await page.getByLabel('Email',{exact:true}).fill(e);await page.getByLabel('Password',{exact:true}).fill(pw);await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.locator('.live-role').waitFor()};
  await page.goto('http://127.0.0.1:5173/superadmin');await page.getByRole('heading',{name:'Superadmin sign in',exact:true}).waitFor();await signIn('synthetic-admin@example.test','Browser-test-only-password');
  await page.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:'Academies'}).click();
  await page.getByLabel('Academy name').fill(`BA ${label}`);await page.getByLabel('City',{exact:true}).fill('Test city');
  await page.getByRole('button',{name:'Create academy',exact:true}).click();await page.getByRole('status').filter({hasText:'Academy created'}).waitFor();
  const aid=(await (await page.context().request.get('http://127.0.0.1:5173/api/live/academies')).json()).academies.find(a=>a.name===`BA ${label}`).id;
  await page.context().request.post('http://127.0.0.1:5173/api/live/users',{headers:{Origin:'http://127.0.0.1:5173'},data:{email:`ba-${label}@example.test`,display_name:'BA',password:'Browser-test-only-password',role:'academy_admin',academy_id:aid}});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto('http://127.0.0.1:5173/partner');await page.getByRole('heading',{name:'Partner sign in',exact:true}).waitFor();await signIn(`ba-${label}@example.test`,'Browser-test-only-password');

  const AUDIT=`(()=>[...document.querySelectorAll('button,a.button,a.login-link,a.live-secondary,a.live-danger')].filter(e=>e.offsetParent!==null&&!e.closest('.kit-select-menu,.app-calendar-grid,.ribbon,.home-sport-filters,.board-rail-controls')).map(e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();const x=(e.closest('.live-topbar,.live-page-heading,.live-list-heading,.live-record-actions,.live-form-actions,.live-sidebar-foot,.live-sidebar,.header,.app-dialog,.pub-t-cta,.live-login,.live-form-card')||{className:'OTHER'}).className.toString().split(' ')[0];return [x,(e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,26),e.className.toString().slice(0,34),c.fontSize,Math.round(r.height),c.padding.replace(/px/g,''),c.borderRadius,c.fontWeight].join(' | ')}))()`;
  const BAD=`(()=>[...document.querySelectorAll('.button,.live-secondary,.live-danger,.workspace-primary,.login-link,.live-sidebar-foot button,.impersonation-banner button')].filter(e=>e.offsetParent!==null).map(e=>{const c=getComputedStyle(e),h=Math.round(e.getBoundingClientRect().height);const ok=(h===52&&c.fontSize==='17px'||h===42&&c.fontSize==='15px')&&c.borderRadius==='12px';return ok?null:(e.textContent||'').trim().slice(0,24)+' '+h+'/'+c.fontSize+'/'+c.borderRadius}).filter(Boolean))()`;
  const dump=async(l)=>{console.log('### '+label+' '+l);(await page.evaluate(AUDIT)).forEach(r=>console.log(r));const b=await page.evaluate(BAD);if(b.length){globalThis.__bad=(globalThis.__bad||0)+b.length;console.log('OFF-SCALE',l,JSON.stringify(b))}};
  await page.waitForTimeout(800);await dump('tournaments');
  await page.screenshot({path:`artifacts/wizard/btn-${SHOT}-workspace-${width}.png`});
  for(const t of ['Entries','Batches','Assessments','People','Payments','Notifications','Subscription','Website','Account']){const b=page.locator('.live-sidebar nav button',{hasText:t}).first();if(await b.count()){await b.click();await page.waitForTimeout(900);await dump('tab '+t)}}
  await page.locator('.live-sidebar nav button',{hasText:/^Tournaments/}).click();await page.waitForTimeout(500);
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();await page.waitForTimeout(1200);await page.keyboard.press('Escape');
  await page.goto('http://127.0.0.1:5173/#/');await page.waitForTimeout(2000);await dump('public home');await page.screenshot({path:`artifacts/wizard/btn-${SHOT}-home-${width}.png`});
  await page.goto('http://127.0.0.1:5173/#/tournaments');await page.waitForTimeout(1500);await dump('public tournaments');
  await page.goto('http://127.0.0.1:5173/app');await page.waitForTimeout(1200);await page.getByRole('button',{name:'Sign out',exact:true}).click().catch(()=>{});await page.waitForTimeout(800);await dump('login page');
 }
 await browser.close();console.log(globalThis.__bad?'BUTTON SCALE FAILED '+globalThis.__bad:'BUTTON SCALE PASS');
}catch(e){console.error(e)}finally{server.kill();vite.kill();process.exit(0)}
