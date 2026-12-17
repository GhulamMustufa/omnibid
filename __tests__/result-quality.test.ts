import { describe, it } from 'node:test';
import assert from 'node:assert';
const expect=(v:any)=>({toContain:(x:any)=>assert.ok(String(v).includes(x),`${v} should contain ${x}`),not:{toMatch:(r:any)=>assert.ok(!r.test(String(v)),`${v} should not match ${r}`),toContain:(x:any)=>assert.ok(!String(v).includes(x))},toMatch:(r:any)=>assert.match(String(v),r),toHaveLength:(n:number)=>assert.equal(v.length,n),toEqual:(x:any)=>assert.deepEqual(v,x),toBe:(x:any)=>assert.equal(v,x)});
import { readFileSync } from 'fs';
import { dedupeUnknowns, unknownsToQuestions, unknownToQuestion, dedupeAcrossSections, scrubPayClaims } from '../src/lib/resultText';
import { sanitizeProposal } from '../src/lib/proposalGuard';
import { filterNonSkills } from '../src/lib/skillFilter';

const JOB = `Senior React Native Developer — Fintech App
We need a senior React Native developer to build new payment screens for our fintech app. Work: React Native, TypeScript, REST APIs, push notifications. Budget: $2,500 fixed. Timeline: 3 weeks. Please share 2 similar apps you built and your availability this week.`;

describe('1. pay single source of truth', () => {
  it('scrubs AI rationale claiming 80h/$31 when canonical is 40h/$63', () => {
    const econ = { estimatedHours: 40, effectiveHourlyRate: 63, rateBasis: '$2,500 stated budget ÷ ~40 estimated hours' };
    const out = scrubPayClaims(
      ['$2,500 for about 80 hours ≈ $31/h vs target $60-100.', 'Budget is fair for the scope.'],
      econ,
    );
    expect(out.join(' ')).not.toMatch(/80 hours|\$31/);
    expect(out.join(' ')).toContain('Budget is fair');
  });
  it('keeps claims matching canonical numbers', () => {
    const econ = { estimatedHours: 40, effectiveHourlyRate: 63 };
    expect(scrubPayClaims(['About $63/hr over ~40 hours.'], econ)).toHaveLength(1);
  });
});

describe('2. dedupe across sections', () => {
  it('client history and backend docs appear once across unknowns+risks', () => {
    const { unknowns, risks } = dedupeAcrossSections({
      unknowns: [
        'Client hiring history and reviews unavailable (evaluated from job text).',
        'Backend API documentation availability unknown.',
      ],
      risks: [
        'No client hiring history or reviews to verify payment reliability.',
        'Backend API documentation availability unknown.',
        'Scope may grow beyond payment screens.',
      ],
    });
    const all = [...unknowns, ...risks].join(' | ').toLowerCase();
    expect(all.match(/client hiring history/g)).toHaveLength(1);
    expect(all.match(/backend api documentation/g)).toHaveLength(1);
    expect(risks.join(' ')).toContain('Scope may grow');
  });
  it('dedupeUnknowns collapses backend-docs variants', () => {
    expect(dedupeUnknowns([
      'Backend API documentation availability unknown.',
      'Whether backend documentation exists is unknown.',
    ])).toHaveLength(1);
  });
});

describe('3. proposal guardrails', () => {
  const bad = `I have deep experience with REST APIs and push notifications. I integrated Stripe with multi-gateway support for an MVP checkout. I can start immediately. Week 1-2: build screens and ship. I built similar fintech apps before.`;
  const out = sanitizeProposal(bad, {
    jobText: JOB,
    profileSkills: ['React', 'React Native', 'TypeScript', 'Node.js', 'Next.js'],
    missingSkills: ['REST APIs', 'push notifications'],
  });
  it('removes invented tech, availability, wrong timeline plan', () => {
    expect(out).not.toMatch(/Stripe|multi-gateway|MVP checkout|start immediately|Week 1-2/i);
  });
  it('does not claim missing skills as experience', () => {
    expect(out).not.toMatch(/deep experience with REST/i);
  });
  it('adds greeting, sign-off, similar-apps placeholder', () => {
    expect(out).toMatch(/^Hi there,/);
    expect(out).toMatch(/\[add 2 similar apps[^\]]*\]/i);
    expect(out).toMatch(/Best regards/);
  });
  it('keeps honest profile-skill sentences', () => {
    const ok = sanitizeProposal('I build React Native apps with TypeScript.', {
      jobText: JOB, profileSkills: ['React Native', 'TypeScript'], missingSkills: [],
    });
    expect(ok).toContain('React Native');
  });
});

describe('4. honest timing label', () => {
  it('analyzer no longer promises about 10 seconds', () => {
    const page = readFileSync('src/app/(dashboard)/analyzer/page.tsx', 'utf8');
    expect(page).not.toContain('about 10 seconds');
    expect(page).toContain('1–2 minutes');
  });
});

describe('5. non-skill nouns filtered', () => {
  it('drops Fintech App / Payment Screens, keeps real skills', () => {
    expect(filterNonSkills(['React Native', 'TypeScript', 'REST APIs', 'Push Notifications', 'Fintech App', 'Payment Screens', 'Mobile App Development']))
      .toEqual(['React Native', 'TypeScript', 'REST APIs', 'Push Notifications']);
  });
});

describe('6. question templates', () => {
  it('no deadline question when job states 3 weeks', () => {
    const qs = unknownsToQuestions(['Timeline and deadline unknown.'], 3, JOB);
    expect(qs.join(' ')).not.toMatch(/deadline/i);
  });
  it('generic fallback is grammatical, no "Can you confirm:"', () => {
    const q = unknownToQuestion('Backend API documentation availability unknown.');
    expect(q).not.toContain('Can you confirm:');
    expect(q.endsWith('?')).toBe(true);
  });
  it('connects explained in analyzer next step', () => {
    const page = readFileSync('src/app/(dashboard)/analyzer/page.tsx', 'utf8');
    expect(page).toContain('connects (Upwork application credits)');
  });
});
