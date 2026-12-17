import { z } from 'zod';
import { AgentExecutor } from '../agent';
import { TaskType } from '../router';
import { RetrievedEvidence } from '../rag/SemanticRetriever';
import { sanitizeProposalDetailed } from '../../lib/proposalGuard';

/**
 * Clean any accidental bracketed evidence citations (e.g., [Evidence ID: EV-001], [EV-001], [Evidence: 123])
 * to guarantee that client-facing proposals read as natural, polished human engineering prose (VULN-010).
 */
export function cleanCitationBrackets(text: string): string {
  if (!text) return '';
  return text
    .replace(/\[\s*(?:Evidence\s*(?:ID)?|EV|Ref)\s*[:#-]?\s*[^\]]+\]/gi, '')
    .replace(/\[\s*EV-[0-9a-zA-Z_\-]+\s*\]/gi, '')
    .replace(/\[\s*\d+\s*\]/g, '')
    .replace(/[^\S\r\n]{2,}/g, ' ')
    .replace(/\n\s+\n/g, '\n\n')
    .trim();
}

export const proposalDraftSchema = z.object({
  draftContent: z.string().describe('The client-facing proposal content written in a natural senior engineer voice, with zero bracketed citation tags'),
  evidenceUsed: z.array(z.string()).describe('List of evidence IDs that were referenced in formulating this proposal'),
  approachSummary: z.string().optional().describe('1-sentence summary of the proposed technical approach'),
  clarifyingQuestions: z.array(z.string()).optional().describe('1-2 sharp clarifying questions addressing scope ambiguity'),
});

export type ProposalDraftResult = z.infer<typeof proposalDraftSchema>;

export class ProposalDraftingAgent {
  constructor(private executor: AgentExecutor) {}

  async draft(
    jobDescription: string, 
    evidence: RetrievedEvidence[], 
    opportunityId: string, 
    feedback?: string,
    userGuidance?: string,
    guardContext?: { profileSkills?: string[]; missingSkills?: string[] }
  ): Promise<{ content: string; evidenceUsed: string[]; approachSummary?: string; clarifyingQuestions?: string[]; removedClaims: string[] }> {
    const evidenceStr = evidence.map(e => 
      `[Evidence ID: ${e.evidenceId || e.id}]\nTitle: ${e.title}\nDescription: ${e.description}\nTech: ${e.technologies}`
    ).join('\n\n');

    const feedbackStr = feedback ? `
    PREVIOUS AUDIT REJECTION FEEDBACK (MUST FIX IN THIS REVISION):
    ${feedback}
    ` : '';

    const guidanceStr = userGuidance ? `
    USER EDITING INSTRUCTIONS / DIRECTIVES (HIGHEST PRIORITY):
    "${userGuidance}"
    Adhere strictly to this user directive while maintaining technical grounding.
    ` : '';

    const prompt = `
    You are a Senior Principal Software Engineer drafting a direct, high-converting freelance proposal.
    Write as an experienced peer engineer communicating directly with a technical founder or hiring manager.

    ${guidanceStr}
    ${feedbackStr}

    MANDATORY VOICE & TONE GUIDELINES:
    1. NATURAL, ENGAGING OPENING:
       - Immediately address the client's actual core problem and state your concrete architectural insight.
       - NEVER use generic AI cliches ("I am excited to submit my proposal", "Dear Hiring Manager", "I hope this finds you well", "As a seasoned developer with X years of experience").
       - NEVER parrot or echo back the job description to the client.
    2. PRACTICAL IMPLEMENTATION APPROACH:
       - Explain clearly HOW you would solve their problem (key architectural choices, data flow, edge cases, step 1 MVP).
       - Suggest practical trade-offs or best practices that save them time or money.
    3. RELEVANT VERIFIED EXPERIENCE ONLY:
       - You MUST ONLY reference past projects, architectures, and metrics that exist in the Allowed Evidence.
       - NEVER invent past client names, metrics, scale figures, or technologies not present in the Allowed Evidence.
       - If a skill requested by the client is not in your evidence, do NOT fabricate past experience in it; explain how your verified core strengths transfer.
    4. ZERO BRACKETED CITATIONS (CRITICAL FOR QUALITY):
       - DO NOT write bracketed citations like [Evidence ID: ...], [EV-001], or [1] anywhere in the proposal text.
       - Weave your real experience naturally into the narrative (e.g., "In a recent multi-agent system I built with Next.js and DeepSeek, we handled state persistence by...").
       - Record the IDs of evidence you drew from in the "evidenceUsed" array.
    5. CLARIFYING QUESTIONS:
       - If requirements leave ambiguity, ask 1-2 thoughtful, precise technical questions that demonstrate your senior perspective.
    6. LOW-FRICTION CALL TO ACTION:
       - End with a natural invitation to discuss (e.g. suggesting a brief 10-15 minute technical chat).
    7. HARD RULES — NEVER INVENT:
       - No technology that is in neither the job nor the evidence (no Stripe, gateways, cloud, etc. unless named there).
       - No availability claims ("start immediately", "available this week", "chat this week") and no timeline-delivery promises ("deliver within your 3-week timeline") — the freelancer decides that.
       - No capability claims, even paraphrased ("structuring clean REST API integrations", "handling secure push notifications"), for any skill not in the verified evidence/profile.
       - No week-by-week plan that contradicts the job timeline; do not invent a schedule.
       - If the client asks for similar past work/examples and evidence has none, write the placeholder "[add 2 similar apps you built]" instead of inventing projects.
       - Start with "Hi there," and end with "Best regards," plus "[Your name]".
    8. BREVITY & CONCISENESS:
       - Keep the proposal tightly focused (roughly 150-280 words). Cut unnecessary fluff.

    Job Description:
    ${jobDescription}

    Verified Freelancer Evidence:
    ${evidenceStr || 'No specific past projects found in knowledge base. Rely on verified foundational technical expertise without inventing past client names or metrics.'}
    `;

    const result = await this.executor.executeStructured<ProposalDraftResult>({
      agentName: 'ProposalDrafting',
      opportunityId,
      prompt,
      schema: proposalDraftSchema,
      schemaName: 'ProposalDraft',
      schemaDescription: 'Drafted proposal citing evidence without bracketed markers',
      taskType: TaskType.GENERATION,
      complexity: 'HIGH'
    });

    // Sanitize any accidental bracketed citation artifacts to ensure pristine client-facing text
    const sanitized = sanitizeProposalDetailed(cleanCitationBrackets(result.draftContent), {
      jobText: jobDescription,
      profileSkills: guardContext?.profileSkills,
      missingSkills: guardContext?.missingSkills,
    });

    return {
      content: sanitized.text,
      removedClaims: sanitized.removedClaims,
      evidenceUsed: result.evidenceUsed || [],
      approachSummary: result.approachSummary,
      clarifyingQuestions: result.clarifyingQuestions,
    };
  }
}
