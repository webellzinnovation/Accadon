import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for (const w of [320,360,390,412]){
  const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:w,height:1250});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(600);
  const r=await p.evaluate(()=>{
    const nl=document.querySelector('#tdetail a[href="#sc-qf1"] .ds-nl');
    const cs=getComputedStyle(nl);
    const probe=document.createElement('span');
    probe.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font:'+cs.font+';letter-spacing:'+cs.letterSpacing;
    probe.textContent=nl.textContent; document.body.appendChild(probe);
    const tw=probe.getBoundingClientRect().width; probe.remove();
    const note=nl.parentElement, card=nl.closest('.ds-match');
    return {w:innerWidth, textW:Math.round(tw), nlW:Math.round(nl.getBoundingClientRect().width), noteW:Math.round(note.getBoundingClientRect().width), cardW:Math.round(card.getBoundingClientRect().width), font:cs.fontSize};
  });
  console.log(JSON.stringify(r)); await p.close();
}
await b.close();
