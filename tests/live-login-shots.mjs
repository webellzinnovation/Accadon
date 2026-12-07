import {chromium} from 'playwright';
const TAG=process.env.TAG||'before';const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1440,390,320]){const p=await b.newPage({viewport:{width:w,height:900}});await p.goto('https://accadon.onrender.com/app',{waitUntil:'networkidle',timeout:90000});await p.locator('.live-form-card form').waitFor();await p.waitForTimeout(800);await p.screenshot({path:`artifacts/wizard/live-login-${TAG}-${w}.png`,fullPage:true});}
await b.close();
