import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:1440,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(800);
const el=await p.$('#tdetail .td'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
const r=await p.evaluate(()=>{
  const rect=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),t:Math.round(b.top),w:Math.round(b.width)}};
  const heads=[...document.querySelectorAll('#tdetail .td-colhead')].map(h=>{
    const st=getComputedStyle(h,'::after'); const hb=h.getBoundingClientRect();
    // rule: border-bottom on the element itself, or ::after
    return {txt:h.textContent.trim(),box:rect(h),bb:st.borderBottomWidth,ruleBottom:Math.round(hb.bottom),afterR:st.right};
  });
  const finalCard=document.querySelector('#tdetail .ds-match.is-final');
  const panel=document.querySelector('#tdetail .td-panel');
  const pair=document.querySelector('#tdetail .td-pair');
  const dd=document.querySelector('#tdetail .td-dd');
  return {heads,panel:rect(panel),finalCard:rect(finalCard),pair:rect(pair),dd:rect(dd)};
});
console.log(JSON.stringify(r,null,1));
await b.close();
