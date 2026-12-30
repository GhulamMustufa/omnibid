import { z } from 'zod';
import { AgentExecutor } from '../../ai/agent';
import { 
  JobAnalysis, 
  ClientAnalysis, 
  CompetitionAnalysis, 
  FitAnalysis, 
  EconomicAnalysis, 
  OpportunityDecision,
  FreelancerProfile,
  EvidenceSufficiency,
  StructuredEvidenceItem
} from '../../domain/models';
import { TaskType } from '../../ai/router';
import { dedupeUnknowns, dedupeAcrossSections, scrubPayClaims, dedupeReasons } from '../../lib/resultText';
import { claimsBudgetUnstated } from '../../lib/jobBudget';
import { budgetFitScore } from '../../lib/economics';
import { buildEvidenceTaxonomy } from '../../lib/evidenceTaxonomy';

/** Client quality is trust: HIGH trust means LOW risk. Never copy it across. */
export function clientRiskFromQuality(quality: ClientAnalysis['quality']): 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN' {
  return quality === 'HIGH' ? 'LOW' : quality === 'LOW' ? 'HIGH' : quality;
}

export const DECISION_POLICY_VERSION = 'decision-policy@v1.1';
export const PROMPT_SET_VERSION = 'omni-prompts@v1.1';
export const RETRIEVER_VERSION = 'evidence-retriever@v1.1';
export const EVAL_DATASET_VERSION = 'freelance-eval@v1.1';

export const decisionSchema = z.object({
  score: z.number().min(0).max(100).describe('Final overall score for the opportunity (0-100)'),
  recommendation: z.enum(['APPLY', 'MAYBE', 'SKIP']).describe('Final recommendation'),
  confidence: z.number().min(0).max(1).describe('Confidence in the recommendation (0.0 to 1.0)'),
  summary: z.string().describe('Executive 1-sentence summary of the decision'),
  reason: z.string().describe('Primary headline rationale for the recommendation'),
  reasons: z.array(z.string()).describe('Bullet-point list of key reasons driving this decision'),
  risks: z.array(z.string()).describe('Specific operational, technical, or client risks identified'),
  unknowns: z.array(z.string()).describe('Missing variables that could alter confidence or require discovery questions'),
  positiveEvidence: z.array(z.string()).describe('Strong reasons to apply backed by verified capabilities or scope'),
  negativeEvidence: z.array(z.string()).describe('Concrete reasons for hesitation, mismatch, or disqualification'),
});

export class DecisionEngine {
  constructor(private executor: AgentExecutor) {}

