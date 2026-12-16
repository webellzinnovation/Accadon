import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const out={};
for(const w of [320,390,768,1024,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
  const bar=await p.$('.ds-topbar'); await bar.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const bb=await bar.boundingBox();
  await p.screenshot({path:`/tmp/band-${w}.png`,clip:{x:Math.round(bb.x),y:Math.round(bb.y),width:Math.round(bb.width),height:Math.round(bb.height)+8}});
  out[w]=await p.evaluate(()=>{
    const bar=document.querySelector('.ds-topbar'),b=document.querySelector('.ds-brand b'),e=document.querySelector('.ds-brand em'),c=document.querySelector('.ds-topbar-action');
    const rb=bar.getBoundingClientRect(),rc=c.getBoundingClientRect(),rbn=b.getBoundingClientRect(),re=e.getBoundingClientRect();
    const cs=getComputedStyle(bar),csb=getComputedStyle(b),csc=getComputedStyle(c);
    return {bandW:+rb.width.toFixed(1),bandH:+rb.height.toFixed(1),brandFont:csb.fontSize,emFont:getComputedStyle(e).fontSize,
      circle:+rc.width.toFixed(1),leftInset:+(rbn.left-rb.left).toFixed(1),rightInset:+(rb.right-rc.right).toFixed(1),
      padBottom:cs.paddingBottom, hit:getComputedStyle(c,'::after').width,
      scrollW:document.documentElement.scrollWidth,innerW:innerWidth};
  });
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
