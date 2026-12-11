import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {dateLabel, dateRangeLabel} from '../src/format-date';

test('public dates read as 2 Nov 2026, never as the raw ISO string', () => {
  assert.equal(dateLabel('2026-11-02T00:00:00.000Z'), '2 Nov 2026');
  assert.equal(dateLabel('2026-11-02'), '2 Nov 2026');
  assert.equal(dateLabel('2026-01-09'), '9 Jan 2026');
  assert.equal(dateLabel('2027-12-31T10:00:00Z'), '31 Dec 2027');
  assert.equal(dateLabel(null), '');
  assert.equal(dateLabel(undefined), '');
  assert.equal(dateLabel(''), '');
});

test('a date range keeps both days', () => {
  assert.equal(dateRangeLabel('2026-11-02', '2026-11-02T00:00:00.000Z'), '2 Nov 2026');
  assert.equal(dateRangeLabel('2026-11-02', '2026-11-04'), '2 Nov 2026 to 4 Nov 2026');
  assert.equal(dateRangeLabel('2026-11-02', null), '2 Nov 2026');
  assert.equal(dateRangeLabel(null, null), '');
});

test('no page loads a third-party font stylesheet (the production CSP blocks it)', () => {
  const files = ['src/brand-fonts.css','src/dark-theme.css','src/styles.css','src/app-theme.css','src/design-system.css','src/glass-theme.css','src/overview-concept.css'];
  for (const f of files) {
    if (!existsSync(f)) continue;
    const css = readFileSync(f, 'utf8');
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(css), `${f} must not reference Google Fonts`);
    assert.ok(!/@import\s+url\(['"]?https?:/.test(css), `${f} must not @import a remote stylesheet`);
  }
});

test('every self-hosted @font-face file exists in public/fonts', () => {
  const css = readFileSync('src/brand-fonts.css', 'utf8') + readFileSync('src/dark-theme.css', 'utf8');
  const urls = [...css.matchAll(/url\('(\/fonts\/[^']+)'\)/g)].map(m => m[1]);
  assert.ok(urls.length >= 5, `expected Funnel, Space Grotesk, Archivo and Noto Sans faces, found ${urls.length}`);
  for (const u of urls) assert.ok(existsSync('public' + u), `${u} is referenced but missing`);
});

test('the rupee face sits in both brand stacks', () => {
  const css = readFileSync('src/brand-fonts.css', 'utf8');
  assert.match(css, /--font-head:[^;]*'Noto Sans'/);
  assert.match(css, /--font-body:[^;]*'Noto Sans'/);
});

test('the login stage note matches what is live', () => {
  const src = readFileSync('src/LiveWorkspace.tsx', 'utf8');
  assert.ok(!src.includes('Coaching, draws, results and payments are not enabled yet'), 'stale stage copy is back');
  assert.ok(src.includes('draws, scoring and standings are connected'), 'stage copy lost the draws/results line');
});
