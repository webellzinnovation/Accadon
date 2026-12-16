import {chromium} from 'playwright';
const f='file:///workspace/accadon-dev/docs/design-page.html';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390,768,1280]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:844});
  await p.goto(f,{waitUntil:'load'});
  const r=await p.evaluate(()=>{
    const cs=e=>getComputedStyle(e);
    const trig=document.querySelector('.ds-trigger');
    const menu=document.querySelector('.kit-select-menu');
    const cal=document.querySelector('.kit-picker-surface');
    const sec=document.querySelector('.live-secondary');
    const dis=[...document.querySelectorAll('.button.primary[disabled]')][0];
    const dock=document.querySelector('.ds-dock');
    const labels=[...document.querySelectorAll('.ds-dock > *')];
    const bb=el=>el?el.getBoundingClientRect():null;
    let overlap=0; for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=bb(labels[i]),c=bb(labels[j]);if(a&&c&&a.width&&c.width&&a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1)overlap++;}
    const dockOut=dock?[...dock.querySelectorAll('*')].filter(e=>{const x=bb(e);return x&&(x.left<-0.5||x.right>innerWidth+0.5)}).length:0;
    return {
      scrollW:document.scrollingElement.scrollWidth, inner:innerWidth,
      placeholders:(document.body.innerText.match(/\{[a-z_]+\}/g)||[]).length,
      trigOutline:trig?cs(trig).outlineColor+' '+cs(trig).outlineWidth:'none',
      trigBorder:trig?cs(trig).borderColor:'-',
      menuBottom:menu?Math.round(bb(menu).bottom):null, calTop:cal?Math.round(bb(cal).top):null,
      collide:(()=>{if(!menu||!cal)return null;const a=bb(menu),c=bb(cal);return !(a.right<=c.left||c.right<=a.left||a.bottom<=c.top||c.bottom<=a.top);})(),
      triggerW:trig?Math.round(bb(trig).width):null,
      secBorder:sec?cs(sec).borderTopWidth+' '+cs(sec).borderTopStyle+' '+cs(sec).borderTopColor:'-',
      disAfter:dis?getComputedStyle(dis,'::after').display:'-',
      dockLabels:labels.length, dockOverlap:overlap, dockOut,
      note:!!document.querySelector('.ds-note')
    };
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
