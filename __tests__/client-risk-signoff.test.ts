import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'fs';
import { sanitizeProposal } from '../src/lib/proposalGuard';

const count = (s: string, re: RegExp) => (s.match(re) || []).length;

describe('client risk label', () => {
  it('HIGH trust quality maps to LOW client risk, not HIGH', () => {
    const src = readFileSync('src/application/engine/DecisionEngine.ts', 'utf8');
    assert.ok(!/clientRisk:\s*clientAnalysis\.quality,/.test(src), 'quality must not be copied into risk');
    assert.match(src, /clientRisk:\s*clientRiskFromQuality\(clientAnalysis\.quality\)/);
  });
  it('analyzer explains low risk as high trust', () => {
    const page = readFileSync('src/app/(dashboard)/analyzer/page.tsx', 'utf8');
    assert.ok(page.includes('Low risk — high trust'));
    assert.ok(page.includes('High risk — check carefully'));
  });
});

describe('proposal sign-off placeholders', () => {
  const ctx = { jobText: 'React dashboard. Please share 2 similar apps you built.', profileSkills: ['React'], missingSkills: [] };
  it('duplicate sign-offs and name placeholders collapse to one', () => {
    const out = sanitizeProposal(
      'Hi there, I build React dashboards. Best regards, [Your name] Best regards,\n[Your name]\n[Your name]',
      ctx,
    );
    assert.equal(count(out, /Best regards/gi), 1, out);
    assert.equal(count(out, /\[Your name\]/gi), 1, out);
    assert.match(out, /Best regards,\n\[Your name\]$/);
  });
  it('thanks/sincerely variants and duplicate add placeholders collapse', () => {
    const out = sanitizeProposal(
      'I build React dashboards. [add 2 similar apps you built] [add 2 similar apps you built] Thanks, [Name] Sincerely, [Your name]',
      ctx,
    );
    assert.equal(count(out, /\[add /gi), 1, out);
    assert.equal(count(out, /\[Your name\]|\[Name\]/gi), 1, out);
    assert.ok(!/Thanks,|Sincerely,/i.test(out), out);
  });
});
