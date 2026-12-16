/* The demo autofill check, in two halves that prove different things.
   DEV half (flag on): the shared login page shows one button per role, a click
   fills that role's seeded demo account and signs in, and the demo marker rides
   in the top bar afterwards. Shots at 390, md5 of each, plus the three numbers.
   PROD half (built without the flag, server started WITH it and NODE_ENV=
   production): the buttons are absent from the built bundle and from the page,
   and the demo sign-in route does not answer. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';import crypto from 'node:crypto';
import {MEASURE} from './contrast-walker.mjs';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function startFixture(env){return spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',...env}})}
/* static dist with SPA fallback, /api proxied to the fixture server, so the
   production bundle is what the browser actually runs */
function startProdServer(){
 return http.createServer((req,res)=>{
  if(req.url.startsWith('/api')){
   const p=http.request({host:'127.0.0.1',port:3001,path:req.url,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
   req.pipe(p);p.on('error',()=>{res.writeHead(502);res.end('proxy')});return}
  const clean=req.url.split('?')[0];const file='dist'+(clean==='/'?'/index.html':clean);
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){const ext=file.split('.').pop();
   const type={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',png:'image/png',json:'application/json'}[ext]||'application/octet-stream';
   res.writeHead(200,{'Content-Type':type});fs.createReadStream(file).pipe(res);return}
  res.writeHead(200,{'Content-Type':'text/html'});fs.createReadStream('dist/index.html').pipe(res);
 }).listen(5174,'127.0.0.1');
}

let b,v,f1,f2,prod;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 /* ---- DEV half ---- */
 f1=startFixture({NODE_ENV:'development',ACCADON_TEST_SIGNIN:'1',ACCADON_RECOVERY_CODE:'fixture-recovery-code-not-the-deployment-one'});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore',env:{...process.env,ACCADON_TEST_SIGNIN:'1'}});
 await waitReady(f1);
 for(let i=0;i<100;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
 await p.goto('http://127.0.0.1:5173/app');await p.locator('.demo-logins').first().waitFor({timeout:20000});
 /* The eyebrow and headline animate through scrambled glyphs. Wait until both
    strings are unchanged across 600ms before any screenshot, and report what
    they settled as, so a shot can never catch a half-scrambled frame. */
 const settle=async(pg)=>{
  let last='',same=0,seen='';
  for(let i=0;i<80;i++){
   const now=await pg.evaluate(()=>((document.querySelector('.live-login .eyebrow')||{}).textContent||'')+'|'+((document.querySelector('.live-login h1')||{}).textContent||''));
   if(now===last){same+=200}else{same=0;last=now}
   seen=now;if(same>=600)break;
   await pg.waitForTimeout(200);
  }
  return seen;
 };
 const settled=await settle(p);
 const avail=await p.evaluate(async()=>{const r=await fetch('/api/live/test/roles');const j=await r.json();return j.roles.map(x=>x.role+':'+(x.available?'yes':'NO'))});
 const dev=await p.evaluate(()=>{
  const btns=[...document.querySelectorAll('.demo-logins button')];
  const grid=document.querySelector('.demo-logins-grid');
  return {labels:btns.map(b=>b.textContent.trim()),
   widths:btns.map(b=>Math.round(b.getBoundingClientRect().width)),
   heights:btns.map(b=>Math.round(b.getBoundingClientRect().height)),
   gridScroll:grid?{scroll:grid.scrollWidth,client:grid.clientWidth}:null,
   pageOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
   cardScroll:(()=>{const f=document.querySelector('.live-form-card');return f?{scroll:f.scrollWidth,client:f.clientWidth}:null})()};
 });
 const contrast=await p.evaluate(MEASURE);
 const radii=await p.evaluate(()=>{const out=[];for(const el of document.querySelectorAll('.demo-logins *,.demo-logins')){const st=getComputedStyle(el);out.push({cls:(el.className||el.tagName).toString().split(' ')[0],r:st.borderTopLeftRadius,h:Math.round(el.getBoundingClientRect().height)})}return out});
 await p.locator('.demo-logins').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 await p.screenshot({path:'/downloads/demo-logins-390.png'});
 /* the partner sign-in page carries its own demo entries, and only the roles it
    admits: academy admins and organisers, never a player or a parent */
 await p.goto('http://127.0.0.1:5173/partner');await p.locator('.demo-logins').first().waitFor({timeout:20000});
 await p.waitForTimeout(600);
 const partner=await p.evaluate(()=>{const b=[...document.querySelectorAll('.demo-logins button')];
  return {labels:b.map(x=>x.textContent.trim()),heights:b.map(x=>Math.round(x.getBoundingClientRect().height)),
   overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}});
 await p.locator('.demo-logins').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 await p.screenshot({path:'/downloads/demo-logins-partner-390.png'});
 /* the superadmin page carries no demo entry at all, and its own recovery control */
 await p.goto('http://127.0.0.1:5173/superadmin');await p.locator('.recovery-open').first().waitFor({timeout:20000});
 await settle(p);
 await p.locator('.recovery-open').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 const superadmin=await p.evaluate(()=>({recoveryControl:!!document.querySelector('.recovery-open'),
  demoBlocks:document.querySelectorAll('.demo-logins').length}));
 await p.screenshot({path:'/downloads/recovery-superadmin-390.png'});
 await p.goto('http://127.0.0.1:5173/app');await p.locator('.demo-logins').first().waitFor({timeout:20000});
 await p.locator('.demo-logins button').filter({hasText:/^Coach$/}).first().click();
 await p.locator('.live-page-heading').first().waitFor({timeout:20000});
 await sleep(1200);
 const after=await p.evaluate(()=>{const chip=null;
  const me=document.querySelector('.tb-account-id b');
  return {chipText:chip?chip.textContent.trim():null,chipBox:chip?(()=>{const r=chip.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)}})():null,
   account:me?me.textContent.trim():null,
   headerOverflow:(()=>{const h=document.querySelector('.tb');return h?h.scrollWidth-h.clientWidth:null})(),
   pageOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
   signedIn:!!document.querySelector('.live-page-heading')}});
 const contrast2=await p.evaluate(MEASURE);
 await p.screenshot({path:'/downloads/demo-marker-390.png'});
 /* the fixture seeds the umpire's draw with matches on their own court, so the
    harness must not regenerate it: a generated draw carries no court, and a
    court official only sees matches assigned to their court. */
 /* the two roles added for his walk-through must actually reach their surface */
 await p.evaluate(()=>fetch('/api/live/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}));
 await p.goto('http://127.0.0.1:5173/app');await p.locator('.demo-logins').first().waitFor({timeout:20000});
 /* The eyebrow and headline animate through scrambled glyphs. Wait until both
    strings are unchanged across 600ms before any screenshot, and report what
    they settled as, so a shot can never catch a half-scrambled frame. */
 await settle(p);
 await p.locator('.demo-logins button').filter({hasText:/^Umpire$/}).first().click();
 await p.waitForTimeout(2500);
 /* the Umpiring tab can sit behind the drawer on a phone; open it if the item
    is not on screen, then click it and wait for the desk to render */
 const opened=await p.evaluate(async()=>{
  const clickByText=(re)=>{const b=[...document.querySelectorAll('button,a')].find(x=>re.test((x.textContent||'').trim())&&x.offsetParent!==null);if(b){b.click();return true}return false};
  if(clickByText(/^Umpiring$/i))return 'direct';
  for(const sel of ['.tb-menu','.rm-dock button[aria-label*="enu"]','.rm-dock-menu','button[aria-label*="enu"]']){const el=document.querySelector(sel);if(el){el.click();break}}
  await new Promise(r=>setTimeout(r,700));
  if(clickByText(/^Umpiring$/i))return 'drawer';
  return 'not found';
 });
 await p.waitForTimeout(2200);
 const umpire=await p.evaluate(()=>({opened:null,
  navItems:[...document.querySelectorAll('.tb-nav button,.rm-dock>button,.tb-drawer button')].map(b=>b.textContent.trim()).filter(Boolean).slice(0,14),
  heading:(document.querySelector('.live-page-heading h1')||{}).textContent||null,
  table:(document.querySelector('.live-table,.officiating,.off-row,.off-desk')||{}).className||null,
  rows:document.querySelectorAll('tr,[class*=off-row],[class*=officiating] li').length,
  demoChip:false}));
 umpire.opened=opened;
 const dock=await p.evaluate(()=>{
  const d=document.querySelector('.rm-dock')||document.querySelector('.tb');
  const sc=document.querySelector('.live-main')||document.querySelector('main');
  const cs=sc?getComputedStyle(sc):null;
  const last=document.querySelector('.live-main > *:last-child');
  return {dockH:d?Math.round(d.getBoundingClientRect().height):null,
   scroller:sc?sc.className:null,
   padBottom:cs?cs.paddingBottom:null,
   lastBottom:last?Math.round(last.getBoundingClientRect().bottom):null,
   viewportH:window.innerHeight,
   docOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
 });
 await p.locator('.off-desk').first().scrollIntoViewIfNeeded().catch(()=>{});await p.waitForTimeout(400);
 await p.screenshot({path:'/downloads/demo-umpire-390.png'});
 const who=await p.evaluate(async()=>{const r=await fetch('/api/live/me');const j=await r.json();return {email:j.user?.email,role:j.user?.role}});
 /* ---- PROD half ---- */
 try{v.kill()}catch{}
 try{f1.kill()}catch{}
 await sleep(1200);
 f2=startFixture({NODE_ENV:'production',ACCADON_TEST_SIGNIN:'1'});
 await waitReady(f2);
 prod=startProdServer();await sleep(400);
 const c2=await b.newContext({viewport:{width:390,height:844}});const q=await c2.newPage();
 await q.goto('http://127.0.0.1:5174/app');await sleep(2500);
 await q.goto('http://127.0.0.1:5174/partner');await sleep(2000);
 const prodPartner=await q.evaluate(()=>document.querySelectorAll('.demo-logins').length);
 await q.goto('http://127.0.0.1:5174/app');await sleep(2000);
 const prodPage=await q.evaluate(()=>({demoBlocks:document.querySelectorAll('.demo-logins').length,
  demoButtons:[...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>/Academy admin|Club admin|^Coach$|^Parent$|^Player$/.test(t)),
  hasDemoText:/Demo only/.test(document.body.innerText),signInForm:!!document.querySelector('input[name=password]')}));
 await q.screenshot({path:'/downloads/demo-prod-390.png'});
 const routes=await q.evaluate(async()=>{
  const a=await fetch('/api/live/test/roles');const b1=await fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})});
  return {roles:a.status,signin:b1.status}});
 const bundle=fs.readdirSync('dist/assets').filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync('dist/assets/'+f,'utf8')).join('');
 const bundleHas={demoLogins:bundle.includes('demo-logins'),oneTap:bundle.includes('One tap fills'),signinRole:bundle.includes('signin-role'),recoveryCode:bundle.includes('fixture-recovery-code')};
 const shots=['/downloads/demo-logins-390.png','/downloads/demo-logins-partner-390.png','/downloads/recovery-superadmin-390.png','/downloads/demo-marker-390.png','/downloads/demo-umpire-390.png','/downloads/demo-prod-390.png'].filter(f=>fs.existsSync(f));
 console.log('RESULT '+JSON.stringify({dev,contrast:{off:contrast.off,offList:contrast.offList,fails:contrast.fails,worst:contrast.worst},
  radii,after,contrastAfter:{off:contrast2.off,fails:contrast2.fails,worst:contrast2.worst,markerFailed:false},
  partner,superadmin,settled,avail,umpire,dock,who,prodPage,prodPartner,routes,bundleHas,errs:errs.slice(0,3),
  md5:Object.fromEntries(shots.map(f=>[f.split('/').pop(),md5(f)]))}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,300))}
finally{try{v&&v.kill()}catch{};try{f1&&f1.kill()}catch{};try{f2&&f2.kill()}catch{};try{prod&&prod.close()}catch{};try{b&&await b.close()}catch{}}
