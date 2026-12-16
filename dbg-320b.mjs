import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:320,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(700);
const r=await p.evaluate(()=>{
  const R=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width)};};
  const card=document.querySelector('#tdetail a[href="#sc-qf1"]');
  const note=card.querySelector('.ds-match-note'), nl=note.querySelector('.ds-nl'), chip=note.querySelector('.td-chip');
  const cs=getComputedStyle(nl);
  return {card:R(card),note:R(note),nl:R(nl),chip:R(chip),pad:cs.paddingLeft,bg:cs.backgroundImage.slice(0,24),flex:cs.flex,noteWrap:getComputedStyle(note).flexWrap};
});
console.log(JSON.stringify(r));
await b.close();
