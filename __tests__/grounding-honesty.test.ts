import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { sanitizeProposalDetailed } from '../src/lib/proposalGuard';
import { applyGuardRemovals } from '../src/ai/agents/ClaimVerificationAgent';
import { normalizeUsage, summarizeUsage, calculateCost } from '../src/ai/pricing';

const REMOVED = [
  'I focus on structuring clean REST API integrations for mobile apps.',
  'My approach includes handling secure push notifications end to end.',
];

describe('1. guard removals reach persisted verification', () => {
  it('score drops, isGrounded false, removed claims listed unsupported', () => {
    const out = applyGuardRemovals(
      { isGrounded: true, groundingScore: 100, unsupportedClaims: [], verifiedClaims: [], reasoning: 'ok' },
      REMOVED,
    );
    assert.ok(out.groundingScore < 100, `score ${out.groundingScore}`);
    assert.equal(out.isGrounded, false);
    assert.deepEqual(out.unsupportedClaims, REMOVED);
  });
  it('no removals keeps honest 100', () => {
    const out = applyGuardRemovals(
      { isGrounded: true, groundingScore: 100, unsupportedClaims: [], verifiedClaims: [], reasoning: 'ok' },
      [],
    );
    assert.equal(out.groundingScore, 100);
    assert.equal(out.isGrounded, true);
  });
  it('warning text says removed + review draft, not highlighted', () => {
    const src = readFileSync('src/components/proposal/ProposalReviewEditor.tsx', 'utf8');
    assert.ok(!/highlighted claims/i.test(src));
    assert.match(src, /removed/i);
    assert.match(src, /review the draft/i);
  });
});

describe('2. generic state/offline competence claim', () => {
  it('removed when state skill unknown', () => {
    const bad = 'This work requires careful handling of asynchronous state, offline resilience and sync conflicts. I work with React Native and TypeScript.';
    const { text, removedClaims } = sanitizeProposalDetailed(bad, {
      jobText: 'React Native fintech app, payment screens.',
      profileSkills: ['React', 'React Native', 'TypeScript'],
      missingSkills: ['state management', 'REST APIs', 'push notifications'],
    });
    assert.ok(!/asynchronous state|offline resilience/i.test(text), text);
    assert.ok(removedClaims.length >= 1);
    assert.ok(text.includes('React Native and TypeScript'));
  });
});

describe('3. tokens/cost honesty', () => {
  it('normalizes AI SDK v6 usage fields', () => {
    assert.deepEqual(normalizeUsage({ inputTokens: 1200, outputTokens: 300, totalTokens: 1500 }),
      { promptTokens: 1200, completionTokens: 300 });
    assert.deepEqual(normalizeUsage({ promptTokens: 10, completionTokens: 5 }),
      { promptTokens: 10, completionTokens: 5 });
    assert.deepEqual(normalizeUsage(undefined), { promptTokens: undefined, completionTokens: undefined });
  });
  it('unknown usage is null, never $0', () => {
    const s = summarizeUsage([
      { promptTokens: null, completionTokens: null, estimatedCost: null },
      { promptTokens: null, completionTokens: null, estimatedCost: null },
    ]);
    assert.equal(s.totalTokens, null);
    assert.equal(s.totalCost, null);
  });
  it('known usage sums; missing pricing stays unknown cost', () => {
    const s = summarizeUsage([
      { promptTokens: 1000, completionTokens: 500, estimatedCost: null },
      { promptTokens: 2000, completionTokens: 500, estimatedCost: 0.01 },
    ]);
    assert.equal(s.totalTokens, 4000);
    assert.equal(s.totalCost, null); // one run unpriced -> total unknown, not partial-as-total
    assert.equal(calculateCost('gemini-3.5-flash-lite', 1000, 500), undefined);
    assert.equal(calculateCost('gpt-4o-mini', undefined, undefined), undefined);
  });
});
