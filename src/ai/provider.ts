import { deepseek } from '@ai-sdk/deepseek';
import { openai } from '@ai-sdk/openai';
import { generateObject, generateText, LanguageModel } from 'ai';
import { z } from 'zod';

export type AIProviderName = 'deepseek' | 'openai';

export interface AIProviderConfig {
  provider: AIProviderName;
  model: string;
}

export class AIProvider {
  private static getModel(config: AIProviderConfig): LanguageModel {
    switch (config.provider) {
      case 'deepseek':
        return deepseek(config.model);
      case 'openai':
        return openai(config.model);
      default:
        throw new Error(`Unsupported AI Provider: ${config.provider}`);
    }
  }

  static async generateStructuredData<T>(
    config: AIProviderConfig,
    prompt: string,
    schema: z.ZodSchema<T>,
    system?: string,
    abortSignal?: AbortSignal
  ): Promise<{ result: T; usage: any }> {
    const model = this.getModel(config);
    
    const { object, usage } = await generateObject({
      model,
      schema,
      prompt,
      system,
      abortSignal,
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
