import test from 'node:test';import assert from 'node:assert/strict';
import {can,effectiveRoles,COACH_ADMIN_BUNDLE,ORGANISER_COACH_BUNDLE,OPS_ONLY_BUNDLE,FINANCE_ONLY_BUNDLE} from '../src/permissions';
test('combined roles union: organiser+coach',()=>{
  const a={roles:['organizer','coach'] as const,bundles:[]};
  assert.ok(can({...a,roles:[...a.roles]},'tournaments','create'));
  assert.ok(can({...a,roles:[...a.roles]},'assessments','edit'));
  assert.ok(!can({...a,roles:[...a.roles]},'fees','view'));
});
test('Coach+Admin bundle gives full permissions',()=>{
  const a={roles:[],bundles:[COACH_ADMIN_BUNDLE]};
  for(const c of ['players','fees','staff','settings'] as const)assert.ok(can(a,c,'delete'),c);
  assert.deepEqual(effectiveRoles(a).sort(),['academy_admin','coach']);
});
test('ops-only cannot touch fees; finance-only cannot edit players',()=>{
  assert.ok(can({roles:[],bundles:[OPS_ONLY_BUNDLE]},'entries','create'));
  assert.ok(!can({roles:[],bundles:[OPS_ONLY_BUNDLE]},'fees','view'));
  assert.ok(can({roles:[],bundles:[FINANCE_ONLY_BUNDLE]},'fees','edit'));
  assert.ok(!can({roles:[],bundles:[FINANCE_ONLY_BUNDLE]},'players','edit'));
  assert.ok(can({roles:[],bundles:[FINANCE_ONLY_BUNDLE]},'players','view'));
});
test('organiser+coach bundle roles combine',()=>{
  assert.deepEqual(effectiveRoles({roles:['player'],bundles:[ORGANISER_COACH_BUNDLE]}).sort(),['coach','organizer','player']);
});
