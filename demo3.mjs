import { chromium } from 'playwright';
const b=await chromium.launch();
for (const [route,name] of [['/#/app','app'],['/#/partner','partner']]){
  const p=await b.newPage({viewport:{width:1280,height:1000}});
  await p.goto('https://accadon.onrender.com'+route,{waitUntil:'networkidle',timeout:90000});
  await p.waitForTimeout(2200);
  const block=await p.evaluate(()=>{
    const btns=[...document.querySelectorAll('button')].filter(n=>/^(Organiser|Academy|Coach|Parent)\b/i.test((n.textContent||'').trim()));
    return btns.map(n=>({txt:(n.textContent||'').trim().slice(0,60),disabled:(n as HTMLButtonElement).disabled}));
  });
  console.log(route,'BLOCK',JSON.stringify(block));
  await p.evaluate(()=>{const s=[...document.querySelectorAll('section')].pop();if(s)window.scrollTo(0,s.getBoundingClientRect().top+window.scrollY-120)});
  await p.waitForTimeout(400);
  await p.screenshot({path:`/downloads/demo-${name}-1280.png`});
  // click the first available entry and see if it signs in
  if(block.length){
    const clicked=await p.evaluate(()=>{
      const btn=[...document.querySelectorAll('button')].find(n=>/^(Organiser|Academy|Coach|Parent)\b/i.test((n.textContent||'').trim())&&!(n as HTMLButtonElement).disabled);
      if(!btn)return null;
      btn.click();return (btn.textContent||'').trim().slice(0,40);
    });
    await p.waitForTimeout(3500);
    const after=await p.evaluate(()=>({url:location.hash,shell:!!document.querySelector('.app-shell,.workspace-shell'),h:document.querySelector('h1,h2')?.textContent?.slice(0,60)||null,err:document.querySelector('.live-error')?.textContent||null}));
    console.log(route,'CLICKED',clicked,'AFTER',JSON.stringify(after));
    await p.screenshot({path:`/downloads/demo-${name}-after.png`});
  }
  await p.close();
}
await b.close();
