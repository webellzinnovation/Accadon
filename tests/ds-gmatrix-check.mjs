import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:1440,height:900});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
// scroll the block into view in small steps, sampling the first tick and the first bar
const vals=await p.evaluate(async()=>{
  const blk=document.querySelector('.ds-gblock');
  const tick=document.querySelector('.ds-tick');
  const bar=document.querySelector('.ds-gs-bar i');
  const tickVals=new Set(), barVals=new Set();
  const top=blk.getBoundingClientRect().top+window.scrollY;
  for(let y=Math.max(0,top-900); y<top+400; y+=12){
    window.scrollTo(0,y);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    tickVals.add(getComputedStyle(tick).opacity);
    barVals.add(getComputedStyle(bar).transform);
  }
  return {tickVals:[...tickVals], barVals:[...barVals]};
});
console.log('tick opacity values', vals.tickVals.length, vals.tickVals.slice(0,6), '...', vals.tickVals.slice(-3));
console.log('bar transform values', vals.barVals.length, vals.barVals.slice(0,3), '...', vals.barVals.slice(-2));
await p.close(); await b.close();
