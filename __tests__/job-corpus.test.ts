import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJobBudget } from '../src/lib/jobBudget';
import { JOB_CORPUS } from '../src/evals/job-corpus';

test('corpus has 60+ unique jobs across categories', () => {
  assert.ok(JOB_CORPUS.length >= 60, `only ${JOB_CORPUS.length}`);
  assert.equal(new Set(JOB_CORPUS.map((c) => c.id)).size, JOB_CORPUS.length);
  assert.ok(new Set(JOB_CORPUS.map((c) => c.category)).size >= 10);
});

import { ScamDetector } from '../src/lib/scamDetector';

for (const job of JOB_CORPUS.filter((c) => c.category === 'scam')) {
  test(`scam detected: ${job.id}`, () => {
    const b = parseJobBudget(`${job.title}\n${job.text}`);
    assert.equal(ScamDetector.analyze(job.text, job.title, b.budget).isScam, true);
  });
}

test('no APPLY job is flagged scam', () => {
  for (const job of JOB_CORPUS.filter((c) => c.expectedVerdict === 'APPLY')) {
    assert.equal(ScamDetector.analyze(job.text, job.title).isScam, false, job.id);
  }
});

for (const job of JOB_CORPUS) {
  test(`parse: ${job.id} (${job.category})`, () => {
    assert.deepEqual(parseJobBudget(`${job.title}\n${job.text}`), job.expectedParse);
  });
}
