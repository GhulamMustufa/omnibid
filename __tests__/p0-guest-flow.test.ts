import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('guest CTA is honest: sign in 5 free/day + see a sample, no bait-switch', () => {
  const hero = read('src/components/landing/HeroSection.tsx');
  const discovery = read('src/components/landing/DiscoveryPage.tsx');
  assert.match(hero, /Sign in — 5 free checks a day/);
  assert.match(hero, /See a sample result/);
  assert.doesNotMatch(discovery, /Check a job free/);
  assert.match(discovery, /Sign in — 5 free checks a day/);
  assert.match(discovery, /See a sample/);
});

test('analyzer: samples above paste box for guests, guest button says sample', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(page, /isSignedIn \? 'order-4' : 'order-2'/);
  assert.match(page, /See a sample result/);
  assert.match(page, /Sign in — 5 free checks a day/);
});

test('broken red-flags sentence and awkward hero line fixed, easy words', () => {
  const flags = read('src/app/freelance-job-red-flags/page.tsx');
  assert.doesNotMatch(flags, /work keeps growing, pay does not waiting/);
  assert.match(flags, /work keeps growing but pay does not/);
  const hero = read('src/components/landing/HeroSection.tsx');
  assert.doesNotMatch(hero, /signs the client is real, and job quality/);
  assert.match(hero, /Paste a job\. OmniBid checks your skills, the pay, and if the client looks real/);
});

test('light-mode amber text contrast: warning token dark enough on white', () => {
  const css = read('src/app/globals.css');
  const light = css.split('\n.dark {')[0];
  const m = light.match(/--warning:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  assert.ok(m, 'light --warning token exists');
  const lightness = Number(m[3]);
  assert.ok(lightness <= 34, `light warning lightness ${lightness}% too light for white bg`);
  // dark mode keeps bright amber
  const dark = css.split('\n.dark {')[1];
  assert.match(dark, /--warning:\s*45 93% 47%/);
});
