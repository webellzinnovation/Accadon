import { chromium } from 'playwright';
const URL='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
const pg=await b.newPage({viewport:{width:390,height:900}});
await pg.goto(URL,{waitUntil:'networkidle',timeout:90000});
await pg.waitForTimeout(1500);
for (const el of await pg.$$('button,[role=tab]')){
  const t=(await el.innerText().catch(()=>'')).trim();
  if(/^under-19 singles$/i.test(t)){await el.click();break}
}
await pg.waitForTimeout(1500);
for (const [i,name] of [[0,'/downloads/c390-r16.png'],[3,'/downloads/c390-final.png']]){
  await pg.evaluate(i=>{document.querySelectorAll('.ds-round-chips button')[i].click()},i);
  await pg.waitForTimeout(500);
  await pg.evaluate(()=>{const p=document.querySelector('.br-panel');window.scrollTo(0,p.getBoundingClientRect().top+window.scrollY-70)});
  await pg.waitForTimeout(500);
  await pg.screenshot({path:name});
  const info=await pg.evaluate(()=>{
    const p=document.querySelector('.br-panel').getBoundingClientRect();
    const cols=[...document.querySelectorAll('.ds-bracket-col')].filter(c=>getComputedStyle(c).display!=='none');
    const cards=[...cols[0].querySelectorAll('.ds-match')];
    const last=cards[cards.length-1].getBoundingClientRect();
    const on=[...document.querySelectorAll('.ds-round-chips button')].find(c=>c.getAttribute('aria-selected')==='true');
    return {on:on.textContent,panelH:Math.round(p.height),cards:cards.length,
      gapUnderLastCard:Math.round(p.bottom-last.bottom),
      docH:document.documentElement.scrollHeight,scrollY:Math.round(window.scrollY),innerH:innerHeight};
  });
  console.log(name,JSON.stringify(info));
}
await pg.close();await b.close();
