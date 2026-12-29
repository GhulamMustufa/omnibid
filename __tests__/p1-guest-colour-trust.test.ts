import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guestSampleOutcome } from '../src/lib/guestSample';

const read = (p: string) => readFileSync(p, 'utf8');
const SAMPLE = 'Build an AI helper with Next.js. Budget: $4,500 fixed.';

test('P1-1 guest own text never gets sample verdict, only exact sample job does', () => {
  assert.equal(guestSampleOutcome('', [SAMPLE]), 'empty');
  assert.equal(guestSampleOutcome('   ', [SAMPLE]), 'empty');
  assert.equal(guestSampleOutcome('EASY MONEY $5000 per day. Buy gift cards, message me on Telegram, pay fee first', [SAMPLE]), 'blocked-own-text');
  assert.equal(guestSampleOutcome('asdf qwer zxcv nonsense', [SAMPLE]), 'blocked-own-text');
  assert.equal(guestSampleOutcome('Senior React role, $3,000 fixed, clear scope, share examples.', [SAMPLE]), 'blocked-own-text');
  assert.equal(guestSampleOutcome('x'.repeat(20000), [SAMPLE]), 'blocked-own-text');
  assert.equal(guestSampleOutcome(SAMPLE + ' edited by guest', [SAMPLE]), 'blocked-own-text');
  assert.equal(guestSampleOutcome('  ' + SAMPLE + '  ', [SAMPLE]), 'sample');
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(page, /Sample only\. Not a result for your job\./);
  assert.match(page, /guestSampleOutcome/);
  assert.match(page, /guestBlocked/);
});

test('P1-2 guest sample wording is true: sample profile, not saved, sample draft', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.doesNotMatch(page, /your main skills/);
  assert.doesNotMatch(page, /Evaluated skills against user profile/);
  assert.doesNotMatch(page, /Drafted highly tailored proposal using past projects/);
  assert.match(page, /Sample profile — not saved/);
  assert.match(page, /Not saved — sign in to save/);
  assert.match(page, /Sample draft/);
  assert.match(page, /Sample proposal draft/);
  // signed-in path keeps true wording
  assert.match(page, /Checked against your profile/);
  assert.match(page, /Saved in My checks when done/);
  // guest checking state must not claim checking/saving their job
  assert.match(page, /Loading sample result/);
});

test('P1-3 main buttons are navy with white text, no dark mustard main buttons', () => {
  const css = read('src/app/globals.css');
  assert.match(css, /\.btn-main\s*\{[^}]*background:\s*#132f52[^}]*color:\s*#fff/);
  assert.match(css, /\.btn-quiet\s*\{/);
  for (const f of [
    'src/components/landing/HeroSection.tsx',
    'src/components/landing/DiscoveryPage.tsx',
    'src/components/landing/FinalCTASection.tsx',
    'src/components/landing/HowItWorksSection.tsx',
    'src/components/landing/PricingSection.tsx',
    'src/components/landing/LandingNav.tsx',
    'src/app/(dashboard)/analyzer/page.tsx',
  ]) {
    const src = read(f);
    assert.doesNotMatch(src, /bg-warning[^"]*text-slate-950|from-amber-500 to-amber-400/, f);
    assert.match(src, /btn-main/, f);
  }
});

test('P1-4 guest home: See a sample result is the one main button, sign-in quiet', () => {
  const hero = read('src/components/landing/HeroSection.tsx');
  const sampleAt = hero.indexOf('See a sample result');
  const signInAt = hero.indexOf('Sign in — 5 free checks a day');
  assert.ok(sampleAt > -1 && signInAt > -1 && sampleAt < signInAt, 'sample CTA first');
  assert.match(hero, /href="\/analyzer"[\s\S]{0,200}btn-main/);
  assert.match(hero, /'\/sign-in'[\s\S]{0,200}btn-quiet/); // guest quiet; signed-in goes to /analyzer
});

test('P1-5 small colour text readable: no green on brown, navy on light amber tint', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.doesNotMatch(page, /bg-success\/20 text-emerald-700/);
  assert.match(page, /bg-amber-100 text-slate-900[^"]*dark:bg-amber-400\/15 dark:text-amber-200/);
  const hero = read('src/components/landing/HeroSection.tsx');
  // small amber eyebrow / MAYBE word on light must use dark readable amber
  assert.match(hero, /text-amber-800 dark:text-warning/);
});
