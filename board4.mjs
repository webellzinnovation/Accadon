import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
const url = 'https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 1900, height: 1000}});
await p.goto(url, {waitUntil: 'networkidle'});
await p.waitForTimeout(2200);
for (const el of await p.$$('button,[role=tab]')) {
  const t = (await el.innerText().catch(() => '')).trim();
  if (/^under-19 singles$/i.test(t)) { await el.click(); break; }
}
await p.waitForTimeout(1400);
const box = await p.evaluate(() => {
  const sc = document.querySelector('.ds-draw-scroll');
  sc.style.overflow = 'visible';
  sc.style.width = 'max-content';
  sc.style.maxWidth = 'none';
  const r = sc.getBoundingClientRect();
  return {x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height)};
});
await p.screenshot({path: '/downloads/page-1900.png', fullPage: true});
console.log('page shot', JSON.stringify(box));
await p.close();
await b.close();
// crop with python/PIL in the same box
execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open('/downloads/page-1900.png')
print('page', im.size)
x,y,w,h = ${box.x}, ${box.y}, ${box.w}, ${box.h}
box = (x, y, min(x+w, im.size[0]), min(y+h, im.size[1]))
im.crop(box).save('/downloads/bracket-final-1900.png')
print('crop', box)
`], {stdio: 'inherit'});
