import { describe, it } from 'node:test';
import assert from 'node:assert';
const expect=(v:any)=>({toBe:(x:any)=>assert.equal(v,x),toBeGreaterThanOrEqual:(x:any)=>assert.ok(v>=x,`${v}>=${x}`),toBeLessThan:(x:any)=>assert.ok(v<x),toBeUndefined:()=>assert.equal(v,undefined),toContain:(x:any)=>assert.ok(String(v).includes(x),`${v} contains ${x}`),not:{toContain:(x:any)=>assert.ok(!String(v).includes(x))}});
import { parseClientSignals, mergeClientSignals } from '../src/lib/clientSignals';
import { calibrateFitScore } from '../src/lib/fitScore';
import { budgetFitScore } from '../src/lib/economics';
import { sanitizeProposal } from '../src/lib/proposalGuard';
import fs from 'fs';

const JOB = `Senior React / TypeScript / Next.js / Node.js Developer — SaaS Analytics Dashboard.
Fixed price $2,400, 3 weeks. Build responsive dashboard with charts, KPI cards, filters, date-range, tables, accessibility (WCAG), automated tests. Node.js REST API integration, auth-protected routes.
Client: Payment method verified. 18 hires. $25K total spent. 4.9 rating. Figma ready, staging ready. No unpaid test.`;

describe('verdict quality exact good job', () => {
  it('parses client signals from job text', () => {
    const s = parseClientSignals(JOB);
    expect(s.paymentVerified).toBe(true);
    expect(s.hires).toBe(18);
    expect(s.totalSpend).toBe(25000);
    expect(s.feedbackScore).toBe(4.9);
  });
  it('structured fields win over text, text fills gaps', () => {
    const m = mergeClientSignals({ totalSpend: 30000 }, parseClientSignals(JOB));
    expect(m.totalSpend).toBe(30000);
    expect(m.hires).toBe(18);
    expect(m.paymentVerified).toBe(true);
  });
  it('exact stack floors skills 85+ even if AI lists soft missing items', () => {
    const score = calibrateFitScore({ aiScore: 60, requirements: ['React','TypeScript','Next.js','Node.js','charts','accessibility'], skills: ['React','TypeScript','Next.js','Node.js'], missing: ['charts'], jobText: JOB });
    expect(score).toBeGreaterThanOrEqual(85);
  });
  it('budget $2400 vs $500 min scores high, below min scores low', () => {
    expect(budgetFitScore(2400, 500)).toBeGreaterThanOrEqual(85);
    expect(budgetFitScore(400, 500)).toBeLessThan(60);
    expect(budgetFitScore(undefined, 500)).toBeUndefined();
  });
  it('proposal drops meta sentence and covers charts/a11y/tests/timeline', () => {
    const out = sanitizeProposal('This proposal outlines my approach. I build dashboards with React and TypeScript.', { jobText: JOB, profileSkills: ['React','TypeScript','Next.js','Node.js'] });
    expect(out.toLowerCase()).not.toContain('this proposal');
    expect(out.toLowerCase()).toContain('chart');
    expect(out.toLowerCase()).toContain('accessib');
    expect(out.toLowerCase()).toContain('test');
    expect(out.toLowerCase()).toContain('timeline');
  });
  it('analyzer placeholders do not look like filled values and hires field sent', () => {
    const page = fs.readFileSync('src/app/(dashboard)/analyzer/page.tsx', 'utf8');
    expect(page).not.toContain('placeholder="25000"');
    expect(page).not.toContain('placeholder="4.9"');
    expect(page).toContain('clientHires');
  });
  it('eval dataset has exact good job case expecting APPLY', () => {
    const data = JSON.parse(fs.readFileSync('evals/datasets/v2.json', 'utf8'));
    const c = data.find((x: any) => x.id === 'EVAL-VERDICT-2400');
    expect(c?.expected.recommendation).toBe('APPLY');
    expect(c?.payload.budget).toBe(2400);
  });
});
