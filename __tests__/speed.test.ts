import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ModelRouter, TaskType } from '../src/ai/router';
import { isProviderConfigured } from '../src/ai/provider';
import { quickVerdict } from '../src/lib/quickVerdict';
import { JOB_CORPUS } from '../src/evals/job-corpus';

const ALL_KEYS = {
  GOOGLE_GENERATIVE_AI_API_KEY: 'x', GROQ_API_KEY: 'x',
  CLOUDFLARE_API_TOKEN: 'x', CLOUDFLARE_ACCOUNT_ID: 'x',
  DEEPSEEK_API_KEY: 'x', OPENAI_API_KEY: 'x',
};
const PROFILE = { skills: ['React','React Native','TypeScript','Node.js','Next.js'], minProjectBudget: 1000, excludedTechnologies: ['WordPress','PHP'], dealbreakers: ['crypto scams','unpaid tests'] };

test('Gemini primary, Groq then Cloudflare free fallback, OpenAI last', () => {
  for (const type of [TaskType.EXTRACTION, TaskType.REASONING, TaskType.GENERATION]) {
    const r = ModelRouter.route({ type }, ALL_KEYS);
    assert.equal(r.primary?.provider, 'google');
    assert.deepEqual(r.fallbacks.map(f => f.provider), ['groq','cloudflare','deepseek','openai']);
  }
});
test('works without Groq/Cloudflare keys (skipped, never attempted)', () => {
  const r = ModelRouter.route({ type: TaskType.REASONING }, { GOOGLE_GENERATIVE_AI_API_KEY: 'x' });
  assert.equal(r.primary?.provider, 'google'); assert.equal(r.fallbacks.length, 0);
  assert.equal(isProviderConfigured('cloudflare', { CLOUDFLARE_API_TOKEN: 'x' }), false);
  assert.equal(isProviderConfigured('cloudflare', ALL_KEYS), true);
  assert.equal(isProviderConfigured('groq', {}), false);
});
test('screenshot job: instant hard SKIP', () => {
  const q = quickVerdict('WordPress plugin in 24 hours', 'Need a WordPress plugin that takes payments. Total budget is $30. Finished by tomorrow.', PROFILE);
  assert.equal(q.hardSkip, true); assert.equal(q.verdict, 'SKIP');
  assert.ok(q.reasons.some(r => r.includes('$30')));
});
test('strong match is not hard-skipped', () => {
  const q = quickVerdict('Senior React Native Developer', 'React Native, TypeScript, REST APIs. Budget: $2,500 fixed, 3 weeks.', PROFILE);
  assert.equal(q.hardSkip, false);
});
test('corpus parity: quick look never hard-skips an APPLY job', () => {
  for (const j of JOB_CORPUS.filter(c => c.expectedVerdict === 'APPLY')) {
    assert.equal(quickVerdict(j.title, j.text, PROFILE).hardSkip, false, j.id);
  }
});
test('corpus: all scam jobs hard-skip instantly', () => {
  for (const j of JOB_CORPUS.filter(c => c.category === 'scam')) {
    assert.equal(quickVerdict(j.title, j.text, PROFILE).hardSkip, true, j.id);
  }
});
test('timing harness: 10 corpus jobs rules verdict <2s total', () => {
  const t0 = Date.now();
  for (const j of JOB_CORPUS.slice(0, 10)) quickVerdict(j.title, j.text, PROFILE);
  assert.ok(Date.now() - t0 < 2000, `${Date.now() - t0}ms`);
});
test('edge: empty, very long, non-USD budget not hard-skipped on pay', () => {
  assert.equal(quickVerdict('', '', PROFILE).hardSkip, false);
  assert.equal(quickVerdict('React app', 'React '.repeat(10000) + ' Budget ₹80,000', PROFILE).hardSkip, false);
});
