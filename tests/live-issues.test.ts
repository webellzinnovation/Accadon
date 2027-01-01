import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixtureRows} from '../src/ProductWorkspace';
import {previews} from '../src/previewData';
import {plural} from '../src/plural';
test('workflow preview rows never contain undefined',()=>{
 for(const s of previews){const rows=fixtureRows(s);
  assert(!JSON.stringify(rows).includes('undefined'),`${s.id} rows contain undefined: ${JSON.stringify(rows)}`)}
});
test('plural grammar for entry/category/event',()=>{
 assert.equal(plural(1,'entry','entries'),'1 entry');
 assert.equal(plural(2,'entry','entries'),'2 entries');
 assert.equal(plural(1,'category','categories'),'1 category');
 assert.equal(plural(1,'event'),'1 event');
});
import {readFileSync} from 'node:fs';
test('header controls share one 44px centre line and login sheet is comfortable',()=>{
 const css=readFileSync('src/design-fixes.css','utf8');
 assert.match(css,/\.header \.login-link,html\[data-design="kit"\] \.header \.menu-toggle|html\[data-design="kit"\] \.header \.login-link,html\[data-design="kit"\] \.header \.menu-toggle/);
 assert.match(css,/height:44px!important;min-height:44px!important;max-height:44px!important/);
 assert.match(css,/\.login-menu-panel a,\.door-header \.login-menu-panel a\{[^}]*min-height:64px!important;padding:12px 16px!important/s);
 assert.match(css,/position:fixed!important;left:max\(16px,env\(safe-area-inset-left\)\)!important/);
});
test('workspace load only ends the session on a real 401',()=>{
 const src=readFileSync('src/LiveWorkspace.tsx','utf8');
 assert.match(src,/status===401\|\|text\.includes\('Sign in'\)/);
 assert.doesNotMatch(src,/setError\(text\);setUser\(null\)/);
});
