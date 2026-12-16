import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const out={};
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await p.waitForTimeout(400);
  // page title block
  const head=await p.$('.ap-head'); await head.screenshot({path:`/tmp/title-${w}.png`});
  // band
  const bar=await p.$('.ds-topbar'); await bar.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const bb=await bar.boundingBox();
  await p.screenshot({path:`/tmp/head-${w}.png`,clip:{x:Math.round(bb.x),y:Math.round(bb.y),width:Math.round(bb.width),height:Math.round(bb.height)+9}});
  // whole header section
  const sec=await p.$('#topbar'); await sec.screenshot({path:`/tmp/headsec-${w}.png`});
  out[w]=await p.evaluate(()=>{
    const cs=e=>getComputedStyle(e);
    const h1=document.querySelector('.ap-head h1');
    const r=e=>{const b=e.getBoundingClientRect();return {x:+b.x.toFixed(1),y:+b.y.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1),r:+b.right.toFixed(1),b:+b.bottom.toFixed(1)}};
    const bar=document.querySelector('.ds-topbar');
    const circle=document.querySelector('.ds-topbar-action');
    const brand=document.querySelector('.ds-brand b');
    const em=document.querySelector('.ds-brand em');
    const br=r(bar),cr=r(circle),brr=r(brand),er=r(em);
    // title line count: number of client rects of the h1's text nodes
    const rects=[...h1.getClientRects()].length;
    const emEl=h1.querySelector('em');
    return {
      h1font:cs(h1).fontFamily, h1size:cs(h1).fontSize, h1stretch:cs(h1).fontStretch,
      h1box:r(h1), h1lines:Math.round(h1.getBoundingClientRect().height/parseFloat(cs(h1).lineHeight)),
      emfont:cs(emEl).fontFamily, emcolor:cs(emEl).color, embox:r(emEl),
      emTop:+emEl.getBoundingClientRect().top.toFixed(1), h1Top:+h1.getBoundingClientRect().top.toFixed(1),
      h2font:cs(document.querySelector('.ds-block-head h2')).fontFamily,
      thfont:cs(document.querySelector('.ds-table-card thead th')).fontFamily,
      pillfont:cs(document.querySelector('.ds-pill')).fontFamily,
      chipfont:cs(document.querySelector('.ds-chip')).fontFamily,
      bodyfont:cs(document.body).fontFamily,
      tdfont:cs(document.querySelector('.ds-table-card tbody td')).fontFamily,
      bar:{...br, padL:cs(bar).paddingLeft, padR:cs(bar).paddingRight, height:cs(bar).height},
      circle:{...cr, d:cr.w, rightInset:+(br.r-cr.r).toFixed(1)},
      brand:{...brr, capApprox:+(brr.h).toFixed(1), leftInset:+(brr.x-br.x).toFixed(1)},
      em:{...er},
      brandFont:cs(brand).fontFamily, brandSize:cs(brand).fontSize, emSize:cs(em).fontSize,
      scrollW:document.documentElement.scrollWidth, innerW:innerWidth,
      h1ratio:+(h1.getBoundingClientRect().width/innerWidth).toFixed(3)
    };
  });
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
