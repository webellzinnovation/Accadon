// TEST-ONLY: enforces docs/ui-rules.md. Measures computed styles of buttons,
// fields, dropdown/date triggers and labels on every key page at 1440 and 390
// and fails with a full deviation list when anything leaves the kit.
import {chromium, type Page} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
const BTN_PROPS=['min-height','height','border-radius','font-size','font-weight','padding','border'] as const;
const FIELD_PROPS=['background-image','border','border-radius','min-height','height','font-size','color'] as const;
const LABEL_PROPS=['font-size','font-weight','color'] as const;
const deviations:string[]=[];
async function probe(page:Page,selector:string,props:readonly string[]){
 const el=page.locator(selector).first();
 if(!await el.count())return null;
 return el.evaluate((e,ps)=>{const c=getComputedStyle(e);const o:Record<string,string>={};for(const p of ps as string[])o[p]=c.getPropertyValue(p);return o},[...props]);}
function expectBtn(where:string,a:Record<string,string>|null,small=false,primary=false){
 if(!a){deviations.push(where+': button not found');return}
 const exp:Record<string,string>=small?{'min-height':'42px','border-radius':'12px','font-size':'15px','font-weight':'600',padding:'8px 20px'}:{'min-height':'52px','border-radius':'12px','font-size':'17px','font-weight':primary?'700':'600',padding:'12px 28px'};
 for(const k of Object.keys(exp))if(a[k]!==exp[k])deviations.push(`${where}: ${k} is ${a[k]}, kit says ${exp[k]}`);}
function expectField(where:string,a:Record<string,string>|null){
 if(!a){deviations.push(where+': field not found');return}
 const exp:Record<string,string>={'background-image':'linear-gradient(120deg, rgb(244, 236, 252), rgb(234, 221, 245))',border:'1px solid rgb(214, 190, 233)','border-radius':'12px','min-height':'48px','font-size':'14px',color:'rgb(97, 65, 125)'};
 for(const k of Object.keys(exp))if(a[k]!==exp[k])deviations.push(`${where}: field ${k} is ${a[k]}, kit says ${exp[k]}`);}
function expectLabel(where:string,a:Record<string,string>|null){
 if(!a){deviations.push(where+': label not found');return}
 const exp:Record<string,string>={'font-size':'13px','font-weight':'600',color:'rgb(116, 82, 141)'};
 for(const k of Object.keys(exp))if(a[k]!==exp[k])deviations.push(`${where}: label ${k} is ${a[k]}, kit says ${exp[k]}`);}
function expectPair(where:string,a:Record<string,string>|null,b:Record<string,string>|null){
 if(!a||!b){deviations.push(where+': pair missing');return}
 for(const k of ['height','min-height','border-radius','font-size','padding'] as const)if(a[k]!==b[k])deviations.push(`${where}: paired buttons differ on ${k}: ${a[k]} vs ${b[k]}`);
 if(a.width!==undefined&&b.width!==undefined&&Math.abs(parseFloat(a.width)-parseFloat(b.width))>1)deviations.push(`${where}: paired buttons differ on width: ${a.width} vs ${b.width}`);}
