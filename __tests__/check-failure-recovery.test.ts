import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// Live failure 30 Dec 2026 (3 checks, all "Check failed" after >15s):
// 1. Gemini structured call needs >10s; PR #28 cut timeout 15s -> 10s, so
//    every primary call aborted.
// 2. Cloudflare/Groq fallback used createOpenAI()(model) = Responses API,
//    which those OpenAI-compatible endpoints reject ("oneOf prompt/messages").
//    They only speak Chat Completions: .chat(model).
// 3. AI SDK default maxRetries=2 tripled dead-provider time (OpenAI no
//    credits took ~8s per agent). Executor owns fallback: maxRetries 0.
// 4. 512 output cap can truncate structured JSON (thinking counts too).
test('groq and cloudflare use chat completions, not responses API', () => {
  const provider = read('src/ai/provider.ts');
  assert.match(provider, /\.chat\(config\.model\)/);
  assert.doesNotMatch(provider, /createOpenAI\(\{[^}]*\}\)\(config\.model\)/);
});

test('SDK does not retry dead providers; executor owns fallback', () => {
  const provider = read('src/ai/provider.ts');
  const retries = provider.match(/maxRetries: 0/g) ?? [];
  assert.ok(retries.length >= 2, 'generateObject and generateText both maxRetries 0');
});

test('primary timeout gives Gemini room to finish (20s, env override)', () => {
  const agent = read('src/ai/agent.ts');
  assert.match(agent, /AI_TIMEOUT_MS \|\| '20000'/);
});

test('structured output floor is 1024 tokens, never truncated at 512', () => {
  const provider = read('src/ai/provider.ts');
  assert.match(provider, /Math\.max\(maxOutputTokens, 1024\)/);
});

test('duplicate provider configs are tried once only', () => {
  const agent = read('src/ai/agent.ts');
  assert.match(agent, /dedupe|new Set/);
});
