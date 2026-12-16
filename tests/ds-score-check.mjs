import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
const sec=await p.$('#scores'); await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
const probe=`(()=>{const n=document.querySelector('.ds-board-side.is-us .now');const w=document.querySelector('.ds-board-side.is-us .was');const d=document.querySelector('.ds-dot');
 const cn=getComputedStyle(n),cw=getComputedStyle(w),cd=getComputedStyle(d);
 return [parseFloat(cn.opacity),new DOMMatrixReadOnly(cn.transform).m42,parseFloat(cw.opacity),parseFloat(cd.opacity),new DOMMatrixReadOnly(cd.transform).a];})()`;
const sample=(ms)=>p.evaluate(async({ms,probe})=>{const f=new Function('return '+probe);const out=[];const t0=performance.now();
 await new Promise(r=>{const tick=()=>{const t=performance.now()-t0;out.push([+t.toFixed(0),f()]);if(t<ms)requestAnimationFrame(tick);else r();};requestAnimationFrame(tick);});return out;},{ms,probe});
const a=sample(500); await p.click('label[for="ds-pt"]'); const on=await a;
await p.waitForTimeout(300);
const b2=sample(500); await p.click('label[for="ds-pt"]'); const off=await b2;
const summ=x=>{const n=x[0][1].length;const cols=[];for(let i=0;i<n;i++){const v=x.map(r=>r[1][i]);const d=[...new Set(v.map(z=>Math.round(z*100)/100))];cols.push({from:d[0],to:d[d.length-1],distinct:d.length});}return cols;};
console.log('point',JSON.stringify(summ(on)));
console.log('undo',JSON.stringify(summ(off)));
// group table settle
await p.evaluate(()=>{const t=document.querySelector('.ds-gtable');t.classList.remove('is-settling');void t.offsetWidth;t.classList.add('is-settling');});
const rows=await p.evaluate(async()=>{const rs=[...document.querySelectorAll('.ds-grow')];const out=[];const t0=performance.now();
 await new Promise(r=>{const tick=()=>{const t=performance.now()-t0;out.push([+t.toFixed(0),...rs.map(x=>Math.round(parseFloat(getComputedStyle(x).opacity)*100)/100)]);if(t<420)requestAnimationFrame(tick);else r();};requestAnimationFrame(tick);});return out;});
const n=rows[0].length-1;const cols=[];for(let i=1;i<=n;i++){const v=rows.map(r=>r[i]);const d=[...new Set(v)];cols.push({distinct:d.length,from:d[0],to:d[d.length-1]});}
console.log('settle',JSON.stringify(cols));
await b.close();
