import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
const r=await p.evaluate(()=>{
  const cs=s=>getComputedStyle(document.querySelector(s));
  const fig=document.querySelector('#cards .ap-figures article');
  const tile=document.querySelector('#cards .ap-tile');
  return {
    figBorder:getComputedStyle(fig).borderTopWidth+' '+getComputedStyle(fig).borderTopStyle+' '+getComputedStyle(fig).borderTopColor,
    tileBorder:getComputedStyle(tile).borderTopWidth+' '+getComputedStyle(tile).borderTopStyle+' '+getComputedStyle(tile).borderTopColor,
    menuH:Math.round(document.querySelector('#ds-plan').closest('.ds-demo-cell').querySelector('.kit-select-menu').getBoundingClientRect().height),
    sheetH:Math.round(document.querySelector('#ds-date').closest('.ds-demo-cell').querySelector('.ds-sheet').getBoundingClientRect().height),
    ballAnim:cs('.ds-ball').animationName+' '+cs('.ds-ball').animationDuration,
    addAnim:cs('.ds-add').animationName,
    scrollReveal:[...document.styleSheets].some(sh=>{try{return [...sh.cssRules].some(r=>r.cssText.includes('animation-timeline'))}catch(e){return false}}),
    scripts:document.querySelectorAll('script').length
  };
});
// toggle closed, then measure after the transition
await p.click('#fields .ds-demo-cell:nth-child(1) .ds-trigger');
await p.waitForTimeout(450);
const closed=await p.evaluate(()=>({menuH:Math.round(document.querySelector('.kit-select-menu').getBoundingClientRect().height), rows:Math.round(document.querySelector('.ds-reveal').getBoundingClientRect().height)}));
await p.screenshot({path:'/workspace/shots/fields-closed-390.png',fullPage:false});
const el=await p.$('#fields'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await el.screenshot({path:'/workspace/shots/fields-390.png'});
const mo=await p.$('#scroll'); await mo.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await mo.screenshot({path:'/workspace/shots/motion-390.png'});
console.log(JSON.stringify({...r,closed,errs},null,0));
await b.close();
