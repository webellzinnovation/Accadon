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


  const TY=`(()=>{const out=[];const seen=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent.trim();if(!t)continue;const e=n.parentElement;if(!e||e.closest('script,style,svg,noscript'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const c=getComputedStyle(e);if(c.visibility==='hidden'||c.display==='none')continue;const fam=c.fontFamily.split(',')[0].replace(/["']/g,'').trim();const k=e.tagName.toLowerCase()+'.'+(typeof e.className==='string'?e.className.split(' ')[0]:'')+'|'+fam+'|'+c.fontSize+'|'+c.fontWeight;if(seen.has(k))continue;seen.add(k);out.push({k,t:t.slice(0,28),tt:c.textTransform})}return out})()`;
  const SEL=`[...document.querySelectorAll('select')].filter(e=>e.offsetParent!==null).length`;
  const all=globalThis.__ty=globalThis.__ty||{};
  const ty=async(l)=>{const r=await page.evaluate(TY);const ns=await page.evaluate(SEL);const ov=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(ov>0){globalThis.__ov=(globalThis.__ov||0)+1;console.log('H-OVERFLOW',label,l,ov)}if(ns)console.log('NATIVE SELECT',l,ns);for(const x of r){const [sel,fam,size,wt]=x.k.split('|');const px=parseFloat(size);const bad=[];if(!/^(Space Grotesk|Archivo)$/.test(fam))bad.push('family '+fam);if(px<14&&!(px>=12&&x.tt==='uppercase'))bad.push('small '+size);if(+wt<500&&px<14)bad.push('thin '+wt);if(bad.length){const kk=x.k;(all[kk]=all[kk]||{pages:new Set(),t:x.t,bad}).pages.add(label+':'+l)}}};

  await page.waitForTimeout(800);await ty('tournaments');
  for(const t of ['Entries','Batches','Assessments','People','Payments','Notifications','Subscription','Website','Account']){const b=page.locator('.live-sidebar nav button',{hasText:t}).first();if(await b.count()){await b.click();await page.waitForTimeout(900);await ty('tab '+t)}}
  await page.locator('.live-sidebar nav button',{hasText:/^Tournaments/}).click();await page.waitForTimeout(500);
  await page.getByRole('button',{name:'+ Create tournament',exact:true}).click();await page.waitForTimeout(1200);await ty('wizard');await page.keyboard.press('Escape');
  for(const [u,l] of [['/#/','home'],['/#/tournaments','tournaments-public'],['/#/t/445bcf59-a896-4ad7-abc1-637c98440665','t-detail'],['/partner','partner login'],['/app','app login']]){await page.goto('http://127.0.0.1:5173'+u);await page.waitForTimeout(1500);await ty(l)}
 }
 const rows=Object.entries(globalThis.__ty).map(([k,v])=>`${v.bad.join('+')} :: ${k} :: "${v.t}" :: ${[...v.pages].slice(0,3).join(',')}`).sort();console.log(rows.join('\n'));console.log('ROWS',rows.length,'OVERFLOWS',globalThis.__ov||0);
 await browser.close();
}catch(e){console.error(e)}finally{server.kill();vite.kill();process.exit(0)}
