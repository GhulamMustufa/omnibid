import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('verdict returns before proposal: proposal deferred to background', () => {
  const pipeline = read('src/application/pipeline/OpportunityPipeline.ts');
  assert.match(pipeline, /deferProposal/);
  assert.match(pipeline, /pendingProposal/);
  const route = read('src/app/api/opportunities/analyze/route.ts');
  assert.match(route, /after\(/);
  assert.match(route, /proposalPending/);
});

test('proposal poll endpoint exists and is owner-scoped', () => {
  assert.ok(existsSync(new URL('../src/app/api/opportunities/proposal/route.ts', import.meta.url)));
  const route = read('src/app/api/opportunities/proposal/route.ts');
  assert.match(route, /getAuthUser/);
  assert.match(route, /userId/);
});

test('no redundant evidence-ranking AI call in proposal path', () => {
  const pipeline = read('src/application/pipeline/OpportunityPipeline.ts');
  assert.doesNotMatch(pipeline, /evidenceRanker\.rank/);
});

test('small agents cap output tokens, timeout is 20s (10s aborted live checks)', () => {
  const agent = read('src/ai/agent.ts');
  assert.match(agent, /maxOutputTokens/);
  assert.match(agent, /'20000'/);
  const provider = read('src/ai/provider.ts');
  assert.match(provider, /maxOutputTokens = 1024|maxOutputTokens\?: number/);
});

test('route parallelises limit checks and trims agentRuns payload', () => {
  const route = read('src/app/api/opportunities/analyze/route.ts');
  assert.match(route, /Promise\.all\(\[getUserLimitInfo/);
  const pipeline = read('src/application/pipeline/OpportunityPipeline.ts');
  assert.match(pipeline, /agentRuns: \{ select:/);
});

test('analyzer polls for proposal and says verdict is ready first', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(page, /proposalPending/);
  assert.match(page, /\/api\/opportunities\/proposal/);
  assert.match(page, /Writing your proposal/);
});
