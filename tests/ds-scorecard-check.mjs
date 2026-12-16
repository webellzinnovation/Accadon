// scorecard sheet invariants: one line of academy per player at every width,
// the scores sit on the name's baseline, the two rows share column lefts, and
// the table never leaves its card. Run: node tests/ds-scorecard-check.mjs
import {chromium} from 'playwright';
const WIDTHS=[320,360,390,412,768,1440];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
let faults=0;
for(const w of WIDTHS){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1000});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  const out=await p.evaluate(()=>{
    const probe=(host)=>{const s=document.createElement('span');
      s.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
      host.appendChild(s); const y=s.getBoundingClientRect().bottom; s.remove(); return y;};
    const res=[];
    for(const el of document.querySelectorAll('[id^="sc-"]')){
      const card=el.querySelector('.ds-sc-card'), tbl=el.querySelector('.ds-sc-tbl2'); if(!tbl) continue;
      const cb=card.getBoundingClientRect(), tb=tbl.getBoundingClientRect();
      const rows=[...tbl.querySelectorAll('tr')].map(tr=>{
        const nm2=tr.querySelector('.ds-nm2'), loc=nm2&&nm2.querySelector('.ds-loc2')||nm2.nextElementSibling, n=tr.querySelector('td.n');
        const lines=loc?loc.getBoundingClientRect().height/parseFloat(getComputedStyle(loc).lineHeight):1;
        return {h:+tr.getBoundingClientRect().height.toFixed(1),
          lines:+lines.toFixed(2),
          locEllipsis:loc?loc.scrollWidth>loc.clientWidth+1:false,
          nameEllipsis:nm2?nm2.scrollWidth>nm2.clientWidth+1:false,
          baselineDelta:+(probe(n)-probe(nm2)).toFixed(2),
          lefts:[...tr.children].map(td=>+td.getBoundingClientRect().left.toFixed(1))};
      });
      res.push({id:el.id, over:+(tb.right-cb.right).toFixed(1), rows});
    }
    return res;
  });
  for(const t of out){
    const [a,c]=t.rows;
    const same=a&&c?JSON.stringify(a.lefts)===JSON.stringify(c.lefts):true;
    const bad=[];
    if(t.over>0) bad.push('table '+t.over+'px past the card');
    if(!same) bad.push('rows have different column lefts');
    for(const [i,r] of t.rows.entries()){
      if(r.lines>1.05) bad.push('row'+(i+1)+' academy on '+r.lines+' lines');
      if(r.nameEllipsis) bad.push('row'+(i+1)+' name clipped');
      if(Math.abs(r.baselineDelta)>0.5) bad.push('row'+(i+1)+' scores off the name baseline by '+r.baselineDelta);
      if(r.h>60) bad.push('row'+(i+1)+' is '+r.h+'px tall');
    }
    if(bad.length){faults+=bad.length; console.log(w,t.id,'FAULT',bad.join('; '));}
  }
  console.log('==',w,'checked',out.length,'sheets, faults so far',faults);
  await p.close();
}
await b.close();
console.log(faults?`FAIL ${faults} faults`:'PASS scorecard sheet invariants');
process.exit(faults?1:0);
