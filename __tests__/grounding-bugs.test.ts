import { describe, it } from 'node:test';
import assert from 'node:assert';
const expect = (v: any) => ({
  toContain: (x: any) => assert.ok(String(v).includes(x), `${v} should contain ${x}`),
  not: {
    toMatch: (r: any) => assert.ok(!r.test(String(v)), `${v} should not match ${r}`),
    toContain: (x: any) => assert.ok(!String(v).includes(x)),
  },
  toMatch: (r: any) => assert.match(String(v), r),
  toHaveLength: (n: number) => assert.equal(v.length, n),
  toEqual: (x: any) => assert.deepEqual(v, x),
  toBe: (x: any) => assert.equal(v, x),
  toBeLessThan: (n: number) => assert.ok(v < n, `${v} !< ${n}`),
});
import { sanitizeProposal, sanitizeProposalDetailed, groundingPenalty } from '../src/lib/proposalGuard';
import { buildEvidenceTaxonomy } from '../src/lib/evidenceTaxonomy';
import { canonicalEconomics } from '../src/lib/economics';

const JOB = `Senior React Native Developer — Fintech App. Work: React Native, TypeScript, REST APIs, push notifications. Budget: $2,500 fixed. Timeline: 3 weeks. Please share 2 similar apps you built and your availability this week.`;
const PROFILE = ['React', 'React Native', 'TypeScript', 'Node.js', 'Next.js'];
const MISSING = ['REST APIs', 'push notifications', 'state management', 'error handling', 'secure payment flows', 'deployment'];

describe('1. paraphrased missing-skill claims removed', () => {
  const bad = [
    'I focus on structuring clean REST API integrations for mobile apps.',
    'My approach includes handling secure push notifications end to end.',
    'I will manage network, state management and security edge cases carefully.',
    'Error handling and deployment are part of my standard process.',
    'I build secure payment flows that users trust.',
    'I work with React Native and TypeScript every day.',
  ].join(' ');
  const { text, removedClaims } = sanitizeProposalDetailed(bad, {
    jobText: JOB, profileSkills: PROFILE, missingSkills: MISSING,
  });
  it('removes paraphrased claims for unverified skills', () => {
    expect(text).not.toMatch(/REST API integrations|secure push notifications|state management|Error handling|deployment|secure payment/i);
  });
  it('keeps verified-skill sentence', () => {
    expect(text).toContain('React Native and TypeScript');
  });
  it('reports removed claims so grounding score can drop', () => {
    assert.ok(removedClaims.length >= 4, JSON.stringify(removedClaims));
    expect(groundingPenalty(100, removedClaims)).toBeLessThan(100);
    expect(groundingPenalty(100, [])).toBe(100);
  });
  it('keeps honest questions about missing skills', () => {
    const out = sanitizeProposal('Could you share how your REST APIs are documented? I work with React Native.', {
      jobText: JOB, profileSkills: PROFILE, missingSkills: MISSING,
    });
    expect(out).toContain('REST APIs are documented');
  });
});

describe('2. implicit availability / timeline promises removed', () => {
  it('removes within-timeline and chat-this-week claims', () => {
    const out = sanitizeProposal(
      'I can deliver this cleanly within your 3-week timeline. Happy to chat this week about the screens. I work with React Native.',
      { jobText: JOB, profileSkills: PROFILE, missingSkills: MISSING },
    );
    expect(out).not.toMatch(/within your 3-week timeline|chat this week/i);
    expect(out).toContain('React Native');
  });
});

describe('3. taxonomy: one status per skill, silence is UNKNOWN', () => {
  it('same skill never INFERRED and CONTRADICTED/UNKNOWN at once', () => {
    const tax = buildEvidenceTaxonomy({
      positiveMatches: ['React Native'],
      hiddenRequirements: ['REST APIs', 'push notifications'],
      unknowns: ['Client hiring history unknown'],
      missingRequirements: ['REST APIs', 'push notifications'],
      excludedTechnologies: [],
    });
    const rest = tax.filter((t) => /rest/i.test(t.claim));
    expect(rest).toHaveLength(1);
    // Profile silence is not a contradiction.
    expect(rest[0].state).toBe('UNKNOWN');
  });
  it('explicitly excluded tech is CONTRADICTED and wins', () => {
    const tax = buildEvidenceTaxonomy({
      positiveMatches: [],
      hiddenRequirements: ['PHP'],
      unknowns: [],
      missingRequirements: ['PHP'],
      excludedTechnologies: ['PHP'],
    });
    const php = tax.filter((t) => /php/i.test(t.claim));
    expect(php).toHaveLength(1);
    expect(php[0].state).toBe('CONTRADICTED');
  });
});

describe('4. canonical economics persisted for trace', () => {
  it('fills hours and rate the UI asserts', () => {
    const out = canonicalEconomics(
      { status: 'OBSERVED', expectedValue: 2500, effectiveHourlyRate: null, rationale: 'fair' },
      { budget: 2500, scopeComplexity: 'MEDIUM' },
    );
    expect(out.estimatedHours).toBe(40);
    expect(out.effectiveHourlyRate).toBe(63);
    expect(out.rateBasis).toContain('40');
  });
});

describe('5. proposal formatting', () => {
  it('line breaks after greeting and before sign-off', () => {
    const out = sanitizeProposal('I work with React Native and TypeScript.', {
      jobText: JOB, profileSkills: PROFILE, missingSkills: MISSING,
    });
    expect(out).toMatch(/^Hi there,\n\n/);
    expect(out).toMatch(/\n\nBest regards,\n\[Your name\]$/);
    expect(out).not.toMatch(/Hi there, I work/);
  });
});
