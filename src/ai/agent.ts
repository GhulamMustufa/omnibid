import { AIProviderConfig, AIProvider, filterConfiguredConfigs } from './provider';

/** The only check-failure message users ever see. Detail stays in server logs. */
export const USER_FACING_CHECK_ERROR = 'Check failed. Please try again in a minute.';

/** Map any internal failure to the plain user-facing message. */
export function toUserFacingCheckError(error?: unknown): string {
  void error; // detail is for server logs only, never shown
  return USER_FACING_CHECK_ERROR;
}
import { prisma } from '../lib/prisma';
import { z } from 'zod';
import { calculateCost, normalizeUsage } from './pricing';
import { ModelRouter, TaskType } from './router';

export enum AIErrorKind {
  RATE_LIMIT = 'RATE_LIMIT',
  TRANSIENT_SERVER = 'TRANSIENT_SERVER',
  MALFORMED_OUTPUT = 'MALFORMED_OUTPUT',
  FATAL_CLIENT = 'FATAL_CLIENT',
}

export interface ClassifiedAIError {
  kind: AIErrorKind;
  retryable: boolean;
  message: string;
  statusCode?: number;
}

export function classifyAIError(error: unknown): ClassifiedAIError {
  const errStr = String(error);
  const status = (error as any)?.status || (error as any)?.statusCode;
  const isTimeout = (error as any)?.name === 'AbortError' ||
    errStr.toLowerCase().includes('timeout') ||
    errStr.toLowerCase().includes('aborted');

  // Out of credits / billing limit: retrying the same provider cannot help.
  // Treat as fatal for this provider so the executor falls back immediately
  // (live failure 17 Dec 2026: OpenAI "You have no credits remaining").
  if (
    errStr.toLowerCase().includes('no credits remaining') ||
    errStr.toLowerCase().includes('insufficient_quota') ||
    errStr.toLowerCase().includes('credit balance is too low') ||
    errStr.toLowerCase().includes('billing_hard_limit') ||
    errStr.toLowerCase().includes('exceeded your current quota') ||
    // Google empty balance (17 Dec 2026 log): "Your prepayment credits are depleted"
    errStr.toLowerCase().includes('credits are depleted') ||
    errStr.toLowerCase().includes('prepayment credits') ||
    // Retired model (18 Dec 2026 log): "models/gemini-2.5-flash is no longer
    // available to new users" — retrying same model can never succeed.
    errStr.toLowerCase().includes('no longer available') ||
    errStr.toLowerCase().includes('model not found') ||
    errStr.toLowerCase().includes('is not found for api version')
  ) {
    return { kind: AIErrorKind.FATAL_CLIENT, retryable: false, message: errStr, statusCode: status };
  }

  if (
    status === 429 ||
    errStr.includes('429') ||
    errStr.toLowerCase().includes('rate limit') ||
    errStr.toLowerCase().includes('rate_limit') ||
    errStr.toLowerCase().includes('quota') ||
    errStr.toLowerCase().includes('resource_exhausted')
  ) {
    return { kind: AIErrorKind.RATE_LIMIT, retryable: true, message: errStr, statusCode: 429 };
  }

  if (
    isTimeout ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    errStr.includes('ECONNRESET') ||
    errStr.includes('ETIMEDOUT') ||
    errStr.toLowerCase().includes('server error') ||
    errStr.toLowerCase().includes('overloaded')
  ) {
    return {
      kind: AIErrorKind.TRANSIENT_SERVER,
      retryable: true,
      message: isTimeout ? 'AI Provider request timed out' : errStr,
      statusCode: status || (isTimeout ? 504 : 500)
    };
  }

  if (
    errStr.toLowerCase().includes('validation') ||
    errStr.toLowerCase().includes('parse') ||
    errStr.toLowerCase().includes('zod') ||
    errStr.toLowerCase().includes('schema') ||
    errStr.toLowerCase().includes('type_validation_error')
  ) {
    return { kind: AIErrorKind.MALFORMED_OUTPUT, retryable: true, message: errStr };
  }

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    errStr.toLowerCase().includes('unauthorized') ||
    errStr.toLowerCase().includes('api key is missing') ||
    errStr.toLowerCase().includes('loadapikeyerror') ||
    errStr.toLowerCase().includes('invalid api key') ||
    errStr.toLowerCase().includes('forbidden')
  ) {
    return { kind: AIErrorKind.FATAL_CLIENT, retryable: false, message: errStr, statusCode: status };
  }

  return { kind: AIErrorKind.TRANSIENT_SERVER, retryable: true, message: errStr };
}

export function calculateBackoffDelay(attempt: number, kind: AIErrorKind, baseMs = 500, maxMs = 5000): number {
  const multiplier = kind === AIErrorKind.RATE_LIMIT ? 2.0 : 1.5;
  const exponential = Math.min(maxMs, baseMs * Math.pow(multiplier, attempt));
  const jitter = Math.floor(Math.random() * 300); // 0-300ms random jitter
  return Math.round(exponential + jitter);
}

export interface ExecuteOptions<T> {
  agentName: string;
  opportunityId?: string | null;
  prompt: string;
  schema: z.ZodSchema<T>;
  systemPrompt?: string;
  schemaName?: string;
  schemaDescription?: string;
  promptVersion?: string;
  timeoutMs?: number;
  maxOutputTokens?: number;

