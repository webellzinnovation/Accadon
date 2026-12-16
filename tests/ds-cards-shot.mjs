import {chromium} from 'playwright';
const tag=process.argv[2]||'before';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  const el=await p.$('#cards'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await el.screenshot({path:`/workspace/shots/cards-${tag}-${w}.png`});
  const m=await p.evaluate(()=>{
    const inside=(child,parent)=>{const a=child.getBoundingClientRect(),c=parent.getBoundingClientRect();
      return {inTop:Math.round(a.top-c.top), inBottom:Math.round(c.bottom-a.bottom), inside:a.top>=c.top-0.5&&a.bottom<=c.bottom+0.5&&a.left>=c.left-0.5&&a.right<=c.right+0.5};};
    const out=[];
    document.querySelectorAll('#cards .ap-list-row').forEach((row,i)=>{
      const name=row.querySelector('.ap-row-name'), sub=row.querySelector('.ap-row-sub');
      out.push({row:i, nameInside:name?inside(name,row).inside:null, subInside:sub?inside(sub,row).inside:null,
        rowBg:getComputedStyle(row).backgroundColor, rowH:Math.round(row.getBoundingClientRect().height)});
    });
    document.querySelectorAll('#cards .ap-figures article').forEach((art,i)=>{
      const sub=art.querySelector('span');
      out.push({tile:i, subInside:sub?inside(sub,art):null, artH:Math.round(art.getBoundingClientRect().height)});
    });
    const over=[];
    document.querySelectorAll('#cards .ap-list-row,#cards .ap-tile,#cards .ap-figures article').forEach((el,i)=>{
      const a=el.getBoundingClientRect(), par=el.parentElement.getBoundingClientRect();
      if(a.right>par.right+0.5||a.left<par.left-0.5) over.push({i, cls:el.className, right:Math.round(a.right), parRight:Math.round(par.right)});
    });
    return {scrollW:document.scrollingElement.scrollWidth, inner:innerWidth, overflow:over, out};
  });
  console.log(w, JSON.stringify(m,null,0));
  await p.close();
}
await b.close();
