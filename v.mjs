import {chromium} from 'playwright';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('https://accadon.onrender.com/tournaments',{waitUntil:'networkidle'});await p.waitForTimeout(900);
 const count=await p.$eval('.tour-result-count',n=>n.textContent.trim());
 const first=await p.$eval('.tour-list-card',n=>n.innerText.replace(/\n+/g,' | ').slice(0,200));
 const ov=await p.$eval('.tour-directory',n=>{const r=n.getBoundingClientRect();return {sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}});
 console.log(w, JSON.stringify({count,first,ov}));
 await p.screenshot({path:`/downloads/dir-${w}.png`});
 await p.close();
}
await b.close();
