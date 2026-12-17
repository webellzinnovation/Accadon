import {chromium} from 'playwright';
const base = 'https://accadon.onrender.com';
const api = await fetch(base + '/api/live/public/tournaments').then(r => r.json()).catch(e => ({error: String(e)}));
console.log('API', JSON.stringify((api.tournaments || []).map(t => t.name + ' | ' + t.organizer_name + ' | ' + t.entries + 'e/' + t.draws + 'd')), api.error || '');
const b = await chromium.launch();
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  await p.goto(base + '/tournaments', {waitUntil: 'networkidle'});
  await p.waitForTimeout(1200);
  const cards = await p.$$eval('.tour-list-card', ns => ns.map(n => ({
    name: n.querySelector('h2')?.textContent?.trim(),
    meta: n.querySelector('.tour-card-meta')?.textContent?.trim(),
    line: n.querySelector('p')?.textContent?.trim(),
    academy: n.querySelector('.tour-academy-line b')?.textContent?.trim(),
    round: n.querySelector('.tour-card-round')?.textContent?.trim(),
    href: n.querySelector('a.tour-card-action')?.getAttribute('href'),
  })));
  console.log(w, 'cards', JSON.stringify(cards, null, 1));
  const demo = await p.$$eval('body', ns => (ns[0].innerText.match(/DEMO|Demo|Sample|Fictional|City Circuit|Two Category/gi) || []));
  console.log(w, 'demo words on page:', JSON.stringify(demo));
  await p.screenshot({path: `/downloads/dir-${w}.png`, fullPage: false});
  await p.close();
}
await b.close();
