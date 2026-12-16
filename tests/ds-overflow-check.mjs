import {chromium} from 'playwright';
// Every element is measured against its parent's BORDER box: crossing that is the
// fault the user saw (a field out of its card, over its border). An absolutely
// placed child sitting inside the parent's padding area is deliberate and is only
// counted when it passes the parent's own padding.
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
let faults=0;
for(const w of [320,390,768,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1000});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  const res=await p.evaluate(()=>{
    const hard=[], soft=[], scrollers=[];
    // a child of a container that really scrolls sideways is inside a scroller on
    // purpose (the group matrix at phone width): that is not a crossing, it is the
    // scroll, so it is counted separately instead of as a fault.
    const inScroller=el=>{
      let p=el.parentElement, guard=0;
      while(p&&p!==document.body&&guard++<10){
        const c=getComputedStyle(p);
        if((c.overflowX==='auto'||c.overflowX==='scroll')&&p.scrollWidth>p.clientWidth+1) return true;
        if((c.overflowY==='auto'||c.overflowY==='scroll')&&p.scrollHeight>p.clientHeight+1) return true;
        p=p.parentElement;
      }
      return false;
    };
    const name=el=>el.tagName.toLowerCase()+(el.className&&el.className.toString?'.'+el.className.toString().trim().split(/\s+/).slice(0,2).join('.'):'');
    for(const el of document.querySelectorAll('body *')){
      const cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden') continue;
      const par=el.parentElement; if(!par||par===document.body||par===document.documentElement) continue;
      const pcs=getComputedStyle(par);
      const r=el.getBoundingClientRect(), pr=par.getBoundingClientRect();
      if(!r.width&&!r.height) continue;
      const overR=+(r.right-pr.right).toFixed(1), overL=+(pr.left-r.left).toFixed(1);
      const abs=cs.position==='absolute'||cs.position==='fixed';
      // also measure against the nearest painted card boundary (a rounded box with a
      // border or background): nothing may cross the edge of the card it lives in
      let card=par, guard=0;
      while(card&&card!==document.body&&guard++<8){
        const c=getComputedStyle(card);
        const painted=c.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(c.borderTopWidth)>0;
        if(painted&&parseFloat(c.borderTopLeftRadius)>=12) break;
        card=card.parentElement;
      }
      if(card&&card!==document.body){
        const cr=card.getBoundingClientRect();
        const cR=+(r.right-cr.right).toFixed(1), cL=+(cr.left-r.left).toFixed(1);
        if((cR>0.5||cL>0.5)&&!inScroller(el)) hard.push({el:name(el),parent:'CARD '+name(card),overR:cR,overL:cL,w:+r.width.toFixed(1),pw:+cr.width.toFixed(1)});
      }
      if((overR>0.5||overL>0.5)&&inScroller(el)){ scrollers.push(name(el)); continue; }
      if(overR>0.5||overL>0.5){
        const pr2=parseFloat(pcs.paddingRight)||0, pl2=parseFloat(pcs.paddingLeft)||0;
        if(!abs||overR>pr2+0.5||overL>pl2+0.5) hard.push({el:name(el),parent:name(par),overR,overL,w:+r.width.toFixed(1),pw:+pr.width.toFixed(1)});
        else soft.push(name(el));
      }
    }
    return {hard,soft,scrollers};
  });
  faults+=res.hard.length;
  console.log('==',w,'faults',res.hard.length,'| inside a sideways scroller by design',res.scrollers.length);
  res.hard.forEach(o=>console.log('   FAULT',o.el,'in',o.parent,'overR',o.overR,'overL',o.overL,'w',o.w,'pw',o.pw));
  await p.close();
}
console.log(faults===0?'RESULT: no element crosses its parent edge at 320/390/768/1440':'RESULT: '+faults+' faults');
await b.close();
