import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
const s=await p.$('#rows'); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
const sample=(ms,probe)=>p.evaluate(async({ms,probe})=>{
  const f=new Function('return '+probe); const out=[]; const t0=performance.now();
  await new Promise(r=>{const tick=()=>{const t=performance.now()-t0;out.push([+t.toFixed(0),f()]);if(t<ms)requestAnimationFrame(tick);else r();};requestAnimationFrame(tick);});
  return out;},{ms,probe});
const knob=`(()=>{const k=document.querySelectorAll('.ds-toggle-sw')[0];const i=k.querySelector('i');
  return [new DOMMatrixReadOnly(getComputedStyle(i,'::after').transform).m41, getComputedStyle(i).backgroundColor];})()`;
const chev=`(()=>{const c=document.querySelector('.ds-trow-end svg');const m=new DOMMatrixReadOnly(getComputedStyle(c).transform);
  return [Math.round(Math.atan2(m.b,m.a)*180/Math.PI*10)/10, document.querySelector('#rows .ds-acc-panel').getBoundingClientRect().height];})()`;
const press=`(()=>{const r=document.querySelectorAll('.ds-trow')[1];const m=new DOMMatrixReadOnly(getComputedStyle(r).transform);return [m.a,r.matches(':active')?1:0];})()`;

const out={};
// tap the row text, not the switch
let pr=sample(500,knob); await p.click('.ds-trow:nth-of-type(2) .ds-trow-txt'); out.toggleOn=await pr;
await p.waitForTimeout(200);
pr=sample(500,knob); await p.click('.ds-trow:nth-of-type(2) .ds-trow-txt'); out.toggleOff=await pr;
await p.waitForTimeout(200);
pr=sample(500,chev); await p.click('label[for="ds-row-open-1"]'); out.chevOpen=await pr;
await p.waitForTimeout(200);
pr=sample(500,chev); await p.click('label[for="ds-row-open-1"]'); out.chevClose=await pr;
// press feedback: hold the mouse down on a row and read the transform
const box=await (await p.$('.ds-trow:nth-of-type(2)')).boundingBox();
await p.mouse.move(box.x+40,box.y+box.height/2); await p.mouse.down();
pr=sample(220,press); out.press=await pr; await p.mouse.up();
const summarise=(a)=>{const v=a.map(x=>x[1]); const f0=v[0]&&v[0].length||1; const cols=[];
  for(let i=0;i<f0;i++){const c=v.map(x=>x[i]); const d=[...new Set(c.map(x=>Math.round(x*100)/100))]; cols.push({from:d[0],to:d[d.length-1],distinct:d.length});} return {frames:a.length,cols};};
for(const k of Object.keys(out)) out[k]=summarise(out[k]);
console.log(JSON.stringify(out,null,1));
await b.close();
