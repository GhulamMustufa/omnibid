import { deepseek } from '@ai-sdk/deepseek';
import { google } from '@ai-sdk/google';
import { openai, createOpenAI } from '@ai-sdk/openai';
import { generateObject, generateText, LanguageModel } from 'ai';
import { z } from 'zod';

export type AIProviderName = 'deepseek' | 'openai' | 'google' | 'groq' | 'cloudflare';

export interface AIProviderConfig {
  provider: AIProviderName;
  model: string;
}

/** Env var that must be present before a provider may be attempted. */
export const PROVIDER_API_KEY_ENV: Record<AIProviderName, string> = {
  openai: 'OPENAI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  google: 'GOOGLE_GENERATIVE_AI_API_KEY',
  groq: 'GROQ_API_KEY',
  cloudflare: 'CLOUDFLARE_API_TOKEN',
};

export function isProviderConfigured(
  provider: AIProviderName,
  env: Record<string, string | undefined> = process.env
): boolean {
  const value = env[PROVIDER_API_KEY_ENV[provider]];
  if (!(typeof value === 'string' && value.trim().length > 0)) return false;
  // Cloudflare also needs the account id for its endpoint.
  if (provider === 'cloudflare') return Boolean(env.CLOUDFLARE_ACCOUNT_ID?.trim());
  return true;
}

/** Drop configs whose API key is missing — they must never be attempted. */
export function filterConfiguredConfigs(
  configs: AIProviderConfig[],
  env: Record<string, string | undefined> = process.env
): AIProviderConfig[] {
  return configs.filter((config) => isProviderConfigured(config.provider, env));
}

export class AIProvider {
  private static getModel(config: AIProviderConfig): LanguageModel {
    switch (config.provider) {
      case 'deepseek':
        return deepseek(config.model);
      case 'openai':
        return openai(config.model);
      case 'google':
        return google(config.model);
      case 'groq':
        // Free tier, OpenAI-compatible. Key added by Ghulam in Vercel.
        // .chat() required: createOpenAI()(model) uses the Responses API,
        // which Groq/Cloudflare reject (live failure 30 Dec 2026).
        return createOpenAI({ baseURL: 'https://api.groq.com/openai/v1', apiKey: process.env.GROQ_API_KEY }).chat(config.model);
      case 'cloudflare':
        // Workers AI free neurons, OpenAI-compatible endpoint.
        return createOpenAI({
          baseURL: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
          apiKey: process.env.CLOUDFLARE_API_TOKEN,
        }).chat(config.model);
      default:
        throw new Error(`Unsupported AI Provider: ${config.provider}`);
    }
  }

  static async generateStructuredData<T>(
    config: AIProviderConfig,
    prompt: string,
    schema: z.ZodSchema<T>,
    system?: string,
    abortSignal?: AbortSignal,
    maxOutputTokens = 1024
  ): Promise<{ result: T; usage: any }> {
    const model = this.getModel(config);
    
    const { object, usage } = await generateObject({
      model,
      schema,
      prompt,
      system,
      abortSignal,
      // Low-token cap (Ghulam: cheap models only). Structured results are
      // small; 2048 is ample headroom without paying for runaway output.
      // Floor 1024: 512 truncated structured JSON (thinking counts too).
      maxOutputTokens: Math.max(maxOutputTokens, 1024),
      // Executor owns fallback; SDK retry tripled dead-provider time.
      maxRetries: 0,
      // Thinking minimal on Gemini: structured extraction does not need it,
      // and thinking tokens are the slow part.
      ...(config.provider === 'google'
        ? { providerOptions: { google: { thinkingConfig: { thinkingLevel: 'minimal' } } } }
        : {}),
    });
    
    return { result: object, usage };
  }
  
  static async chat(
    config: AIProviderConfig,
    messages: any[],
    system?: string,
    abortSignal?: AbortSignal
  ) {
    const model = this.getModel(config);
    
    const { text, usage } = await generateText({
      model,
      messages,
      system,
      abortSignal,
      maxOutputTokens: 1024,
      maxRetries: 0,
    });
    
    return { text, usage };
  }

  static async generateEmbedding(text: string, abortSignal?: AbortSignal): Promise<number[]> {
    const { embed } = await import('ai');
    
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: text,
      abortSignal,
    });
    
    return embedding;
  }
}
