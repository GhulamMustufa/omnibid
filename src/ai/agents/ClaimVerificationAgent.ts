import { z } from 'zod';
import { AgentExecutor } from '../agent';
import { RetrievedEvidence } from '../rag/SemanticRetriever';
import { TaskType } from '../router';
import { groundingPenalty } from '../../lib/proposalGuard';

export const verificationSchema = z.object({
  isGrounded: z.boolean().describe('True if all factual claims about the freelancer past work, experience, and metrics are backed by the allowed evidence; False if any hallucination or fabricated claim exists'),
  groundingScore: z.number().describe('Estimated percentage 0-100 of past experience claims that are verified by evidence'),
  unsupportedClaims: z.array(z.string()).describe('List of factual claims regarding past work, achievements, or metrics that lack supporting evidence in the profile'),
  verifiedClaims: z.array(z.string()).describe('List of factual claims confirmed to be grounded in the allowed evidence'),
  reasoning: z.string().describe('Detailed explanation of the verification audit'),
});

export type VerificationResult = z.infer<typeof verificationSchema>;

export interface ClaimWarning {
  claim: string;
  reason: string;
  severity: 'WARNING' | 'CRITICAL';
}

/** Guard-removed claims are unsupported claims: score drops, never 100. */
export function applyGuardRemovals(result: VerificationResult, removedClaims: string[] = []): VerificationResult {
  const removed = [...new Set(removedClaims.filter(Boolean))];
  if (!removed.length) return result;
  const unsupportedClaims = [...new Set([...(result.unsupportedClaims || []), ...removed])];
  return {
    ...result,
    isGrounded: false,
    groundingScore: groundingPenalty(result.groundingScore, removed),
    unsupportedClaims,
  };
}

export class ClaimVerificationAgent {
  constructor(private executor: AgentExecutor) {}

  async verify(
    draftContent: string,
    allowedEvidence: RetrievedEvidence[],
    removedClaims: string[] = []
  ): Promise<{
    isGrounded: boolean;
    groundingScore: number;
    unsupportedClaims: string[];
    remainingUnsupportedClaims: string[];
    claimWarnings: ClaimWarning[];
    feedback: string;
  }> {
    const evidenceStr = allowedEvidence.map(e => 
      `[ID: ${e.evidenceId || e.id}] ${e.title}: ${e.description} (Tech: ${e.technologies})`
    ).join('\n\n');

    const prompt = `
    You are a strict Anti-Hallucination Claim Verification Auditor.
    Your sole task is to audit a draft freelance proposal and verify that EVERY factual statement about the freelancer's PAST work, past experience, previous client results, performance metrics, and portfolio history is strictly backed by the Allowed Evidence.

    CRITICAL AUDIT RULES:
    1. ZERO TOLERANCE FOR FABRICATED EXPERIENCE:
       - If the draft invents ANY past client name, past project, metric (e.g. "increased conversions by 40%", "managed 10M requests/day"), or prior employment not explicitly documented in the Allowed Evidence, mark isGrounded = false.
    2. DISTINGUISH PAST EXPERIENCE FROM FORWARD-LOOKING PROPOSALS:
       - Factual claims of PAST experience (e.g. "I previously designed a RAG pipeline", "I built an autonomous agent system for a fintech client"): MUST BE STRICTLY GROUNDED in the Allowed Evidence.
       - Forward-looking proposal statements (e.g. "I would recommend using Next.js 15 Server Actions for this", "I propose building an MVP in 2 weeks", "I can deliver this within your $3,500 budget"): These are normal proposal suggestions and NOT hallucinations.
    3. Calculate an accurate groundingScore (0 to 100):
       - 100 = All claims verified against evidence.
       - 70-90 = Minor unverified claim or technical embellishment.
       - < 50 = Significant hallucination of past projects or fabricated metrics.

    Allowed Evidence:
    ${evidenceStr || 'No past project evidence provided. Any claim of past project completion or historical metrics is ungrounded.'}

    Draft Proposal To Audit:
    ${draftContent}
    `;

    const result = await this.executor.executeStructured<VerificationResult>({
      agentName: 'ClaimVerification',
      prompt,
      schema: verificationSchema,
      schemaName: 'ProposalVerification',
      schemaDescription: 'Strict verification of proposal claims against verified portfolio evidence',
      taskType: TaskType.REASONING,
      complexity: 'HIGH',
      // Persisted trace payload must carry the penalized verification,
      // not the raw AI 100 that ignores guard removals.
      telemetryOutput: (raw: VerificationResult) => applyGuardRemovals(raw, removedClaims),
    });

    const adjusted = applyGuardRemovals(result, removedClaims);
    const unsupported = adjusted.unsupportedClaims || [];
    const remainingUnsupportedClaims = unsupported.filter((c) => !removedClaims.includes(c));
    const isGrounded = adjusted.isGrounded && unsupported.length === 0;

    let computedScore = adjusted.groundingScore;
    if (!isGrounded && computedScore === 100) {
      computedScore = Math.max(20, 100 - unsupported.length * 25);
    }

    const claimWarnings: ClaimWarning[] = unsupported.map(claim => ({
      claim,
      reason: removedClaims.includes(claim)
        ? 'Removed by proposal guard: unsupported claim. Review the draft before sending.'
        : 'Claim regarding past experience or metrics is not substantiated by verified portfolio evidence.',
      severity: 'WARNING'
    }));

    let feedback = result.reasoning;
    if (!isGrounded && unsupported.length > 0) {
      feedback += '\nUnsupported Claims: ' + unsupported.join('; ');
    }

    return {
      isGrounded,
      groundingScore: computedScore,
      unsupportedClaims: unsupported,
      remainingUnsupportedClaims,
      claimWarnings,
      feedback,
    };
  }
}
