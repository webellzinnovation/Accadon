import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [412,390,320]){
 const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
 await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(600);
 console.log(w, JSON.stringify(await p.evaluate(()=>{
   const q=s=>document.querySelector(s);
   const sub=q('#tdetail .td-sub'), head=q('#tdetail .td-head'), div=head.firstElementChild, td=q('#tdetail .td');
   const r=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),w:Math.round(b.width)};};
   return {td:r(td),head:r(head),div:r(div),sub:r(sub),subSW:sub.scrollWidth,subCW:sub.clientWidth,title:r(q('#tdetail .td-title')),fs:getComputedStyle(sub).fontSize,maxw:getComputedStyle(sub).maxWidth};
 })));
 await p.close();
}
await b.close();
