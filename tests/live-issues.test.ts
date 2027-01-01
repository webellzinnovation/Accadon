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
