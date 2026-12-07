import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,4000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const th of (process.env.THEMES||'dark').split(','))for(const w of (process.env.WIDTHS||'1440').split(',').map(Number)){const p=await b.newPage({viewport:{width:w,height:900}});await p.addInitScript(t=>localStorage.setItem('accadon:theme',t),th);await p.goto('http://127.0.0.1:5173/');await p.waitForTimeout(1500);for(let y=0;y<9000;y+=500){await p.mouse.wheel(0,500);await p.waitForTimeout(120)}await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);await p.screenshot({path:`artifacts/glass/land-${th}-${w}.png`,fullPage:true});await p.close()}
await b.close();v.kill();
