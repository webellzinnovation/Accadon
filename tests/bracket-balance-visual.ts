// TEST-ONLY: visual check that the connected bracket renders as a balanced tree
// (each card centred on its feeders, one shared trunk per column pair) across
// 8/16/32-player draws and odd byes, at desktop and mobile widths.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
const names=['Bracket 8','Bracket 16','Bracket 32','Bracket 10 byes','Bracket 5 byes'];
try{await mkdir('artifacts/bracket',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
try{const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:5173/partner');
 await page.getByLabel('Email',{exact:true}).fill('bracket-admin@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Tournaments',exact:true}).waitFor();
 const ids:Record<string,string>={};
 for(const name of names){
  ids[name]=await page.locator('.live-record').filter({hasText:name}).getByRole('link',{name:'Public page ↗'}).getAttribute('href') as string;
  await page.locator('.live-record').filter({hasText:name}).getByRole('button',{name:'Draw & scoring ↗'}).click();
  await page.getByRole('button',{name:'Generate draw ↗'}).click();
  await page.getByRole('heading',{name:'Final',exact:true}).waitFor();
  await page.getByRole('button',{name:'← Back to tournaments'}).click();
  await page.locator('.live-record').first().waitFor();
 }
 for(const name of names){
  const hash=ids[name].split('#')[1];
  await page.goto(`http://127.0.0.1:5173/#${hash}`);
  await page.locator('.wttx-bracket').waitFor();
  await page.waitForTimeout(400);
  const geo=await page.evaluate(()=>{
   const wrap=document.querySelector('.wttx-bracket-wrap');if(!wrap)return [];
   const cols=[...wrap.querySelectorAll('.wttx-bcol')];
   const data=cols.map(col=>[...col.querySelectorAll('.wttx-node')].map(n=>{const b=n.querySelector('.wttx-match');const r=(b||n).getBoundingClientRect();return r.top+r.height/2}));
   const out:{r:number;target:number;legs:number[];balanced:boolean}[]=[];
   for(let r=0;r<data.length-1;r++){
    const cur=data[r].length,nxt=data[r+1].length;if(!cur||!nxt)continue;
    for(let j=0;j<nxt;j++){
     const feeders=data[r].map((y,i)=>i).filter(i=>Math.min(nxt-1,Math.floor(i*nxt/cur))===j);
     const legs=feeders.map(i=>Math.round(Math.abs(data[r][i]-data[r+1][j])*10)/10);
     out.push({r,target:j,legs,balanced:legs.every(l=>Math.abs(l-legs[0])<1)});
    }
   }
   return out;
  });
  const bad=geo.filter(g=>!g.balanced);
  assert.equal(bad.length,0,`${name} @${width}: unbalanced joins ${JSON.stringify(bad.slice(0,4))}`);
  const slug=name.toLowerCase().replace(/\s+/g,'-');
  await page.locator('.wttx-bracket-scroll').screenshot({path:`artifacts/bracket/${slug}-${width}.png`});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} @${width}: page must not scroll horizontally`);
 }
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS bracket balance',width)}finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
}finally{await browser?.close();vite.kill()}
