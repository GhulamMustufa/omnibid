import { AIProviderConfig, filterConfiguredConfigs } from './provider';

export enum TaskType {
  EXTRACTION = 'EXTRACTION',
  REASONING = 'REASONING',
  GENERATION = 'GENERATION',
}

export interface RouteRequest {
  type: TaskType;
  complexity?: 'LOW' | 'HIGH';
  costPreference?: 'CHEAP' | 'BALANCED' | 'BEST';
}

export interface RouteDecision {
  primary: AIProviderConfig | null;
  fallbacks: AIProviderConfig[];
}

/** Speed order (20 Dec 2026): Gemini lite first (cheap, key live), then free
 * Groq, free Cloudflare, DeepSeek, OpenAI last (credits finished — trying it
 * first wasted a round trip on every one of 9 calls). Providers without keys
 * are skipped, so this works before Ghulam adds Groq/Cloudflare keys. */
export const PROVIDER_CHAIN: AIProviderConfig[] = [
  { provider: 'google', model: 'gemini-3.5-flash-lite' },
  { provider: 'groq', model: 'openai/gpt-oss-20b' },
  { provider: 'cloudflare', model: '@cf/meta/llama-3.1-8b-instruct-fast' },
  { provider: 'deepseek', model: 'deepseek-chat' },
  { provider: 'openai', model: 'gpt-4o-mini' },
];

export class ModelRouter {
  static route(
    request: RouteRequest,
    env: Record<string, string | undefined> = process.env
  ): RouteDecision {
    void request; // one fast chain for every task type
    const configured = filterConfiguredConfigs(PROVIDER_CHAIN, env);
    return { primary: configured[0] ?? null, fallbacks: configured.slice(1) };
  }
}
