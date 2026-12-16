import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:1440,height:1000});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(700);
const out=await p.evaluate(()=>[...document.querySelectorAll('#tdetail .td-deco svg')].map(sv=>{
  const sr=sv.getBoundingClientRect();
  return {cls:sv.getAttribute('class'),sw:+sr.width.toFixed(1),sh:+sr.height.toFixed(1),
    kids:[...sv.children].map(k=>{const r=k.getBoundingClientRect();return {tag:k.tagName,w:+r.width.toFixed(1),l:+(r.left-sr.left).toFixed(1),r:+(r.right-sr.left).toFixed(1)};})};
}));
console.log(JSON.stringify(out,null,1));
await b.close();
