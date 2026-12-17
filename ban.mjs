import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2600);
const labels=await p.evaluate(()=>[...document.querySelectorAll('button,a')].map(n=>((n.textContent||'').trim()||n.getAttribute('aria-label')||'').slice(0,44)).filter(Boolean).slice(0,45));
console.log(JSON.stringify(labels));
await b.close();
