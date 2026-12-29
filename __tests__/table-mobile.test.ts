import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('evals category badge does not wrap, Try button is 44px', () => {
  const s = read('src/app/(dashboard)/evals/EvalsClient.tsx');
  assert.match(s, /whitespace-nowrap[^"]*">\s*\{CATEGORY_LABELS/);
  assert.match(s, /min-h-\[44px\][^"]*"[^>]*>\s*<span>Try this job/);
});

test('analyzer sign-in links are 44px tap targets', () => {
  const s = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.doesNotMatch(s, /className="underline font-bold">Sign in/);
  assert.match(s, /inline-flex min-h-\[44px\] items-center underline font-bold/);
});

test('header logo link is a 44px tap target', () => {
  const s = read('src/components/Navigation.tsx');
  assert.match(s, /<Link href="\/" className="flex min-h-\[44px\] items-center/);
});
