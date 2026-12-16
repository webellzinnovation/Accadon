import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:1440,height:1200});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(1200);
const r=await p.evaluate(()=>{
  const d=document.querySelector('#tournaments .ds-bracket--demo');
  const out={demoPaths:d?d.querySelectorAll('.ds-wires path').length:null, demoCards:d?d.querySelectorAll('.ds-match').length:null,
             allPaths:document.querySelectorAll('.ds-wires path').length};
  const t=document.querySelector('#tdetail .ds-bracket');
  out.tdPaths=t?t.querySelectorAll('.ds-wires path').length:null;
  return out;
});
console.log(JSON.stringify(r)); await b.close();
