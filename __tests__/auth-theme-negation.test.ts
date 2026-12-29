import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { ScamDetector } from '../src/lib/scamDetector';
import { quickVerdict } from '../src/lib/quickVerdict';
import { getClerkAppearance } from '../src/lib/clerkAppearance';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('auth theme', () => {
  it('dark appearance: dark card, light text, new Clerk variable names', () => {
    const a: any = getClerkAppearance('dark');
    assert.notStrictEqual(a.variables.colorBackground, '#ffffff');
    assert.strictEqual(a.variables.colorForeground, '#f1f5f9');
    assert.strictEqual(a.variables.colorInputForeground, '#f1f5f9');
    assert.ok(a.elements.formFieldLabel.includes('text-slate-100'));
    assert.ok(a.elements.socialButtonsBlockButtonText.includes('text-slate-100'));
    assert.ok(a.elements.card.includes('bg-slate-900'));
  });
  it('light appearance: white card, dark text', () => {
    const a: any = getClerkAppearance('light');
    assert.strictEqual(a.variables.colorBackground, '#ffffff');
    assert.strictEqual(a.variables.colorForeground, '#0f172a');
    assert.ok(a.elements.formFieldLabel.includes('text-slate-900'));
  });
  it('provider follows site theme, auth pages do not force light appearance', () => {
    assert.ok(read('src/components/ClerkThemeProvider.tsx').includes('resolvedTheme'));
    assert.ok(!read('src/app/sign-in/[[...sign-in]]/page.tsx').includes('appearance='));
    assert.ok(!read('src/app/sign-up/[[...sign-up]]/page.tsx').includes('appearance='));
  });
  it('forgot password help is visible on sign-in page', () => {
    const page = read('src/app/sign-in/[[...sign-in]]/page.tsx');
    assert.ok(/Forgot password/i.test(page));
  });
});

describe('negation false positives', () => {
  it('no unpaid test does not flag', () => {
    const r = ScamDetector.analyze('Build a React dashboard, $3,500 fixed. Paid milestones, no unpaid test, no crypto, no Telegram.');
    assert.strictEqual(r.isScam, false, JSON.stringify(r.riskSignals));
  });
  it('positive unpaid test still flags', () => {
    const r = ScamDetector.analyze('Complete this unpaid test task before we hire you.');
    assert.strictEqual(r.isScam, true);
  });
  it('negated telegram/whatsapp/fee do not flag, positive do', () => {
    assert.strictEqual(ScamDetector.analyze('We never use Telegram or WhatsApp. No verification fee ever.').isScam, false);
    assert.strictEqual(ScamDetector.analyze('Message me on Telegram to start.').isScam, true);
  });
  it('quick verdict: negated never-want items do not hard skip', () => {
    const v = quickVerdict('React dashboard', 'Budget $3,500. No unpaid tests, not crypto, without Telegram.', {
      skills: ['React'], minProjectBudget: 1000, excludedTechnologies: ['unpaid tests', 'crypto', 'telegram'],
    });
    assert.strictEqual(v.hardSkip, false, JSON.stringify(v.reasons));
    const bad = quickVerdict('React dashboard', 'Budget $3,500. This is a crypto project.', {
      skills: ['React'], minProjectBudget: 1000, excludedTechnologies: ['crypto'],
    });
    assert.strictEqual(bad.hardSkip, true);
  });
});

describe('stale history after sign out', () => {
  it('history clears and redirects when signed out', () => {
    const src = read('src/app/(dashboard)/history/HistoryClient.tsx');
    assert.ok(src.includes('useAuth'));
    assert.ok(/isSignedIn/.test(src) && /setOpportunities\(\[\]\)/.test(src));
    assert.ok(/router\.replace/.test(src));
  });
});
