import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ModelRouter, TaskType } from '../src/ai/router';
import { classifyAIError, AIErrorKind } from '../src/ai/agent';
import { checkStatusLabel } from '../src/lib/checkLabel';

// Regression 18 Dec 2026 00:02 KL: new Google key works, but log said
// "This model models/gemini-2.5-flash is no longer available to new users.
// Please update your code to use models/gemini-3.5-flash-lite".
// Ghulam constraint: low-token / cheap model only, never expensive.
const ALL_ENV = {
  OPENAI_API_KEY: 'test-openai',
  DEEPSEEK_API_KEY: 'test-deepseek',
  GOOGLE_GENERATIVE_AI_API_KEY: 'test-google',
};

describe('google lite model + cheap routing', () => {
  it('google fallback uses gemini-3.5-flash-lite (lite = cheapest tier)', () => {
    for (const type of Object.values(TaskType)) {
      const r = ModelRouter.route({ type }, ALL_ENV);
      const google = [r.primary, ...r.fallbacks].find((c) => c?.provider === 'google');
      assert.equal(google?.model, 'gemini-3.5-flash-lite');
    }
  });

  it('no expensive model in any route (no gpt-4o, only mini/lite/chat)', () => {
    for (const type of Object.values(TaskType)) {
      for (const costPreference of ['CHEAP', 'BALANCED', 'BEST'] as const) {
        for (const complexity of ['LOW', 'HIGH'] as const) {
          const r = ModelRouter.route({ type, costPreference, complexity }, ALL_ENV);
          for (const c of [r.primary, ...r.fallbacks]) {
            assert.ok(c);
            assert.notEqual(c.model, 'gpt-4o', `${type}/${costPreference}/${complexity}`);
            assert.ok(
              ['gpt-4o-mini', 'deepseek-chat', 'gemini-3.5-flash-lite'].includes(c.model),
              `unexpected model ${c.model}`
            );
          }
        }
      }
    }
  });
});

describe('fatal classification (no wasted retries)', () => {
  it('model no longer available = fatal, not retryable', () => {
    const c = classifyAIError(new Error(
      'AI_APICallError: This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite'
    ));
    assert.equal(c.kind, AIErrorKind.FATAL_CLIENT);
    assert.equal(c.retryable, false);
  });

  it('google prepayment credits depleted = fatal, not retryable', () => {
    const c = classifyAIError(new Error(
      'AI_APICallError: Your prepayment credits are depleted. Please go to AI Studio to manage your project and billing.'
    ));
    assert.equal(c.kind, AIErrorKind.FATAL_CLIENT);
    assert.equal(c.retryable, false);
  });

  it('plain 429 rate limit stays retryable', () => {
    const c = classifyAIError(Object.assign(new Error('429 rate limit exceeded'), { status: 429 }));
    assert.equal(c.kind, AIErrorKind.RATE_LIMIT);
    assert.equal(c.retryable, true);
  });
});

describe('history label', () => {
  it('FAILED shows Failed — try again, not PENDING', () => {
    assert.equal(checkStatusLabel({ status: 'FAILED' }), 'Failed — try again');
  });
  it('decision wins, else PENDING', () => {
    assert.equal(checkStatusLabel({ status: 'COMPLETED', decision: { recommendation: 'APPLY' } }), 'APPLY');
    assert.equal(checkStatusLabel({ status: 'PROCESSING' }), 'PENDING');
    assert.equal(checkStatusLabel({}), 'PENDING');
  });
});
