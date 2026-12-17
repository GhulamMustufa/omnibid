import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseJobBudget, claimsBudgetUnstated } from '../src/lib/jobBudget';
import { dedupeUnknowns, unknownToQuestion, unknownsToQuestions } from '../src/lib/resultText';

describe('budget parsing from job text', () => {
  it('reads the live-test job budget', () => {
    const job =
      'Senior React Native Developer — Fintech App. Budget: $2,500 fixed. Timeline: 3 weeks.';
    assert.deepStrictEqual(parseJobBudget(job), { budget: 2500 });
  });

  it('reads plain and USD budgets', () => {
    assert.deepStrictEqual(parseJobBudget('Budget: $2500'), { budget: 2500 });
    assert.deepStrictEqual(parseJobBudget('Our budget is USD 2,500 for this work'), { budget: 2500 });
    assert.deepStrictEqual(parseJobBudget('Fixed price: $1,200'), { budget: 1200 });
    assert.deepStrictEqual(parseJobBudget('We pay $800 for the landing page'), { budget: 800 });
    assert.deepStrictEqual(parseJobBudget('Budget $2.5k'), { budget: 2500 });
  });

  it('reads hourly rates', () => {
    assert.deepStrictEqual(parseJobBudget('Rate is $50/hr'), { hourlyMin: 50, hourlyMax: 50 });
    assert.deepStrictEqual(parseJobBudget('USD 50 per hour'), { hourlyMin: 50, hourlyMax: 50 });
    assert.deepStrictEqual(parseJobBudget('$40-$60/hr depending on experience'), {
      hourlyMin: 40,
      hourlyMax: 60,
    });
  });

  it('ignores dollar figures that are not pay', () => {
    assert.deepStrictEqual(parseJobBudget('We raised $2,000,000 last year and need a developer.'), {});
    assert.deepStrictEqual(parseJobBudget('Build an app like the $100M company.'), {});
    assert.deepStrictEqual(parseJobBudget('No money mentioned here.'), {});
  });

  it('detects stale budget-unstated claims', () => {
    assert.strictEqual(claimsBudgetUnstated('Job budget unstated (estimated ~$3000).'), true);
    assert.strictEqual(claimsBudgetUnstated('Exact budget details are unspecified.'), true);
    assert.strictEqual(claimsBudgetUnstated('Budget $2,500 is fair.'), false);
  });
});

describe('unknowns dedupe and questions', () => {
  it('collapses duplicate client-history unknowns', () => {
    const out = dedupeUnknowns([
      'Client hiring history and reviews unavailable (evaluated from job text).',
      'Client hiring history and reputation.',
      'Job budget unstated (economic value estimated at ~$3000).',
      'Exact budget details are unspecified.',
    ]);
    assert.strictEqual(out.length, 2);
  });

  it('turns unknowns into real questions', () => {
    assert.match(unknownToQuestion('Client hiring history and reviews unavailable.'), /\?$/);
    assert.strictEqual(
      unknownToQuestion('Job budget unstated.'),
      'What is your exact budget for this work?'
    );
    const questions = unknownsToQuestions([
      'Client hiring history and reviews unavailable.',
      'Client hiring history and reputation.',
    ]);
    assert.strictEqual(questions.length, 1);
    assert.ok(questions[0].endsWith('?'));
  });
});
