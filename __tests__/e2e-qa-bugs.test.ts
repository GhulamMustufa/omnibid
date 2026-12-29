import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseJobBudget } from '../src/lib/jobBudget';
import { calibrateFitScore } from '../src/lib/fitScore';
import { dedupeReasons } from '../src/lib/resultText';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('scam fee is not a budget, real budget still wins', () => {
  assert.equal(parseJobBudget('Send a $50 gift card fee on Telegram. No unpaid test.').budget, undefined);
  assert.equal(parseJobBudget('Pay $50 fee to start, bank login needed.').budget, undefined);
  assert.equal(parseJobBudget('Activation fee is $75. Budget: $2,000 fixed for React work.').budget, 2000);
  assert.equal(parseJobBudget('Project fee: $4,500 for the dashboard.').budget, 4500);
});

test('nonsense low-signal job cannot have strong skills match', () => {
  const score = calibrateFitScore({ aiScore: 85, requirements: ['React'], skills: ['React', 'TypeScript'], missing: [], jobText: 'asdf qwer zxcv blorp wibble snazzle foobar xyzzy plugh' });
  assert.ok(score <= 20, `got ${score}`);
});

test('strong exact fit is not underscored at 70', () => {
  const score = calibrateFitScore({ aiScore: 70, requirements: ['React', 'TypeScript', 'Node.js'], skills: ['React', 'TypeScript', 'Next.js', 'Node.js'], missing: [], jobText: 'Build a React dashboard with TypeScript and Node.js APIs. Budget $2000. No unpaid test.' });
  assert.ok(score >= 85, `got ${score}`);
  const partial = calibrateFitScore({ aiScore: 70, requirements: ['React', 'Python'], skills: ['React'], missing: ['Python'], jobText: 'React and Python dashboard work for our team, budget stated.' });
  assert.ok(partial <= 75, `got ${partial}`);
});

test('duplicate WHY reasons dedupe exact and near copies', () => {
  assert.deepEqual(dedupeReasons([
    'Client asks for a gift card fee.',
    'client asks for a gift card fee',
    'Gift card fee requested by client.',
    'Telegram contact only.',
  ]), ['Client asks for a gift card fee.', 'Telegram contact only.']);
});

test('signed-in pricing CTA, header account/theme, analyzer loading, empty new profile', () => {
  const pricing = read('src/components/landing/PricingSection.tsx');
  assert.match(pricing, /useAuth/);
  assert.match(pricing, /Check a job/);
  const nav = read('src/components/landing/LandingNav.tsx');
  assert.match(nav, /ThemeToggle/);
  assert.match(nav, /UserButton/);
  const analyzer = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(analyzer, /!isLoaded/);
  assert.match(analyzer, /Loading your checker/);
  assert.match(analyzer, /Budget stated/);
  assert.match(analyzer, /dedupeWhyAgainstRisks/);
  const profile = read('src/app/(dashboard)/profile/ProfileClient.tsx');
  assert.match(profile, /isFallback \? ''/);
  assert.match(profile, /fields are empty/);
});
