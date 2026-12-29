import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p: string) => readFileSync(p, 'utf8');

test('P3-14 normal list icons are navy, red only real warnings', () => {
  const s = read('src/components/landing/WhoIsItForSection.tsx');
  assert.doesNotMatch(s, /text-danger[^>]*>✗/);
  assert.match(s, /text-\[#132f52\][^>]*>•/);
});

test('P3-15 paste box shows count and true limit words', () => {
  const s = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(s, /JOB_TEXT_MAX_CHARS/);
  assert.match(s, /letters/);
  assert.match(s, /50,000/);
  assert.match(s, /20,000/);
  assert.match(s, /may not be fully read|not be fully read/);
  assert.match(s, /too long/i);
});

test('P3-16 hard words become easy words in user UI', () => {
  const det = read('src/components/landing/DeterministicSection.tsx');
  assert.doesNotMatch(det, /Deterministic Protection|Deterministic gates|Deterministic —/);
  assert.match(det, /Clear rules/);
  for (const f of ['src/app/privacy/page.tsx', 'src/app/terms/page.tsx'])
    assert.doesNotMatch(read(f), /the analyzer/, f);
  const trace = read('src/app/(dashboard)/traces/[id]/page.tsx');
  assert.doesNotMatch(trace, /Deterministic Gate|>Red Flags</);
  assert.match(trace, /Warning signs/);
});

test('P3-17 rating formats to two decimals, 4.95/5', async () => {
  const m = await import('../src/lib/formatRating');
  assert.equal(m.formatRating(4.949999999999999), '4.95');
  assert.equal(m.formatRatingOutOfFive(4.949999999999999), '4.95/5');
  assert.equal(m.formatRatingOutOfFive(5), '5.00/5');
  assert.match(read('src/app/(dashboard)/evals/EvalsClient.tsx'), /formatRatingOutOfFive/);
});

test('P3-18 one button state set: tap, disabled, focus, second', () => {
  const css = read('src/app/globals.css');
  assert.match(css, /\.btn-main:active/);
  assert.match(css, /\.btn-main:disabled\s*\{[^}]*background:\s*#e2e8f0[^}]*color:\s*#64748b/);
  assert.match(css, /\.btn-main:focus-visible/);
  assert.match(css, /\.btn-quiet\s*\{[^}]*border:\s*1px solid #132f52/);
  assert.match(css, /\.btn-quiet:active/);
  assert.match(css, /\.btn-quiet:disabled/);
  assert.match(css, /\.btn-quiet:focus-visible/);
});
