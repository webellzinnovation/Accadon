import { chromium } from 'playwright';
const URL='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(URL,{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(2000);
await p.evaluate(()=>{const sc=document.querySelector('.ds-draw-scroll');if(sc)sc.scrollLeft=sc.scrollWidth;const c=document.querySelector('.ds-match.is-final');if(c)window.scrollTo(0,c.getBoundingClientRect().top+window.scrollY-260)});
await p.waitForTimeout(700);
const live=await p.evaluate(()=>{const c=document.querySelector('.td-crest');return c?{cls:c.className,img:c.querySelector('img')?.getAttribute('src'),flecks:c.querySelectorAll('.td-glit i').length,opacity:getComputedStyle(c).opacity,filter:getComputedStyle(c.querySelector('img')).filter}:null});
console.log('LIVE_CREST',JSON.stringify(live));
await p.screenshot({path:'/downloads/t1-1280-live.png'});
// demonstrate the won treatment: same markup, crowned
await p.evaluate(()=>{
 const c=document.querySelector('.td-crest'); if(!c) return;
 c.classList.remove('is-dormant'); c.classList.add('is-won');
 const g=document.createElement('span'); g.className='td-glit';
 for(let i=0;i<8;i++){const el=document.createElement('i');el.style.setProperty('--s',(2+(i%3))+'px');el.style.setProperty('--c',['#b64c24','#d9d64a','#302044'][i%3]);el.style.setProperty('--d',(2.4+(i%4)*0.5)+'s');el.style.setProperty('--dl',(i*0.32).toFixed(2)+'s');el.style.setProperty('--x',(8+i*11)+'%');g.appendChild(el)}
 c.appendChild(g);
});
await p.waitForTimeout(600);
const won=await p.evaluate(()=>{const c=document.querySelector('.td-crest');const f=c?.querySelector('.td-glit i');return {cls:c?.className,flecks:c?.querySelectorAll('.td-glit i').length,anim:f?getComputedStyle(f).animationName+' '+getComputedStyle(f).animationDuration:null,filter:getComputedStyle(c.querySelector('img')).filter}});
console.log('WON_CREST',JSON.stringify(won));
await p.screenshot({path:'/downloads/t1-1280-won.png'});
await p.close();
const q=await b.newPage({viewport:{width:390,height:900}});
await q.goto(URL,{waitUntil:'networkidle',timeout:90000});
await q.waitForTimeout(1800);
for(const el of await q.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await q.waitForTimeout(1800);
await q.evaluate(()=>{const chips=[...document.querySelectorAll('.ds-round-chips button')];const f=chips.find(c=>/final/i.test(c.textContent||''));if(f)f.click()});
await q.waitForTimeout(700);
await q.evaluate(()=>{const c=document.querySelector('.ds-match.is-final');if(c)window.scrollTo(0,c.getBoundingClientRect().top+window.scrollY-160)});
await q.waitForTimeout(500);
console.log('PHONE_CREST',JSON.stringify(await q.evaluate(()=>{const c=document.querySelector('.td-crest');return c?{cls:c.className,visible:c.getBoundingClientRect().width>0,opacity:getComputedStyle(c).opacity}:null})));
await q.screenshot({path:'/downloads/t1-390-live.png'});
await b.close();