try{await mkdir('artifacts/uirules',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){
 const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
 try{
  const H={'Content-Type':'application/json','Origin':'http://127.0.0.1:5173'};
  const login=await fetch('http://127.0.0.1:3001/api/live/login',{method:'POST',headers:H,body:JSON.stringify({email:'bracket-admin@example.test',password:'Browser-test-only-password',portal:'partner'})});
  const cookie=(login.headers.get('set-cookie')||'').split(';')[0];
  const me=await (await fetch('http://127.0.0.1:3001/api/live/me',{headers:{'Cookie':cookie}})).json();
  const mk=await fetch('http://127.0.0.1:3001/api/live/tournaments',{method:'POST',headers:{...H,'Cookie':cookie},body:JSON.stringify({name:'Rules Cup',sport:'badminton',format:'single_elimination',status:'published',venue:'City Hall',starts_on:'2026-12-20',ends_on:'2026-12-21',registration_opens:'2026-12-01',registration_closes:'2026-12-18',academy_id:me.academy.id,categories:[{kind:'open',label:'Open Singles'}]})});
  const tid=(await mk.json()).id;
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  const pairProps=[...BTN_PROPS,'width'] as const;
  // 1. workspace login (signed out)
  await page.goto('http://127.0.0.1:5173/#/app');
  await page.getByRole('button',{name:'Sign in ↗',exact:true}).waitFor();
  expectBtn('app-login primary',await probe(page,'.live-login .button.primary',pairProps),false,true);
  expectBtn('app-login secondary',await probe(page,'.live-login .live-secondary',pairProps));
  expectField('app-login email',await probe(page,'.live-login input[type=email]',FIELD_PROPS));
  // 2. partner login
  await page.goto('http://127.0.0.1:5173/partner');
  await page.getByRole('button',{name:'Sign in ↗',exact:true}).waitFor();
  expectBtn('partner-login primary',await probe(page,'.live-login .button.primary',pairProps),false,true);
  // 3. public tournament page
  await page.goto('http://127.0.0.1:5173/#/t/'+tid);
  await page.getByRole('link',{name:/Register now/}).waitFor();
  expectBtn('public register CTA',await probe(page,'.pub-t .button.primary',pairProps),false,true);
  await page.screenshot({path:`artifacts/uirules/public-${width}.png`,fullPage:true});
  // 4. admin: tournaments list + creation dialog
  await page.goto('http://127.0.0.1:5173/partner');
  await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');
  await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
  await page.getByRole('button',{name:'+ Create tournament'}).waitFor();
  expectBtn('list create primary',await probe(page,'.live-list-heading .button.primary',pairProps),false,true);
  expectBtn('list record secondary (small)',await probe(page,'.live-record-actions .live-secondary',pairProps),true);
  await page.getByRole('button',{name:'+ Create tournament'}).click();
  await page.locator('.tf-section').first().waitFor();
  expectPair('creation form actions',await probe(page,'.tf .live-form-actions .button.primary',pairProps),await probe(page,'.tf .live-form-actions .live-secondary',pairProps));
  expectField('creation input',await probe(page,'.tf input:not([type=checkbox])',FIELD_PROPS));
  expectField('creation kit dropdown',await probe(page,'.tf .kit-select-trigger',FIELD_PROPS));
  expectField('creation date',await probe(page,'.tf input[type=date]',FIELD_PROPS));
  expectField('creation textarea',await probe(page,'.tf textarea',FIELD_PROPS));
  expectLabel('creation input label',await probe(page,'.tf label',LABEL_PROPS));
  await page.screenshot({path:`artifacts/uirules/creation-${width}.png`});
  await page.keyboard.press('Escape');
  // 6. bracket geometry (docs/ui-rules.md): headers in one row, every later-round card
  // centred between its feeders, one shared trunk x per column pair, elbows card-edge to card-edge
  await page.locator('.live-record').filter({hasText:'Bracket 8'}).getByRole('button',{name:'Draw & scoring ↗'}).click();
  await page.getByRole('button',{name:'Generate draw ↗'}).click();
  await page.getByRole('heading',{name:'Final',exact:true}).waitFor();
  await page.locator('.wttx-bracket').waitFor();await page.waitForTimeout(400);
  const brkDevs=await page.evaluate(()=>{
   const out=[];
   const wrap=document.querySelector('.wttx-bracket-wrap');
   if(!wrap){out.push('bracket wrap missing');return out}
   const cols=[...wrap.querySelectorAll('.wttx-bcol')];
   const heads=cols.map(c=>{const h=c.querySelector('h4');return h?h.getBoundingClientRect().top:0});
   if(heads.length&&Math.max(...heads)-Math.min(...heads)>1)out.push('round headers not in one row: '+heads.map(x=>x.toFixed(1)).join(' vs '));
   const centers=cols.map(col=>[...col.querySelectorAll('.wttx-node')].map(n=>{const b=n.querySelector('.wttx-match');const r=(b||n).getBoundingClientRect();return{cy:r.top+r.height/2,left:r.left,right:r.right}}));
   for(let r=1;r<centers.length;r++){
    const cur=centers[r-1].length,nxt=centers[r].length;if(!cur||!nxt)continue;
    for(let j=0;j<nxt;j++){
     const feeders=centers[r-1].map((x,i)=>i).filter(i=>Math.min(nxt-1,Math.floor(i*nxt/cur))===j);
     const mid=feeders.reduce((a,i)=>a+centers[r-1][i].cy,0)/feeders.length;
     const off=centers[r][j].cy-mid;
     if(Math.abs(off)>1)out.push('round '+(r+1)+' card '+(j+1)+' off-centre by '+off.toFixed(1)+'px');
    }
   }
   const paths=[...wrap.querySelectorAll('.wttx-links path')].map(p=>p.getAttribute('d')||'');
   const wr=wrap.getBoundingClientRect();
   for(let r=0;r<centers.length-1;r++){
    const cur=centers[r].length,nxt=centers[r+1].length;if(!cur||!nxt)continue;
    const trunks=new Set();
    for(let i=0;i<cur;i++){
     const t=Math.min(nxt-1,Math.floor(i*nxt/cur));
     const start='M'+(centers[r][i].right-wr.left).toFixed(1)+','+(centers[r][i].cy-wr.top).toFixed(1);
     const d=paths.find(p=>p.startsWith(start));
     if(!d){out.push('round '+(r+1)+' card '+(i+1)+': no elbow link from its right-edge centre');continue}
     const m=d.match(/H(-?[\d.]+)V/);if(m)trunks.add(m[1]);
     const endX=parseFloat(d.substring(d.lastIndexOf('H')+1));
     if(Math.abs(endX-(centers[r+1][t].left-wr.left))>1)out.push('link into round '+(r+2)+' card '+(t+1)+' ends at x '+endX+', card left edge is '+(centers[r+1][t].left-wr.left).toFixed(1));
    }
    if(trunks.size>1)out.push('column pair '+(r+1)+'/'+(r+2)+' uses '+trunks.size+' trunk x positions, must share exactly one');
   }
   return out;
  });
  for(const d of brkDevs)deviations.push('bracket: '+d);
  expectBtn('bracket card action (small)',await probe(page,'.wttx-bracket .draw-match-actions .live-secondary',pairProps),true);
  await page.locator('.wttx-bracket-scroll').screenshot({path:`artifacts/uirules/bracket-${width}.png`});
  await page.close();
  // 5. register dialog via the A4 deep link (player path, fresh signed-out session)
  const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
  const p2=await ctx.newPage();
  await p2.goto('http://127.0.0.1:5173/#/t/'+tid);
  await p2.getByRole('link',{name:/Register now/}).click();
  await p2.getByLabel('Email',{exact:true}).waitFor();
  await p2.getByLabel('Email',{exact:true}).fill('pending-parent@example.test');
  await p2.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await p2.getByRole('button',{name:'Sign in ↗',exact:true}).click();
  await p2.getByRole('button',{name:/^Player Enter tournaments/}).click();
  await p2.getByText('Register - Rules Cup').waitFor({timeout:20000});
  expectPair('register dialog actions',await probe(p2,'.app-dialog .live-form-actions .button.primary',pairProps),await probe(p2,'.app-dialog .live-form-actions .live-secondary',pairProps));
  expectField('register dialog dropdown',await probe(p2,'.app-dialog .kit-select-trigger',FIELD_PROPS));
  await p2.screenshot({path:`artifacts/uirules/register-${width}.png`});
  await ctx.close();console.log('ui-rules pass',width,'deviations so far:',deviations.length);
 }finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
 if(deviations.length){console.error('KIT DEVIATIONS:\n'+deviations.join('\n'));process.exit(1)}
 console.log('PASS ui-rules: every measured control matches the kit at 1440 and 390');
}finally{await browser?.close();vite.kill()}
process.exit(0);
