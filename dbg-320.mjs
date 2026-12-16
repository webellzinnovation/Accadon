import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:320,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(800);
const r=await p.evaluate(()=>{
  const R=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width)};};
  const card=document.querySelector('#tdetail a[href="#sc-qf1"]');
  const note=card.querySelector('.ds-match-note');
  const nl=note.querySelector('.ds-nl');
  const chip=note.querySelector('.td-chip');
  const row=card.querySelector('.ds-match-row');
  return {card:R(card),note:R(note),nl:R(nl),chip:R(chip),row:R(row),
    cardScroll:card.scrollWidth, noteScroll:note.scrollWidth,
    noteCS:getComputedStyle(note).display, nlMin:getComputedStyle(nl).minWidth, nlFlex:getComputedStyle(nl).flex,
    cardCS:getComputedStyle(card).width};
});
console.log(JSON.stringify(r,null,1));
await b.close();