  async decide(
    jobAnalysis: JobAnalysis,
    clientAnalysis: ClientAnalysis,
    competitionAnalysis: CompetitionAnalysis,
    fitAnalysis: FitAnalysis,
    economicAnalysis: EconomicAnalysis,
    profile?: FreelancerProfile,
    budget?: number
  ): Promise<OpportunityDecision> {
    
    // -------------------------------------------------------------------------
    // 1. DETERMINISTIC CONSTRAINTS (Deterministic code enforces hard constraints)
    // -------------------------------------------------------------------------
    const deterministicUnknowns: string[] = [];

    // Track explicit unknowns deterministically
    if (clientAnalysis.quality === 'UNKNOWN') {
      deterministicUnknowns.push('Client hiring history and reviews unavailable (evaluated from job text).');
    }
    const budgetKnown = (budget !== undefined && budget > 0) || economicAnalysis.status === 'OBSERVED';
    if (!budgetKnown) {
      deterministicUnknowns.push(`Job budget unstated (economic value estimated at ~$${economicAnalysis.expectedValue}).`);
    }
    if (fitAnalysis.unknowns?.length) {
      deterministicUnknowns.push(...fitAnalysis.unknowns);
    }
    if (competitionAnalysis.biddingDifficulty === 'UNKNOWN' || competitionAnalysis.interviewIntensity === 'UNKNOWN') {
      deterministicUnknowns.push('Real-time competing proposal count and interview intensity unavailable.');
    }

    // A. Excluded Technology Gate
    if (fitAnalysis.deterministicConstraintViolated) {
      return {
        recommendation: 'SKIP',
        confidence: 1.0,
        summary: `Auto-Reject: ${fitAnalysis.violationReason || 'Job requires an excluded technology.'}`,
        reason: `Deterministic Constraint: Job requires a technology on your excluded list.`,
        reasons: [
          `Job you never want: ${fitAnalysis.redFlags.join(', ')}`,
          'Freelancer profile explicitly filters out this technical stack.',
          'Pursuing this opportunity would conflict with your targeted engineering focus.'
        ],
        positiveEvidence: [],
        negativeEvidence: fitAnalysis.redFlags,
        risks: ['Severe technology mismatch against profile standards.'],
        unknowns: deterministicUnknowns,
        scores: {
          technicalFit: 0,
          economicQuality: economicAnalysis.status === 'OBSERVED' ? 50 : 20,
          clientRisk: clientRiskFromQuality(clientAnalysis.quality),
          scopeClarity: jobAnalysis.ambiguity === 'HIGH' ? 'LOW' : (jobAnalysis.ambiguity === 'LOW' ? 'HIGH' : 'MEDIUM'),
        },
        economics: {
          status: economicAnalysis.status,
          budget: economicAnalysis.budget ?? budget,
          currency: economicAnalysis.currency,
          expectedValue: economicAnalysis.expectedValue,
          estimatedHours: economicAnalysis.estimatedHours,
          rateBasis: economicAnalysis.rateBasis,
          effectiveHourlyRate: economicAnalysis.effectiveHourlyRate,
          rationale: economicAnalysis.rationale,
        },
        evidenceSufficiency: 'SUFFICIENT' as const,
        policyVersion: DECISION_POLICY_VERSION,
        profileVersion: profile?.version || 1,
      };
    }

    // B. Confirmed Scam / Policy Violation Gate
    const isScamSignal = (r: string) => {
      const lower = r.toLowerCase();
      return lower.includes('scam') || 
             lower.includes('off-platform') || 
             lower.includes('telegram') ||
             lower.includes('whatsapp') ||
             lower.includes('unpaid') ||
             lower.includes('check fraud') ||
             lower.includes('check deposit') ||
             lower.includes('cashier check') ||
             lower.includes('verification fee') ||
             lower.includes('registration fee') ||
             lower.includes('credential') ||
             lower.includes('security threat') ||
             lower.includes('platform violation') ||
             lower.includes('suspicious compensation anomaly');
    };

    const clientSignals = clientAnalysis.riskSignals || (clientAnalysis as any).riskFactors || [];
    const hasScamWarning = clientSignals.length > 0 && clientSignals.some(isScamSignal);

    if (hasScamWarning) {
      return {
        recommendation: 'SKIP',
        confidence: 0.98,
        summary: 'Auto-Reject: Job description contains verified risk or platform violation signals.',
        reason: clientSignals.find(isScamSignal) || clientSignals[0] || 'High risk of payment default or scam.',
        reasons: clientSignals,
        positiveEvidence: [],
        negativeEvidence: clientSignals,
        risks: clientSignals,
        unknowns: deterministicUnknowns,
        scores: {
          technicalFit: fitAnalysis.matchScore,
          economicQuality: 0,
          clientRisk: 'HIGH',
          scopeClarity: 'LOW',
        },
        economics: {
          status: economicAnalysis.status,
          effectiveHourlyRate: 0,
          rationale: 'Rejected due to scam / policy violation flags.',
        },
        evidenceSufficiency: 'SUFFICIENT' as const,
        policyVersion: DECISION_POLICY_VERSION,
        profileVersion: profile?.version || 1,
      };
    }

    // C. Severe Budget Mismatch Gate (Fixed budget < 30% of minimum threshold)
    if (budget !== undefined && budget > 0 && profile?.minProjectBudget && budget < (profile.minProjectBudget * 0.3)) {
      return {
        recommendation: 'SKIP',
        confidence: 0.95,
        summary: `Auto-Reject: Stated budget of $${budget} is far below your minimum project floor ($${profile.minProjectBudget}).`,
        reason: `Budget Mismatch: Client offers $${budget}, which is >70% below your $${profile.minProjectBudget} minimum.`,
        reasons: [
          `Stated budget ($${budget}) fails to meet minimum compensation thresholds.`,
          `Estimated scope exceeds compensation by an order of magnitude.`,
          'High risk: work keeps growing, pay does not.'
        ],
        positiveEvidence: fitAnalysis.positiveMatches,
        negativeEvidence: [`Budget $${budget} is below $${profile.minProjectBudget} minimum.`],
        risks: ['Severe compensation deficit.'],
        unknowns: deterministicUnknowns,
        scores: {
          technicalFit: fitAnalysis.matchScore,
          economicQuality: 10,
          clientRisk: clientAnalysis.quality === 'UNKNOWN' ? 'UNKNOWN' : 'MEDIUM',
          scopeClarity: 'MEDIUM',
        },
        economics: {
          status: 'OBSERVED',
          effectiveHourlyRate: budget / 20,
          rationale: `Budget $${budget} significantly below minimum threshold of $${profile.minProjectBudget}.`,
        },
        evidenceSufficiency: 'SUFFICIENT' as const,
        policyVersion: DECISION_POLICY_VERSION,
        profileVersion: profile?.version || 1,
      };
    }

    // -------------------------------------------------------------------------
    // 2. LLM SYNTHESIS (Synthesizes multiple reasoning signals)
    // -------------------------------------------------------------------------
    const prompt = `
    You are OmniBid's Senior Decision Engine.
    Synthesize the following 5 agent reports into a conclusive, evidence-grounded recommendation for a freelancer.

    Options:
    - APPLY: High fit, fair economics, clear problem, actionable opportunity.
    - MAYBE: Moderate fit, unstated budget requiring clarification, or minor scope ambiguities.
    - SKIP: Low fit, unrealistic demands, poor economics, or excessive risk.
    
    IMPORTANT RULES:
    1. Do NOT penalize or reject simply because client information is UNKNOWN. Label missing information in 'unknowns'.
    2. Be comfortable recommending SKIP if the job is poor value or high risk.
    3. Calculate score (0-100) and confidence (0.0 to 1.0).

    Job Analysis:
    - Problem: ${jobAnalysis.actualProblem}
    - Requirements: ${jobAnalysis.technicalRequirements.join(', ')}
    - Hidden Requirements: ${jobAnalysis.hiddenRequirements.join(', ') || 'None'}
    - Ambiguity: ${jobAnalysis.ambiguity}
    - Scope Complexity: ${jobAnalysis.scopeComplexity}
    
    Freelancer Fit Analysis:
    - Match Score: ${fitAnalysis.matchScore} / 100
    - Positive Matches: ${fitAnalysis.positiveMatches.join('; ')}
    - Missing Requirements: ${fitAnalysis.missingRequirements.join('; ') || 'None'}
    
    Economic Analysis:
    - Status: ${economicAnalysis.status}
    - Budget Quality: ${economicAnalysis.budgetQuality}
    - Expected Value: $${economicAnalysis.expectedValue}
    - Effort Risk: ${economicAnalysis.effortRisk}
    - Rationale: ${economicAnalysis.rationale}
    - Pay basis (single source of truth — use ONLY these numbers, never invent other hours/rates): ${economicAnalysis.rateBasis || 'not stated'}${economicAnalysis.effectiveHourlyRate ? `, ~$${economicAnalysis.effectiveHourlyRate}/hr` : ''}
    
    Client & Risk Analysis:
    - Quality: ${clientAnalysis.quality}
    - Risk Signals: ${clientSignals.length > 0 ? clientSignals.join('; ') : 'None'}
    
    Deterministic Unknowns to incorporate:
    ${deterministicUnknowns.map(u => `• ${u}`).join('\n')}

    Synthesize into structured decision.
    `;

    const result = await this.executor.executeStructured<z.infer<typeof decisionSchema>>({
      agentName: 'DecisionEngine',
      prompt,
      schema: decisionSchema,
      schemaName: 'OpportunityDecision',
      schemaDescription: 'Final decision on whether to apply to an opportunity',
      taskType: TaskType.REASONING,
      complexity: 'HIGH'
    });

    // Merge unknowns once each; drop stale "budget unstated" lines when
    // the job text or field actually stated a budget.
    const allUnknowns = dedupeUnknowns(
      [...deterministicUnknowns, ...(result.unknowns || [])].filter(
        (u) => !(budgetKnown && claimsBudgetUnstated(u))
          && !(clientAnalysis.quality !== 'UNKNOWN' && /client (hiring history|history|reviews).*unavailable|no client history/i.test(u))
      )
    );

    // Determine evidence sufficiency
    let missingDimensionsCount = 0;
    if (clientAnalysis.quality === 'UNKNOWN') missingDimensionsCount++;
    if (economicAnalysis.status !== 'OBSERVED') missingDimensionsCount++;
    if (jobAnalysis.ambiguity === 'HIGH') missingDimensionsCount++;

    const evidenceSufficiency: EvidenceSufficiency = 
      missingDimensionsCount >= 2 ? 'INSUFFICIENT' :
      missingDimensionsCount === 1 ? 'PARTIAL' : 'SUFFICIENT';

    // Calibrate recommendation & confidence under insufficient evidence or contradictory signals
    let finalRecommendation = result.recommendation as 'APPLY' | 'MAYBE' | 'SKIP';
    let finalConfidence = result.confidence;
    let finalSummary = result.summary;

    // 1. Severe technical mismatch override (cannot recommend APPLY if skills match is < 45%)
    if (fitAnalysis.matchScore < 45 && finalRecommendation === 'APPLY') {
      finalRecommendation = 'SKIP';
      finalConfidence = Math.max(finalConfidence, 0.85);
      finalSummary = `Calibrated to SKIP: Candidate skills match (${fitAnalysis.matchScore}%) is insufficient for this role.`;
    } 
    // 2. Moderate technical mismatch calibration
    else if (fitAnalysis.matchScore < 60 && finalRecommendation === 'APPLY') {
      finalRecommendation = 'MAYBE';
      finalConfidence = Math.min(finalConfidence, 0.70);
      finalSummary = `Calibrated to MAYBE: Candidate partially matches requirements (${fitAnalysis.matchScore}%), but key technical gaps exist.`;
    }

    // 3. Insufficient evidence calibration (missing 2+ core dimensions): confidence is capped at 0.65 and APPLY becomes MAYBE
    if (evidenceSufficiency === 'INSUFFICIENT') {
      finalConfidence = Math.min(finalConfidence, 0.65);
      if (finalRecommendation === 'APPLY') {
        finalRecommendation = 'MAYBE';
        finalSummary = `Calibrated to MAYBE: Strong technical fit detected, but critical variables (${allUnknowns.slice(0, 2).join('; ')}) remain unconfirmed.`;
      }
    }
    // 4. Low budget quality calibration
    else if (economicAnalysis.budgetQuality === 'LOW' && finalRecommendation === 'APPLY') {
      finalRecommendation = 'MAYBE';
      finalConfidence = Math.min(finalConfidence, 0.65);
      finalSummary = `Calibrated to MAYBE: Compensation is below market rates (${economicAnalysis.rationale}).`;
    }

    // Strong exact case must not stay MAYBE: fit 85+, budget at/above
    // minimum, known-good client, scope not highly ambiguous.
    const budgetScore = budgetFitScore(budget ?? economicAnalysis.budget, profile?.minProjectBudget);
    if (finalRecommendation === 'MAYBE' && fitAnalysis.matchScore >= 85
      && (budgetScore ?? 0) >= 80
      && (clientAnalysis.quality === 'HIGH' || clientAnalysis.quality === 'MEDIUM')
      && jobAnalysis.ambiguity !== 'HIGH') {
      finalRecommendation = 'APPLY';
      finalConfidence = Math.max(finalConfidence, 0.8);
      finalSummary = 'Strong exact fit, budget above your minimum, and a proven client — apply.';
    }
    // Map scores
    const technicalFit = fitAnalysis.matchScore;
    const economicQuality = budgetScore ?? (economicAnalysis.budgetQuality === 'EXCELLENT' ? 95 :
                            economicAnalysis.budgetQuality === 'GOOD' ? 80 :
                            economicAnalysis.budgetQuality === 'FAIR' ? 60 :
                            economicAnalysis.budgetQuality === 'LOW' ? 25 : 50);

    const scopeClarity = jobAnalysis.ambiguity === 'LOW' ? 'HIGH' :
                         jobAnalysis.ambiguity === 'MEDIUM' ? 'MEDIUM' : 'LOW';

    // 4-Tier Evidence Taxonomy: one status per skill; profile silence is
    // UNKNOWN, only excluded tech contradicts.
    const evidenceTaxonomy: StructuredEvidenceItem[] = buildEvidenceTaxonomy({
      positiveMatches: fitAnalysis.positiveMatches,
      hiddenRequirements: jobAnalysis.hiddenRequirements,
      unknowns: allUnknowns,
      missingRequirements: fitAnalysis.missingRequirements,
      excludedTechnologies: profile?.excludedTechnologies,
    });

    return {
      recommendation: finalRecommendation,
      confidence: finalConfidence,
      summary: finalSummary,
      reason: result.reason,
      reasons: dedupeReasons(scrubPayClaims(result.reasons || [result.reason], economicAnalysis)),
      positiveEvidence: dedupeReasons(result.positiveEvidence || fitAnalysis.positiveMatches),
      negativeEvidence: result.negativeEvidence || fitAnalysis.missingRequirements,
      risks: dedupeAcrossSections({
        unknowns: allUnknowns,
        risks: scrubPayClaims(
          (result.risks || []).filter((r) => !(budgetKnown && claimsBudgetUnstated(r))),
          economicAnalysis,
        ),
      }).risks,
      unknowns: allUnknowns,
      scores: {
        technicalFit,
        economicQuality,
        clientRisk: clientRiskFromQuality(clientAnalysis.quality),
        scopeClarity,
        clientCredibility: clientAnalysis.quality,
        scopeComplexity: jobAnalysis.scopeComplexity,
        competitionIntensity: competitionAnalysis.interviewIntensity,
        deliveryRisk: economicAnalysis.effortRisk,
        evidenceQuality: evidenceSufficiency,
      },
      economics: {
        status: economicAnalysis.status,
        budget: economicAnalysis.budget ?? budget,
        expectedValue: economicAnalysis.expectedValue,
        estimatedHours: economicAnalysis.estimatedHours,
        rateBasis: economicAnalysis.rateBasis,
        effectiveHourlyRate: economicAnalysis.effectiveHourlyRate,
        estimatedEffort: economicAnalysis.effortRisk === 'LOW' ? '< 20 hrs' : (economicAnalysis.effortRisk === 'MEDIUM' ? '20-60 hrs' : '60+ hrs'),
        rationale: economicAnalysis.rationale,
      },
      evidenceSufficiency,
      evidenceTaxonomy,
      policyVersion: DECISION_POLICY_VERSION,
      profileVersion: profile?.version || 1,
    };
  }
}
