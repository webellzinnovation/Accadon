import { chromium } from 'playwright';
const URL='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
const out={};
for (const w of [390,1280,1920]){
  const pg=await b.newPage({viewport:{width:w,height:900}});
  await pg.goto(URL,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(1500);
  for (const el of await pg.$$('button,[role=tab]')){
    const t=(await el.innerText().catch(()=>'')).trim();
    if(/^under-19 singles$/i.test(t)){await el.click();break}
  }
  await pg.waitForTimeout(1500);
  const base=await pg.evaluate(()=>{
    const q=s=>document.querySelector(s);
    const panel=q('.br-panel'),sc=q('.ds-draw-scroll'),br=q('.ds-bracket');
    const cols=[...document.querySelectorAll('.ds-bracket-col')];
    const chips=[...document.querySelectorAll('.ds-round-chips button')];
    return {pageScrollW:document.documentElement.scrollWidth,innerW:innerWidth,
      panelH:Math.round(panel.getBoundingClientRect().height),panelW:Math.round(panel.getBoundingClientRect().width),
      bracketScroll:Math.round(sc.scrollWidth-sc.clientWidth),
      chipsWrap:chips.length?getComputedStyle(chips[0].parentElement).display:'none',
      chips:chips.map(c=>({label:c.textContent,sel:c.getAttribute('aria-selected'),w:Math.round(c.getBoundingClientRect().width),h:Math.round(c.getBoundingClientRect().height)})),
      colsShown:cols.filter(c=>getComputedStyle(c).display!=='none').length,
      colHeights:cols.map(c=>Math.round(c.getBoundingClientRect().height))};
  });
  const rounds=[];
  if (w<560){
    const n=base.chips.length;
    for(let i=0;i<n;i++){
      await pg.evaluate(i=>{document.querySelectorAll('.ds-round-chips button')[i].click()},i);
      await pg.waitForTimeout(400);
      const r=await pg.evaluate(()=>{
        const panel=document.querySelector('.br-panel');
        const cols=[...document.querySelectorAll('.ds-bracket-col')];
        const shown=cols.filter(c=>getComputedStyle(c).display!=='none');
        const chips=[...document.querySelectorAll('.ds-round-chips button')];
        const cards=shown[0]?[...shown[0].querySelectorAll('.ds-match')]:[];
        const pr=panel.getBoundingClientRect();
        const last=cards.length?cards[cards.length-1].getBoundingClientRect():null;
        return {on:chips.filter(c=>c.getAttribute('aria-selected')==='true').map(c=>c.textContent),
          shownCols:shown.length,colH:shown[0]?Math.round(shown[0].getBoundingClientRect().height):0,
          cards:cards.length,panelH:Math.round(pr.height),panelBottom:Math.round(pr.bottom),
          lastCardBottom:last?Math.round(last.bottom):null,
          emptyUnder:last?Math.round(pr.bottom-last.bottom):null,
          pageScrollW:document.documentElement.scrollWidth};
      });
      rounds.push(r);
      if(i===0)await pg.screenshot({path:'/downloads/c390-r16.png'});
      if(i===n-1)await pg.screenshot({path:'/downloads/c390-final.png'});
    }
  }
  out[w]={base,rounds};
  await pg.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
