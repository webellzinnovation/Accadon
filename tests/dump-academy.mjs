// Dump the academy records the app shows, straight from the running server's API,
// so there is an off-app copy of the roster before any export path is removed.
// Usage: node tests/dump-academy.mjs <out.json> [email]
import {spawn} from 'node:child_process';
import {writeFileSync} from 'node:fs';

const out = process.argv[2] || '/workspace/academy-backup.json';
const email = process.argv[3] || 'draws-admin@example.test';
const server = spawn('node', ['--import', 'tsx', 'tests/live-fixture-server.ts'], {stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, FIXTURE_DRAWS: '1', FIXTURE_PAYMENTS: '1', ACCADON_TEST_SIGNIN: '1'}});
const ready = new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), 60000); server.stdout.on('data', d => { if (String(d).includes('READY')) { clearTimeout(t); res(); } }); });
const base = 'http://127.0.0.1:3001/api/live';
const get = async (p) => { const r = await fetch(base + p, {headers: {cookie: cookie, origin: 'http://127.0.0.1:5173'}}); if (!r.ok) throw new Error(p + ' -> ' + r.status); return r.json(); };
let cookie = '';
try {
  await ready;
  const signin = await fetch(base + '/test/signin', {method: 'POST', headers: {'Content-Type': 'application/json', origin: 'http://127.0.0.1:5173', referer: 'http://127.0.0.1:5173/signin-as'}, body: JSON.stringify({email})});
  if (!signin.ok) throw new Error('signin failed ' + signin.status);
  cookie = (signin.headers.get('set-cookie') || '').split(';')[0];
  const me = await get('/me');
  const players = await get('/academy/players');
  const subs = await get('/academy/subscriptions');
  const assess = await get('/academy/assessments');
  const details = [];
  for (const p of players.rows || players.players || []) {
    details.push(await get('/academy/players/' + p.id));
  }
  const doc = {
    taken_at: new Date().toISOString(),
    source: 'fixture dataset served by tests/live-fixture-server.ts (in-memory PGlite, no DATABASE_URL on this machine)',
    signed_in_as: me.user ? me.user.email : email,
    academy: me.academy || null,
    players: players.rows || players.players || [],
    subscriptions: subs,
    assessments: assess,
    player_details: details,
  };
  const parents = new Set();
  for (const d of details) for (const g of (d.parents || [])) parents.add(g.id || g.display_name);
  const counts = {
    players: doc.players.length,
    parents: parents.size,
    packages: (subs.packages || []).length,
    subscription_rows: (subs.rows || []).length,
    payment_records: (subs.rows || []).filter(r => r.fee_paise !== null && r.fee_paise !== undefined).length,
    paid_players: (subs.rows || []).filter(r => r.paid).length,
    attendance_rows: details.reduce((n, d) => n + ((d.attendance && d.attendance.marked) || 0), 0),
    assessments: (assess.rows || []).length,
    player_detail_records: details.length,
  };
  doc.counts = counts;
  writeFileSync(out, JSON.stringify(doc, null, 1));
  console.log('WROTE', out);
  console.log('COUNTS', JSON.stringify(counts));
} finally { server.kill(); }