  // Routing hints
  // Canonical post-processed output for the telemetry trace, so the trace
  // matches what the UI shows instead of the raw AI payload.
  telemetryOutput?: (result: any) => unknown;
  taskType?: TaskType;
  complexity?: 'LOW' | 'HIGH';
  costPreference?: 'CHEAP' | 'BALANCED' | 'BEST';
}

export class AgentExecutor {
  private contextOpportunityId: string | null = null;
  private readonly defaultTimeoutMs: number;

  constructor(
    private defaultConfig: AIProviderConfig = { provider: 'google', model: 'gemini-3.5-flash-lite' },
    timeoutMs?: number
  ) {
    // Gemini structured calls need >10s (live 30 Dec 2026: 10s aborted every check).
    this.defaultTimeoutMs = timeoutMs || parseInt(process.env.AI_TIMEOUT_MS || '20000', 10);
  }

  setOpportunityContext(id: string) {
    this.contextOpportunityId = id;
  }

  async executeStructured<T>(options: ExecuteOptions<T>): Promise<T> {
    const {
      agentName,
      prompt,
      schema,
      systemPrompt,
      schemaName,
      promptVersion = '1.0',
      timeoutMs = this.defaultTimeoutMs
    } = options;

    const opportunityId = options.opportunityId || this.contextOpportunityId;
    const startTime = Date.now();
    let result: T | null = null;
    let errorStr: string | null = null;
    let usage: any = null;
    let retries = 0;

    // Resolve routing
    const routeDecision = options.taskType
      ? ModelRouter.route({
          type: options.taskType,
          complexity: options.complexity,
          costPreference: options.costPreference
        })
      : {
          primary: this.defaultConfig,
          fallbacks: [{ provider: 'google', model: 'gemini-3.5-flash-lite' } as AIProviderConfig],
        };

    // Never attempt a provider whose API key is not configured.
    // Dedupe: default route listed google twice, wasting a full timeout.
    const seen = new Set<string>();
    const configsToTry = filterConfiguredConfigs(
      [routeDecision.primary, ...routeDecision.fallbacks].filter(
        (c): c is AIProviderConfig => {
          if (c === null) return false;
          const key = `${c.provider}:${c.model}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }
      )
    );
    if (configsToTry.length === 0) {
      console.error(
        `[AgentExecutor] ${agentName}: no AI provider has an API key configured; check cannot run.`
      );
      throw new Error(USER_FACING_CHECK_ERROR);
    }
    let activeConfig = configsToTry[0];

    for (let configIndex = 0; configIndex < configsToTry.length; configIndex++) {
      activeConfig = configsToTry[configIndex];
      const maxAttemptsPerConfig = 1; // One try, then next provider — retrying same provider is slow

      for (let attempt = 0; attempt < maxAttemptsPerConfig; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const response = await AIProvider.generateStructuredData<T>(
            activeConfig,
            prompt,
            schema,
            systemPrompt,
            controller.signal,
            options.maxOutputTokens
          );
          result = response.result;
          usage = response.usage;
          clearTimeout(timer);
          break; // Success with current config
        } catch (error) {
          clearTimeout(timer);
          retries++;
          const classified = classifyAIError(error);
          errorStr = `[${classified.kind}] ${classified.message}`;

          console.warn(
            `[AgentExecutor] ${agentName} attempt ${attempt + 1} failed on ${activeConfig.provider}:${activeConfig.model}. Error kind: ${classified.kind}. Message: ${classified.message.slice(0, 150)}`
          );

          // Fatal client error (e.g. invalid credentials): do not retry same config
          if (!classified.retryable || classified.kind === AIErrorKind.FATAL_CLIENT) {
            break; // Skip directly to next fallback config
          }

          // If retryable and have attempts left on this config, back off with jitter
          if (attempt < maxAttemptsPerConfig - 1) {
            const delay = calculateBackoffDelay(attempt, classified.kind);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }

      if (result) {
        break; // Successfully obtained result from activeConfig
      }

      if (configIndex < configsToTry.length - 1) {
        console.log(`[AgentExecutor] Falling back to next provider config for ${agentName}...`);
      }
    }

    const durationMs = Date.now() - startTime;
    const normalizedUsage = normalizeUsage(usage);
    const estimatedCost = calculateCost(activeConfig.model, normalizedUsage.promptTokens, normalizedUsage.completionTokens);

    // Fire-and-forget telemetry: never make the user wait for a log row.
    prisma.agentRun.create({
        data: {
          opportunityId,
          agentName,
          provider: activeConfig.provider,
          model: activeConfig.model,
          schemaVersion: schemaName ?? '1.0',
          promptVersion,
          retries,
          promptTokens: normalizedUsage.promptTokens,
          completionTokens: normalizedUsage.completionTokens,
          durationMs,
          estimatedCost,
          inputPayload: JSON.stringify({ prompt: prompt.slice(0, 20000), systemPrompt }),
          outputPayload: result ? JSON.stringify(options.telemetryOutput ? options.telemetryOutput(result) : result) : null,
          error: !result ? errorStr : null
        }
      }).catch((telemetryErr: unknown) =>
        console.error(`[AgentExecutor] Failed to record telemetry run for ${agentName}:`, telemetryErr)
      );

    if (!result) {
      // Detail for server logs/telemetry only — users get the plain message.
      console.error(
        `[AgentExecutor] ${agentName} failed after ${retries} attempts across ${configsToTry.length} provider configurations. Final error: ${errorStr}`
      );
      throw new Error(USER_FACING_CHECK_ERROR);
    }

    return result;
  }
}
