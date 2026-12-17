import { AIProviderName } from './provider';

export interface ModelPricing {
  provider: AIProviderName;
  model: string;
  costPer1kInputTokens: number;
  costPer1kOutputTokens: number;
}

export const MODEL_PRICING: Record<string, ModelPricing> = {
  'gpt-4o-mini': {
    provider: 'openai',
    model: 'gpt-4o-mini',
    costPer1kInputTokens: 0.00015,
    costPer1kOutputTokens: 0.0006,
  },
  'gpt-4o': {
    provider: 'openai',
    model: 'gpt-4o',
    costPer1kInputTokens: 0.0025,
    costPer1kOutputTokens: 0.010,
  },
  'deepseek-chat': {
    provider: 'deepseek',
    model: 'deepseek-chat',
    costPer1kInputTokens: 0.00014,
    costPer1kOutputTokens: 0.00028,
  },
  'deepseek-reasoner': {
    provider: 'deepseek',
    model: 'deepseek-reasoner',
    costPer1kInputTokens: 0.00055,
    costPer1kOutputTokens: 0.00219,
  }
};

export function calculateCost(model: string, inputTokens?: number, outputTokens?: number): number | undefined {
  const pricing = MODEL_PRICING[model];
  // Unknown pricing or unknown usage is unknown cost — never a false $0.
  if (!pricing || inputTokens == null || outputTokens == null) return undefined;

  const inputCost = (inputTokens || 0) * pricing.costPer1kInputTokens / 1000;
  const outputCost = (outputTokens || 0) * pricing.costPer1kOutputTokens / 1000;
  
  return inputCost + outputCost;
}

/** AI SDK v6 reports inputTokens/outputTokens; older code read promptTokens. */
export function normalizeUsage(usage: any): { promptTokens?: number; completionTokens?: number } {
  if (!usage) return { promptTokens: undefined, completionTokens: undefined };
  const promptTokens = usage.promptTokens ?? usage.inputTokens;
  const completionTokens = usage.completionTokens ?? usage.outputTokens;
  return {
    promptTokens: typeof promptTokens === 'number' ? promptTokens : undefined,
    completionTokens: typeof completionTokens === 'number' ? completionTokens : undefined,
  };
}

/** Totals are null (unknown) unless every run reported usage/pricing. */
export function summarizeUsage(runs: Array<{ promptTokens?: number | null; completionTokens?: number | null; estimatedCost?: number | null }>): { totalTokens: number | null; totalCost: number | null } {
  if (!runs.length) return { totalTokens: null, totalCost: null };
  const tokensKnown = runs.every((r) => r.promptTokens != null && r.completionTokens != null);
  const costKnown = runs.every((r) => r.estimatedCost != null);
  return {
    totalTokens: tokensKnown ? runs.reduce((a, r) => a + (r.promptTokens || 0) + (r.completionTokens || 0), 0) : null,
    totalCost: costKnown ? runs.reduce((a, r) => a + (r.estimatedCost || 0), 0) : null,
  };
}
