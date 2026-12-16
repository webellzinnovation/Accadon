import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const url='file:///workspace/accadon-dev/docs/design-page.html';
const out={};

async function frames(p, probe, action, ms=600){
  await p.evaluate(({probe,ms})=>{
    window.__s=[]; const t0=performance.now();
    const f=new Function('return '+probe);
    const tick=()=>{const t=performance.now()-t0;
      try{window.__s.push({t:+t.toFixed(1),v:f()});}catch(e){window.__s.push({t:+t.toFixed(1),v:null});}
      if(t<ms) requestAnimationFrame(tick);};
    requestAnimationFrame(tick);
  },{probe,ms});
  await action();
  await p.waitForTimeout(ms+150);
  return p.evaluate(()=>window.__s);
}
function summarise(s){
  const flat=s.map(x=>Array.isArray(x.v)?x.v:[x.v]);
  const n=flat[0]?flat[0].length:0;
  const cols=[];
  for(let i=0;i<n;i++){
    const v=flat.map(x=>x[i]).filter(x=>x!==null&&x!==undefined);
    const distinct=[...new Set(v.map(x=>Math.round(x*100)/100))];
    const mid=v.filter(x=>{const a=v[0],z=v[v.length-1];const lo=Math.min(a,z),hi=Math.max(a,z);
      return x>lo+0.01&&x<hi-0.01;});
    const a=v[0], z=v[v.length-1];
    const iFirst=v.findIndex(x=>Math.abs(x-a)>0.01);
    const iLast=v.length-1-[...v].reverse().findIndex(x=>Math.abs(x-z)>0.01);
    const dur=(iFirst>0&&iLast>iFirst)?Math.round(s[iLast].t-s[iFirst].t):0;
    cols.push({from:distinct[0],to:distinct[distinct.length-1],distinct:distinct.length,midFrames:mid.length,ms:dur});
  }
  return {frames:s.length,cols};
}
async function scenario(name, openSel, closeSel, probe, prep){
  const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
  await p.goto(url); await p.waitForTimeout(400);
  if(prep) await prep(p);
  const o=await p.$(openSel);
  if(o){await o.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);}
  const openS=await frames(p,probe,async()=>{const e=await p.$(openSel); await e.click({force:true});});
  await p.waitForTimeout(350);
  let closeS=null;
  const c=await p.$(closeSel);
  if(c){ closeS=await frames(p,probe,async()=>{const e=await p.$(closeSel); await e.click({force:true});}); await p.waitForTimeout(350); }
  out[name]={open:summarise(openS),close:closeS?summarise(closeS):null};
  await p.close();
}

const probeStyle=(sel)=>`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const c=getComputedStyle(e);
  return [parseFloat(c.opacity),e.getBoundingClientRect().height,new DOMMatrixReadOnly(c.transform).m42];})()`;

await scenario('accordion','#ds-acc-2 ~ .ds-acc-sum','#ds-acc-2 ~ .ds-acc-sum',
  `(()=>{const ps=[...document.querySelectorAll('.ds-acc-panel')];const bs=[...document.querySelectorAll('.ds-acc-body')];
    return [...ps.map(x=>x.getBoundingClientRect().height),...bs.map(x=>parseFloat(getComputedStyle(x).opacity))];})()`,
  async(p)=>{const s=await p.$('#sheet'); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);});

await scenario('create-menu','label.ds-plus-open','label.ds-plus-close', probeStyle('.ds-create-sheet'));

const openPlus=async(p)=>{await p.click('label.ds-plus-open'); await p.waitForTimeout(400);};
await scenario('dialog','label.ds-create-row','.ds-pop-close',
  `(()=>{const l=document.querySelector('.ds-pop-layer'),q=document.querySelector('.ds-pop-panel');
    if(!l||!q) return null; const cs=getComputedStyle(l),cp=getComputedStyle(q);
    return [parseFloat(cs.opacity),parseFloat(cp.opacity),q.getBoundingClientRect().height,new DOMMatrixReadOnly(cp.transform).m42];})()`,openPlus);

await scenario('dropdown','#fields .ds-trigger','#fields .ds-trigger',
  `(()=>{const e=document.querySelector('#fields .ds-demo-cell:nth-child(1) .ds-reveal');if(!e)return null;const c=getComputedStyle(e);
    return [e.getBoundingClientRect().height,parseFloat(c.opacity),new DOMMatrixReadOnly(c.transform).m42];})()`,
  async(p)=>{const s=await p.$('#fields'); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);});

await scenario('sheet','#fields .ds-demo-cell:nth-child(2) .ds-trigger','#fields .ds-demo-cell:nth-child(2) .ds-trigger',
  `(()=>{const e=document.querySelector('#fields .ds-demo-cell:nth-child(2) .ds-sheet');if(!e)return null;const c=getComputedStyle(e);
    return [e.getBoundingClientRect().height,parseFloat(c.opacity),new DOMMatrixReadOnly(c.transform).m42];})()`,
  async(p)=>{const s=await p.$('#fields'); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);});

console.log(JSON.stringify(out,null,1));
await b.close();
