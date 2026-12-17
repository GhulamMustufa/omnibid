import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ModelRouter, TaskType } from '../src/ai/router';
import { isProviderConfigured } from '../src/ai/provider';
import { classifyAIError, AIErrorKind } from '../src/ai/agent';

// Regression 17 Dec 2026 23:33 KL: live check failed. Vercel logs:
// "AI_RetryError: Failed after 3 attempts. Last error: You have no credits
// remaining." (OpenAI). Prod env has OPENAI_API_KEY + GOOGLE_GENERATIVE_AI_API_KEY,
// no DEEPSEEK_API_KEY. Routing only knew openai/deepseek, so after DeepSeek was
// skipped (PR #7) only ONE provider config was tried and the check died even
// though a configured Google provider existed.

const PROD_ENV = {
  OPENAI_API_KEY: 'test-key',
  GOOGLE_GENERATIVE_AI_API_KEY: 'test-key',
};

describe('provider credit fallback', () => {
  it('prod env: every task route includes google as a fallback provider', () => {
    for (const type of [TaskType.EXTRACTION, TaskType.REASONING, TaskType.GENERATION]) {
      for (const costPreference of ['CHEAP', 'BALANCED', 'BEST'] as const) {
        const decision = ModelRouter.route({ type, costPreference }, PROD_ENV);
        const providers = [decision.primary, ...decision.fallbacks].map((c) => c?.provider);
        assert.ok(
          providers.includes('google'),
          `${type}/${costPreference} must fall back to google, got ${providers.join(',')}`
        );
        assert.ok(!providers.includes('deepseek'), 'deepseek has no key in prod');
        // At least two DIFFERENT providers, so one provider dying (no credits)
        // cannot kill the whole check.
        assert.ok(new Set(providers).size >= 2, `${type}/${costPreference} needs 2+ providers`);
      }
    }
  });

  it('google is configured only when its key is present and non-blank', () => {
    assert.strictEqual(isProviderConfigured('google', PROD_ENV), true);
    assert.strictEqual(isProviderConfigured('google', { OPENAI_API_KEY: 'x' }), false);
    assert.strictEqual(
      isProviderConfigured('google', { GOOGLE_GENERATIVE_AI_API_KEY: '  ' }),
      false
    );
  });

  it('no-credits error is not retried on the same provider', () => {
    const classified = classifyAIError(
      new Error(
        'AI_RetryError: Failed after 3 attempts. Last error: You have no credits remaining. ' +
          'Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/.'
      )
    );
    assert.strictEqual(classified.retryable, false);
    assert.strictEqual(classified.kind, AIErrorKind.FATAL_CLIENT);
  });

  it('insufficient_quota / billing errors are not retried on same provider', () => {
    for (const msg of [
      'insufficient_quota: You exceeded your current quota',
      'Your credit balance is too low to access the API',
      'billing_hard_limit_reached',
    ]) {
      assert.strictEqual(classifyAIError(new Error(msg)).retryable, false, msg);
    }
  });

  it('plain rate limit stays retryable (edge: not a credit failure)', () => {
    const classified = classifyAIError(new Error('429 rate limit exceeded, retry later'));
    assert.strictEqual(classified.kind, AIErrorKind.RATE_LIMIT);
    assert.strictEqual(classified.retryable, true);
  });
});
