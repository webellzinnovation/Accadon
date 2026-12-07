import {chromium} from 'playwright';
const pages=[['home','/#/'],['tournaments','/#/tournaments'],['tournament','/#/t/445bcf59-a896-4ad7-abc1-637c98440665'],['partner','/#/partner']];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const[label,width]of[['desktop',1440],['mobile',390]]){
 const page=await b.newPage({viewport:{width,height:1000}});
 for(const[name,path]of pages){
  await page.goto('https://accadon.onrender.com'+path,{waitUntil:'networkidle',timeout:45000}).catch(e=>console.log('nav warn',name,e.message));
  await page.waitForTimeout(2500);
  await page.screenshot({path:`artifacts/wizard/live-${label}-${name}.png`});
 }
 await page.close();
}
await b.close();console.log('DONE');
