import { AIProviderConfig, filterConfiguredConfigs } from './provider';

export enum TaskType {
  EXTRACTION = 'EXTRACTION',     // Fast, simple parsing
  REASONING = 'REASONING',       // Complex analysis, multi-variable decisions
  GENERATION = 'GENERATION',     // Creative, long-form output
}

export interface RouteRequest {
  type: TaskType;
  complexity?: 'LOW' | 'HIGH';
  costPreference?: 'CHEAP' | 'BALANCED' | 'BEST';
}

export interface RouteDecision {
  /** Null when no provider has an API key configured. */
  primary: AIProviderConfig | null;
  fallbacks: AIProviderConfig[];
}

export class ModelRouter {
  
  static route(
    request: RouteRequest,
    env: Record<string, string | undefined> = process.env
  ): RouteDecision {
    const desired = ModelRouter.desiredRoute(request);
    // Google is always the last fallback: prod has its key configured, and
    // one provider dying (e.g. OpenAI out of credits, 17 Dec 2026) must not
    // kill the whole check when another configured provider can answer.
    const withGoogleFallback: AIProviderConfig[] = [
      desired.primary,
      ...desired.fallbacks,
      { provider: 'google', model: 'gemini-3.5-flash-lite' },
    ];
    // Only providers with an API key present may be attempted. A missing-key
    // provider is skipped entirely; the next configured fallback is promoted.
    const configured = filterConfiguredConfigs(withGoogleFallback, env);
    return {
      primary: configured[0] ?? null,
      fallbacks: configured.slice(1),
    };
  }

  private static desiredRoute(request: RouteRequest): {
    primary: AIProviderConfig;
    fallbacks: AIProviderConfig[];
  } {
    const costPref = request.costPreference || 'BALANCED';
    const complexity = request.complexity || 'LOW';
    
    // Always fallback to opposite provider to avoid systemic outages
    
    if (request.type === TaskType.EXTRACTION) {
      if (costPref === 'BEST' || complexity === 'HIGH') {
        return {
          primary: { provider: 'openai', model: 'gpt-4o-mini' },
          fallbacks: [{ provider: 'deepseek', model: 'deepseek-chat' }]
        };
      }
      return {
        primary: { provider: 'openai', model: 'gpt-4o-mini' },
        fallbacks: [{ provider: 'deepseek', model: 'deepseek-chat' }]
      };
    }
    
    if (request.type === TaskType.REASONING) {
      if (costPref === 'CHEAP') {
        return {
          primary: { provider: 'deepseek', model: 'deepseek-chat' },
          fallbacks: [{ provider: 'openai', model: 'gpt-4o-mini' }]
        };
      }
      return {
        primary: { provider: 'openai', model: 'gpt-4o-mini' },
        fallbacks: [
          { provider: 'deepseek', model: 'deepseek-chat' },
          { provider: 'openai', model: 'gpt-4o-mini' } // Degradation fallback
        ]
      };
    }
    
    if (request.type === TaskType.GENERATION) {
      if (costPref === 'CHEAP') {
        return {
          primary: { provider: 'openai', model: 'gpt-4o-mini' },
          fallbacks: [{ provider: 'deepseek', model: 'deepseek-chat' }]
        };
      }
      return {
        primary: { provider: 'deepseek', model: 'deepseek-chat' },
        fallbacks: [{ provider: 'openai', model: 'gpt-4o-mini' }]
      };
    }

    // Default catch-all
    return {
      primary: { provider: 'openai', model: 'gpt-4o-mini' },
      fallbacks: [{ provider: 'deepseek', model: 'deepseek-chat' }]
    };
  }
}
