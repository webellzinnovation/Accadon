import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for (const w of [412,320,768,1024]){
  const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:w,height:1250});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(700);
  const r=await p.evaluate(()=>{
    const R=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),t:Math.round(b.top),b:Math.round(b.bottom)}};
    const pair=document.querySelector('#tdetail .td-pair'); const panel=document.querySelector('#tdetail .td-panel');
    const pr=R(pair), pn=R(panel);
    return {pairDisplay:getComputedStyle(pair).display,pair:pr,panel:pn,
      overlap: !(pr.t>=pn.b||pr.b<=pn.t||pr.r<=pn.l||pr.l>=pn.r),
      heads:[...document.querySelectorAll('#tdetail .td-colhead')].map(h=>R(h))};
  });
  console.log(w,JSON.stringify(r)); await p.close();
}
await b.close();
