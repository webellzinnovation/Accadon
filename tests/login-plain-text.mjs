import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const SHOT=process.env.SHOT||'after';let fails=0;const bad=(m)=>{fails++;console.log('FAIL',m)};
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:900}});
  for(const path of ['/app','/partner','/superadmin']){
   await page.goto('http://127.0.0.1:5173'+path);await page.locator('.live-form-card form').waitFor();await page.waitForTimeout(600);
   const r=await page.evaluate(()=>{const lum=c=>{const m=c.match(/\d+/g).map(Number);return(m[0]*.299+m[1]*.587+m[2]*.114)};
    const ins=[...document.querySelectorAll('.live-form-card input')].map(i=>{const cs=getComputedStyle(i);return{bg:cs.backgroundColor,img:cs.backgroundImage,color:cs.color}});
    const card=document.querySelector('.live-form-card');const b=card.querySelector('form>.button').getBoundingClientRect();const n=card.querySelector(':scope>.live-muted');const sec=card.querySelector(':scope>.live-secondary');
    const gaps={btnToNote:n?Math.round(n.getBoundingClientRect().top-(card.querySelector('.google-signin')||card.querySelector('form')).getBoundingClientRect().bottom):null,noteToSwitch:n&&sec?Math.round(sec.getBoundingClientRect().top-n.getBoundingClientRect().bottom):null};
    const sw=document.documentElement.scrollWidth,cw=document.documentElement.clientWidth;const sc=card.querySelector(':scope>.live-secondary');const over=sc?Math.round(sc.getBoundingClientRect().right-card.getBoundingClientRect().right):0;return{sw,cw,over,ins,gaps,dark:ins.every(i=>i.img==='none'&&lum(i.bg)<60)}});
   console.log(width,path,JSON.stringify(r));
   if(r.sw>r.cw)bad(`${width}${path} horizontal overflow ${r.sw}>${r.cw}`);if(r.over>0)bad(`${width}${path} switch button overflows card by ${r.over}`);
   if(!r.dark)bad(`${width}${path} fields not dark`);
   if(r.gaps.btnToNote!==null&&r.gaps.btnToNote<16)bad(`${width}${path} form->note gap ${r.gaps.btnToNote}`);
   if(r.gaps.noteToSwitch!==null&&r.gaps.noteToSwitch<16)bad(`${width}${path} note->switch gap ${r.gaps.noteToSwitch}`);
   if(path==='/app')await page.screenshot({path:`artifacts/wizard/login-${SHOT}-${width}.png`,fullPage:true});
  }
  if(width===1440){
   await page.goto('http://127.0.0.1:5173/superadmin');await page.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
   await page.locator('.live-role').waitFor();
   const seen=await page.evaluate(()=>new Promise(res=>{const s=new Set();const t0=performance.now();const tick=()=>{document.querySelectorAll('.live-page-heading h1,.live-list-heading h2,h1,h2').forEach(e=>s.add(e.textContent));performance.now()-t0<2000?requestAnimationFrame(tick):res([...s])};tick()}));
   console.log('heading texts seen over 2s:',JSON.stringify(seen));
   if(seen.some(t=>/[#\/]|\d.*[A-Za-z]{2,}.*\d/.test(t)&&!/[a-z]{3}/.test(t)))bad('scrambled text seen');
   await page.screenshot({path:`artifacts/wizard/heading-${SHOT}-1440.png`});
  }
  await page.close();
 }
 console.log(fails?`FAILED ${fails}`:'ALL PASS');await browser.close();
}catch(e){console.error(e);fails++}finally{server.kill();vite.kill();process.exit(fails?1:0)}
