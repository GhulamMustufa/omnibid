import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseJobBudget } from '../src/lib/jobBudget';
import { ScamDetector } from '../src/lib/scamDetector';
import { checkExcludedTechnologyViolation } from '../src/lib/technologyMatcher';
import { EDGE_CASES } from '../src/evals/edge-cases';

describe('edge cases: pay parsing from any source', () => {
  for (const c of EDGE_CASES) {
    it(`${c.id} (${c.source})`, () => {
      const parsed = parseJobBudget(`${c.title}\n${c.description}`);
      if (c.expectedBudget !== undefined) {
        assert.strictEqual(parsed.budget, c.expectedBudget, `budget for ${c.id}`);
      }
      if (c.expectedCurrency !== undefined) {
        assert.strictEqual(parsed.currency, c.expectedCurrency, `currency for ${c.id}`);
      }
      if (c.expectedHourly) {
        assert.strictEqual(parsed.hourlyMin, c.expectedHourly[0]);
        assert.strictEqual(parsed.hourlyMax, c.expectedHourly[1]);
      }
      if (c.expectedMonthly !== undefined) {
        assert.strictEqual(parsed.monthlySalary, c.expectedMonthly);
      }
      // Never invent money: cases with no expected pay must parse to no budget.
      if (
        c.expectedBudget === undefined &&
        !c.expectedHourly &&
        c.expectedMonthly === undefined
      ) {
        assert.strictEqual(parsed.budget, undefined, `no invented budget for ${c.id}`);
        assert.strictEqual(parsed.hourlyMin, undefined, `no invented rate for ${c.id}`);
      }
    });
  }

  it('labels equity and unpaid instead of inventing a budget', () => {
    assert.strictEqual(parseJobBudget('Equity only, no salary.').payType, 'equity');
    assert.strictEqual(parseJobBudget('Volunteer role, unpaid.').payType, 'unpaid');
  });

  it('fixed range keeps both ends, judged on low end', () => {
    const parsed = parseJobBudget('Budget $1,000-$2,000 depending on features');
    assert.strictEqual(parsed.budget, 1000);
    assert.strictEqual(parsed.budgetMin, 1000);
    assert.strictEqual(parsed.budgetMax, 2000);
  });
});

describe('edge cases: scam boundaries', () => {
  it('telegram contact is a critical signal', () => {
    const r = ScamDetector.analyze('Easy job. Contact me on Telegram to start.', 'Typing', 5000);
    assert.strictEqual(r.hasCriticalViolation, true);
  });

  it('equipment check fraud is critical', () => {
    const r = ScamDetector.analyze(
      'We will send a cashier check to buy equipment from our approved vendor. Deposit the check.',
      'Data entry'
    );
    assert.strictEqual(r.hasCriticalViolation, true);
  });

  it('off-platform crypto payment is critical', () => {
    const r = ScamDetector.analyze('We pay via crypto wallet outside the platform.', 'Landing page', 4000);
    assert.strictEqual(r.hasCriticalViolation, true);
  });

  it('normal job with no client history is not a scam', () => {
    const r = ScamDetector.analyze(
      'Build payment screens in React Native. Budget: $2,500 fixed.',
      'React Native Developer',
      2500
    );
    assert.strictEqual(r.isScam, false);
  });

  it('unpaid trial is flagged', () => {
    const r = ScamDetector.analyze('Complete this unpaid trial task first, then we hire.', 'Developer');
    assert.strictEqual(r.isScam, true);
  });
});

describe('edge cases: dealbreaker and eval file sanity', () => {
  it('excluded technology is a deterministic violation', () => {
    const v = checkExcludedTechnologyViolation(
      ['WordPress', 'PHP'],
      'Build a WordPress store',
      [],
      ['WordPress', 'PHP']
    );
    assert.ok(v, 'expected a violation');
  });

  it('core stack match is not a violation', () => {
    const v = checkExcludedTechnologyViolation(
      ['React Native', 'TypeScript'],
      'Build payment screens',
      [],
      ['WordPress', 'PHP']
    );
    assert.strictEqual(v, null);
  });

  it('eval cases are unique and complete', () => {
    const ids = EDGE_CASES.map((c) => c.id);
    assert.strictEqual(new Set(ids).size, ids.length);
    assert.ok(EDGE_CASES.length >= 24);
    for (const c of EDGE_CASES) {
      assert.ok(['APPLY', 'MAYBE', 'SKIP'].includes(c.expectedVerdict), c.id);
      assert.ok(c.notes.length > 10, c.id);
    }
  });
});
