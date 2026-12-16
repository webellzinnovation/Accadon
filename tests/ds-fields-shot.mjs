import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
const el=await p.$('#fields'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
await el.screenshot({path:'/workspace/shots/fields-open-390.png'});
// press the add button mid-animation to show the press state
const add=await p.$('.ds-add'); await add.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
await add.screenshot({path:'/workspace/shots/add-390.png'});
console.log('ok', (await el.boundingBox()));
await b.close();
