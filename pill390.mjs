import { chromium } from 'playwright';
const b = await chromium.launch();
const out = {};
for (const door of ['app','partner']) {
  const p = await b.newPage({ viewport: { width: 390, height: 900 } });
  await p.goto(`https://accadon.onrender.com/#/${door}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  out[door] = await p.evaluate(() => {
    const r = (el) => { if(!el) return null; const b=el.getBoundingClientRect(); return {t:Math.round(b.top),l:Math.round(b.left),w:Math.round(b.width),h:Math.round(b.height),r:Math.round(b.right),bot:Math.round(b.bottom)}; };
    const word = document.querySelector('.door-header .brand, .brand');
    const chips = [...document.querySelectorAll('.ui-chip, .brand-card-heading .ui-chip')].map(c=>({txt:c.textContent.trim().slice(0,20),box:r(c),pos:getComputedStyle(c).position}));
    const card = document.querySelector('.live-form-card');
    const demo = document.querySelector('[class*=demo], .live-demo');
    const fine = [...document.querySelectorAll('p,small,div')].map(e=>e.textContent).filter(t=>t && t.includes('pre-filled')).slice(0,2);
    return {
      wordmark: r(word), wordText: word?word.textContent.trim():null, wordFont: word?getComputedStyle(word).fontFamily:null,
      chips, card: r(card), demo: demo?{box:r(demo),html:demo.innerText.slice(0,600)}:null,
      fine, scrollW: document.documentElement.scrollWidth,
      headH: (document.querySelector('.door-header')||{}).offsetHeight
    };
  });
  await p.screenshot({ path: `/downloads/live-${door}-390.png`, fullPage: false });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
