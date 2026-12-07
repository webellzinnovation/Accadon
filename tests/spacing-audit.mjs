// Kit spacing audit (docs/kit-spacing.md). Fails on touching/overlapping siblings and off-scale gaps.
// Usage: WIDTHS=1440,390,320 node tests/spacing-audit.mjs   (starts the fixture server and vite itself)
import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const SCALE=new Set([0,2,4,6,8,10,12,14,16,18,20,22,24,28,32]);
const MIN_TOUCH=4;
const CONTAINERS='.app-dialog form,.live-record,.live-metrics article,.pub-card,.pub-hero,.tf-section,.live-form-actions,.pub-bar,.competition-group,.live-panel,form.live-login-form';
const found=[];
const widths=(process.env.WIDTHS||'1440,390,320').split(',').map(Number);
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
async function audit(page,label){
  const rows=await page.evaluate(({CONTAINERS,MIN_TOUCH})=>{
    const out=[];const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&getComputedStyle(e).display.startsWith('inline')===false&&c.position!=='absolute'&&c.position!=='fixed'};
    document.querySelectorAll(CONTAINERS).forEach(c=>{
      const kids=[...c.children].filter(vis);
      for(let i=1;i<kids.length;i++){
        const a=kids[i-1].getBoundingClientRect(),b=kids[i].getBoundingClientRect();
        const sameRow=a.bottom>b.top&&b.bottom>a.top&&(b.left>=a.right-1||a.left>=b.right-1);
        const gap=sameRow?Math.round(b.left-a.right):Math.round(b.top-a.bottom);
        out.push({sel:(c.className||c.tagName).toString().slice(0,40),a:(kids[i-1].className||kids[i-1].tagName).toString().slice(0,30),b:(kids[i].className||kids[i].tagName).toString().slice(0,30),gap,axis:sameRow?'x':'y'});
      }
    });
    return out;
  },{CONTAINERS,MIN_TOUCH});
  for(const r of rows){if(r.gap<MIN_TOUCH||!SCALE.has(r.gap))found.push({label,...r,why:r.gap<0?'overlap':r.gap<MIN_TOUCH?'touching':'off-scale'})}
}
let server;
async function start(){server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});await new Promise(r=>{server.stdout.on('data',d=>{if(/listen|ready|http/i.test(String(d)))r()});setTimeout(r,6000)})}
try{
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
  for(const width of widths){await start();
    const page=await browser.newPage({viewport:{width,height:1000}});
    await page.goto('http://127.0.0.1:5173/app');await page.waitForTimeout(800);await audit(page,`login ${width}`);
    await page.getByLabel('Email',{exact:true}).fill('pay-player@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
    await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:15000});
    await page.getByRole('button',{name:/tournaments/i}).first().click();await page.waitForTimeout(1000);await audit(page,`player tournaments ${width}`);
    for(const tab of ['My participation','Payments','My activity','My account']){await page.getByRole('button',{name:tab}).first().click().catch(()=>{});await page.waitForTimeout(700);await audit(page,`player ${tab} ${width}`)}
    await page.getByRole('button',{name:/tournaments/i}).first().click();await page.waitForTimeout(600);
    await page.locator('.live-record').filter({hasText:'Form Demo Open'}).getByRole('button',{name:/Register/}).first().click();await page.locator('form.tf').waitFor();await page.waitForTimeout(400);await audit(page,`register dialog ${width}`);
    await page.getByLabel('Date of birth').fill('2014-05-10');await page.waitForTimeout(300);await audit(page,`register dialog minor ${width}`);
    await page.close();server.kill();await new Promise(r=>setTimeout(r,500));
  }
  await browser.close();
}finally{vite.kill();server?.kill()}
const by={};for(const f of found){const k=`${f.why}`;by[k]=(by[k]||0)+1}
console.log('DEVIATIONS',found.length,JSON.stringify(by));
for(const f of found.slice(0,80))console.log(`${f.why.padEnd(10)} ${String(f.gap).padStart(4)}px ${f.axis} | ${f.label} | ${f.sel} | ${f.a} -> ${f.b}`);
process.exit(found.length?1:0);
