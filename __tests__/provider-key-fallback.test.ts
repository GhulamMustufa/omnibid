import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ModelRouter, TaskType } from '../src/ai/router';
import {
  isProviderConfigured,
  filterConfiguredConfigs,
} from '../src/ai/provider';
import {
  classifyAIError,
  AIErrorKind,
  toUserFacingCheckError,
  USER_FACING_CHECK_ERROR,
} from '../src/ai/agent';

// Regression: live check failed with "DeepSeek API key is missing" because
// routing named DeepSeek as primary/fallback with no key check, and the raw
// internal error was shown to the user.

const OPENAI_ONLY = { OPENAI_API_KEY: 'test-key' };
const NO_KEYS = {};
const BOTH_KEYS = { OPENAI_API_KEY: 'test-key', DEEPSEEK_API_KEY: 'test-key' };

describe('provider key fallback', () => {
  it('missing DeepSeek key: DeepSeek is never selected, any task type', () => {
    for (const type of [TaskType.EXTRACTION, TaskType.REASONING, TaskType.GENERATION]) {
      for (const costPreference of ['CHEAP', 'BALANCED', 'BEST'] as const) {
        const decision = ModelRouter.route({ type, costPreference }, OPENAI_ONLY);
        const all = [decision.primary, ...decision.fallbacks];
        assert.ok(decision.primary, 'a configured provider is promoted');
        assert.ok(
          all.every((c) => c?.provider === 'openai'),
          `${type}/${costPreference} must not include deepseek without its key`
        );
      }
    }
  });

  it('GENERATION (proposal) falls back to OpenAI when DeepSeek key missing', () => {
    const decision = ModelRouter.route({ type: TaskType.GENERATION }, OPENAI_ONLY);
    assert.strictEqual(decision.primary?.provider, 'openai');
  });

  it('both keys present: original routing is preserved', () => {
    const decision = ModelRouter.route({ type: TaskType.GENERATION }, BOTH_KEYS);
    assert.strictEqual(decision.primary?.provider, 'deepseek');
    assert.strictEqual(decision.fallbacks[0]?.provider, 'openai');
  });

  it('all keys missing: no provider selected, friendly error shape', () => {
    const decision = ModelRouter.route({ type: TaskType.EXTRACTION }, NO_KEYS);
    assert.strictEqual(decision.primary, null);
    assert.deepStrictEqual(decision.fallbacks, []);
    assert.strictEqual(
      toUserFacingCheckError(new Error('DEEPSEEK_API_KEY missing')),
      'Check failed. Please try again in a minute.'
    );
  });

  it('empty/blank key counts as missing', () => {
    assert.strictEqual(isProviderConfigured('deepseek', { DEEPSEEK_API_KEY: '  ' }), false);
    assert.strictEqual(isProviderConfigured('openai', OPENAI_ONLY), true);
    assert.deepStrictEqual(
      filterConfiguredConfigs(
        [
          { provider: 'deepseek', model: 'deepseek-chat' },
          { provider: 'openai', model: 'gpt-4o-mini' },
        ],
        OPENAI_ONLY
      ),
      [{ provider: 'openai', model: 'gpt-4o-mini' }]
    );
  });

  it('missing-key error is fatal, not retried', () => {
    const classified = classifyAIError(
      new Error('AI_LoadAPIKeyError: DeepSeek API key is missing. DEEPSEEK_API_KEY')
    );
    assert.strictEqual(classified.kind, AIErrorKind.FATAL_CLIENT);
    assert.strictEqual(classified.retryable, false);
  });

  it('error mapper strips internals', () => {
    const internal =
      'Agent JobIntelligence failed after 4 attempts across 2 provider configurations. ' +
      'Final error: [TRANSIENT_SERVER] AI_LoadAPIKeyError: DeepSeek API key is missing... DEEPSEEK_API_KEY';
    const shown = toUserFacingCheckError(new Error(internal));
    assert.strictEqual(shown, USER_FACING_CHECK_ERROR);
    for (const leak of ['JobIntelligence', 'DeepSeek', 'DEEPSEEK_API_KEY', 'TRANSIENT_SERVER', 'provider configurations']) {
      assert.ok(!shown.includes(leak), `must not leak ${leak}`);
    }
  });
});
