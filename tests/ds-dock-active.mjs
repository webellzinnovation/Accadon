import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{
    const dock=document.querySelector('.ds-dock');
    const active=dock.querySelector('button.is-active');
    const lab=active.querySelector('.ds-dock-word'), ico=active.querySelector('.ds-dock-ico');
    const dot=getComputedStyle(active,'::after');
    const others=[...dock.querySelectorAll('button:not(.is-active) .ds-dock-word')].map(e=>getComputedStyle(e).color);
    return {label:getComputedStyle(lab).color, glyph:getComputedStyle(ico).color,
            dotColor:dot.backgroundColor, dotW:dot.width, dotH:dot.height, dotContent:dot.content,
            others, sameAsOthers: others.includes(getComputedStyle(lab).color),
            scrollW:document.scrollingElement.scrollWidth, inner:innerWidth};
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
