import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const srv=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});
await new Promise(r=>setTimeout(r,8000));
let fails=0;const bad=m=>{fails++;console.log('FAIL',m)};const ok=m=>console.log('ok  ',m);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
const rec=(sel)=>`window.__tr=[];const t=setInterval(()=>{const h=document.querySelector(${JSON.stringify(sel)});if(h)window.__tr.push([h.textContent,h.dataset.revealFinal||'']);},40);setTimeout(()=>clearInterval(t),3000);`;
const scrambled=rows=>rows.some(([t,f])=>f&&t!==f);
const settled=rows=>{const last=rows[rows.length-1];return !!last&&!!last[1]&&last[0]===last[1]};

// 1. landing, motion allowed: decodes then settles
{
 const p=await b.newPage({viewport:{width:1440,height:900}});
 await p.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
 await p.evaluate(rec('h1'));
 await p.waitForTimeout(3000);
 const rows=await p.evaluate(()=>window.__tr);
 scrambled(rows)?ok('landing h1 decodes on load'):bad('landing h1 never showed a decode frame');
 settled(rows)?ok('landing h1 settles to its final text'):bad('landing h1 did not settle: '+JSON.stringify(rows.slice(-2)));
 const txt=await p.evaluate(()=>document.querySelector('h1')?.textContent);
 /[a-z]{3}/.test(txt||'')?ok('landing final text is real: '+JSON.stringify(txt)):bad('landing final text looks scrambled: '+JSON.stringify(txt));
 await p.screenshot({path:'artifacts/glass/tr-check-landing.png'});
 await p.close();
}
// 2. reduced motion: no decode at all
{
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await p.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
 await p.evaluate(rec('h1'));
 await p.waitForTimeout(2000);
 const rows=await p.evaluate(()=>window.__tr);
 rows.every(([,f])=>!f)?ok('reduced motion: reveal never runs'):bad('reduced motion: reveal ran');
 const marked=await p.evaluate(()=>document.querySelectorAll('[data-reveal-final]').length);
 marked===0?ok('reduced motion: nothing marked'):bad('reduced motion: '+marked+' elements marked');
 await p.close();
}
// 3. workspace: re-runs on a view change
{
 const p=await b.newPage({viewport:{width:1440,height:900}});
 await p.goto('http://127.0.0.1:5173/superadmin');
 await p.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test');
 await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await p.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await p.locator('.live-page-heading h1').waitFor();
 await p.waitForTimeout(1500);
 const first=await p.evaluate(()=>document.querySelector('.live-page-heading h1')?.textContent);
 await p.evaluate(rec('.live-page-heading h1'));
 await p.getByRole('navigation',{name:'Superadmin console'}).getByRole('button',{name:/Academies/}).click({force:true});
 await p.waitForTimeout(2000);
 const rows=await p.evaluate(()=>window.__tr);
 scrambled(rows)?ok('workspace heading decodes on view change'):bad('workspace heading did not decode on view change');
 settled(rows)?ok('workspace heading settles: '+JSON.stringify(rows[rows.length-1][0])):bad('workspace heading did not settle');
 first!==rows[rows.length-1][0]?ok('view change replaced the heading text ('+JSON.stringify(first)+' -> '+JSON.stringify(rows[rows.length-1][0])+')'):bad('heading text did not change');
 await p.close();
}
console.log(fails?`FAILED ${fails}`:'ALL PASS');
await b.close();vite.kill();srv.kill();process.exit(fails?1:0);
