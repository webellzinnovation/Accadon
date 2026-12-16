import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,360,375,390,768,1280]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await p.waitForTimeout(350);
  const r=await p.evaluate(()=>{
    const card=document.querySelector('.ds-table-card');
    const cardBox=card.getBoundingClientRect();
    const cs=getComputedStyle(card);
    const padL=parseFloat(cs.paddingLeft), padR=parseFloat(cs.paddingRight);
    const inner={l:cardBox.left+padL+parseFloat(cs.borderLeftWidth), r:cardBox.right-padR-parseFloat(cs.borderRightWidth)};
    // every text node must sit inside its own cell's padding box
    const cells=[...card.querySelectorAll('th,td')];
    let touch=0, out=[];
    const range=document.createRange();
    for(const cell of cells){
      const cb=cell.getBoundingClientRect(), cs2=getComputedStyle(cell);
      const l=cb.left+parseFloat(cs2.paddingLeft), r=cb.right-parseFloat(cs2.paddingRight);
      const w=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
      while(w.nextNode()){
        const n=w.currentNode; if(!n.textContent.trim())continue;
        range.selectNodeContents(n);
        for(const rc of range.getClientRects()){
          if(rc.left<l-0.6||rc.right>r+0.6){touch++; out.push({t:n.textContent.trim().slice(0,18),l:+rc.left.toFixed(1),r:+rc.right.toFixed(1),cellR:+r.toFixed(1)});}
        }
      }
    }
    const nums=[...card.querySelectorAll('td.ds-num')].map(td=>{const rg=document.createRange();rg.selectNodeContents(td);const r=rg.getClientRects()[0];return {v:td.textContent.trim(),right:+r.right.toFixed(2)};});
    const rows=[...card.querySelectorAll('tbody tr')].map(tr=>+tr.getBoundingClientRect().height.toFixed(1));
    const cellRights=[...card.querySelectorAll('td,th')].map(c=>{const r=c.getBoundingClientRect();return +r.right.toFixed(1);});
    return {cardW:+cardBox.width.toFixed(1), cardRight:+cardBox.right.toFixed(1),
      containerRight:+card.parentElement.getBoundingClientRect().right.toFixed(1),
      scrollW:document.scrollingElement.scrollWidth, inner:innerWidth,
      textTouching:touch, offenders:out, nums, numRightDelta:+(Math.max(...nums.map(n=>n.right))-Math.min(...nums.map(n=>n.right))).toFixed(2),
      rowHeights:rows, planColVisible:getComputedStyle(card.querySelector('th.ds-col-plan')).display!=='none',
      chipLime:getComputedStyle(card.querySelector('.ds-chip--lime')).backgroundColor,
      cellRightMax:Math.max(...cellRights)};
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
