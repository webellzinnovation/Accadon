import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390,768]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{
    const h1=document.querySelector('.ds-page-head h1');
    const rg=document.createRange(); rg.selectNodeContents(h1);
    const rects=[...rg.getClientRects()].map(x=>({t:+x.top.toFixed(1),l:+x.left.toFixed(1),r:+x.right.toFixed(1),w:+x.width.toFixed(1)}));
    const b=h1.getBoundingClientRect();
    return {textW:+Math.max(...rects.map(x=>x.r)).toFixed(1), boxW:+b.width.toFixed(1), boxH:+b.height.toFixed(1), rects,
      scrollW:document.documentElement.scrollWidth, innerW:innerWidth};
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
