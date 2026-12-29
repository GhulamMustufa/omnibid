import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('hero sample card: APPLY + 3 reasons, no tiny-number clutter', () => {
  const hero = read('src/components/landing/HeroSection.tsx');
  assert.match(hero, /APPLY/);
  assert.match(hero, /Strong React \+ TypeScript match/);
  assert.match(hero, /Pay looks fair/);
  assert.match(hero, /Client history not known — shown, not guessed/);
  assert.doesNotMatch(hero, /91% sure/);
  assert.doesNotMatch(hero, /\/100/);
  assert.doesNotMatch(hero, /Your experience used/);
  assert.doesNotMatch(hero, /text-\[10px\]|text-\[11px\]/);
});

test('analyzer: optional fields stay behind one toggle, readable sizes', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(page, /Add details \(optional\)/);
  assert.match(page, /showAdvanced &&/);
  // no sub-12px text left on the analyzer page
  assert.doesNotMatch(page, /text-\[10px\]|text-\[11px\]/);
});

test('jargon renames: How we checked, Weak match, connects explained', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.doesNotMatch(page, /Agent Trace|AGENT EXECUTION TRACE/);
  assert.match(page, /How we checked/);
  assert.doesNotMatch(page, /'Disjoint'/);
  assert.match(page, /'Weak match'/);
  assert.doesNotMatch(page, /Scope Clarity/);
  assert.match(page, /connects \(Upwork application credits\)/);
  const proof = read('src/components/landing/SampleProofSection.tsx');
  assert.match(proof, /connects \(the credits you spend to apply on Upwork\)/);
  const checker = read('src/app/freelance-job-checker/page.tsx');
  assert.match(checker, /connects \(the credits you spend to apply on Upwork\)/);
});

test('pricing: free plan is the hero, paid waitlist plans shrink', () => {
  const pricing = read('src/components/landing/PricingSection.tsx');
  assert.doesNotMatch(pricing, /sm:grid-cols-3/);
  assert.match(pricing, /lg:col-span-3/);
  assert.match(pricing, /Sign in — 5 free checks a day/);
  assert.match(pricing, /Planned — not for sale yet/);
  // waitlist mailto still works for both paid plans
  assert.match(pricing, /mailto:ghulammustafa\.mf@gmail\.com\?subject=OmniBid%20waitlist%3A%20Freelancer%20Pro/);
  assert.match(pricing, /mailto:ghulammustafa\.mf@gmail\.com\?subject=OmniBid%20waitlist%3A%20Agency/);
});

test('evals: show 6 + See more, honest timing copy', () => {
  const evals = read('src/app/(dashboard)/evals/EvalsClient.tsx');
  assert.match(evals, /useState\(6\)/);
  const slices = evals.match(/filteredCases\.slice\(0, showCount\)/g) || [];
  assert.ok(slices.length >= 2, 'mobile cards and desktop table both limited');
  assert.match(evals, /See more test jobs/);
  assert.doesNotMatch(evals, /avgLatencyMs \/ 1000/);
  assert.match(evals, /verdict in a few seconds, clear skips instant/);
  assert.doesNotMatch(evals, /Multi-Agent Triage|Benchmark Target|latency\)/);
});

import { existsSync } from 'node:fs';
test('discovery sticky mobile CTA + sign-in branding + dead assets gone', () => {
  const disc = read('src/components/landing/DiscoveryPage.tsx');
  assert.match(disc, /fixed bottom-0[\s\S]*sm:hidden|sm:hidden[\s\S]*fixed bottom-0/);
  const signin = read('src/app/sign-in/[[...sign-in]]/page.tsx');
  assert.match(signin, /OmniBid/);
  assert.match(signin, /5 free checks a day/);
  assert.equal(existsSync('public/logo.png'), false);
  assert.equal(existsSync('public/favicon.jpg'), false);
});
