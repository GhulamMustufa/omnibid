import { z } from 'zod';
import { AgentExecutor } from '../agent';
import { ClientAnalysis, CompetitionAnalysis, EconomicAnalysis, FreelancerProfile, JobAnalysis } from '../../domain/models';
import { TaskType } from '../router';

export const economicSchema = z.object({
  status: z.enum(['OBSERVED', 'ESTIMATED', 'UNKNOWN']).describe('OBSERVED if budget/rate is explicit; ESTIMATED if calculated from scope; UNKNOWN if vague'),
  expectedValue: z.number().describe('Estimated monetary value in USD of winning this job'),
  effectiveHourlyRate: z.number().nullable().describe('Effective hourly rate based on expected effort, or null if not calculable'),
  budgetQuality: z.enum(['LOW', 'FAIR', 'GOOD', 'EXCELLENT', 'UNKNOWN']).describe('Quality of the budget relative to market rates and target expectations'),
  effortRisk: z.enum(['LOW', 'MEDIUM', 'HIGH']).describe('Risk of the project requiring more effort than compensated'),
  opportunityCost: z.string().describe('Analysis of the opportunity cost of taking this job versus others'),
  clientRisk: z.enum(['LOW', 'MEDIUM', 'HIGH', 'UNKNOWN']).describe('Risk of non-payment or unreasonable scope creep based on client profile'),
  rationale: z.string().describe('Clear rationale explaining the economic assessment'),
});

export class EconomicAgent {
  constructor(private executor: AgentExecutor) {}

  async analyze(
    budget: number | undefined, 
    hourlyMin: number | undefined, 
    hourlyMax: number | undefined, 
    clientAnalysis: ClientAnalysis, 
    competitionAnalysis: CompetitionAnalysis,
    jobAnalysis?: JobAnalysis,
    profile?: FreelancerProfile,
    pay?: { currency?: string; monthlySalary?: number; budgetMin?: number; budgetMax?: number; payType?: string }
  ): Promise<EconomicAnalysis> {
    const hasExplicitBudget = budget !== undefined && budget > 0;
    const hasExplicitHourly = (hourlyMin !== undefined && hourlyMin > 0) || (hourlyMax !== undefined && hourlyMax > 0);
    const initialStatus = (hasExplicitBudget || hasExplicitHourly) ? 'OBSERVED' : (jobAnalysis ? 'ESTIMATED' : 'UNKNOWN');

    const prompt = `
    Perform an economic, rate, and risk analysis on this freelance opportunity.
    
    Financial Data Provided:
    Fixed Budget: ${budget ? '$' + budget : 'Not specified'}
    Hourly Range: ${hasExplicitHourly ? '$' + (hourlyMin ?? 0) + ' - $' + (hourlyMax ?? 'open') : 'Not specified'}
    Data State: ${initialStatus}
    
    Freelancer Target Standards:
    Target Hourly Rate: $${profile?.targetHourlyRate ?? 75}/hr
    Minimum Project Budget Floor: $${profile?.minProjectBudget ?? 1000}
    
    Project Scope:
    Deliverables: ${jobAnalysis?.deliverables.join(', ') || 'Not analyzed'}
    Ambiguity: ${jobAnalysis?.ambiguity || 'MEDIUM'}
    Scope Complexity: ${jobAnalysis?.scopeComplexity || 'MEDIUM'}
    
    Client Risk Signals:
    Quality: ${clientAnalysis.quality}
    Risk Signals: ${clientAnalysis.riskSignals.length > 0 ? clientAnalysis.riskSignals.join(', ') : 'None'}
    
    INSTRUCTIONS:
    1. If budget is explicit, calculate effective hourly rate and compare with target ($${profile?.targetHourlyRate ?? 75}/hr).
    2. If budget is unstated, estimate expected value based on deliverables and mark status = ESTIMATED or UNKNOWN.
    3. If client quality is UNKNOWN, set clientRisk to UNKNOWN or LOW unless active scam signals were found.
    4. Provide clear rationale. Do NOT invent estimated hours or an hourly rate in the rationale — deterministic code calculates those; describe budget quality in words only.
    `;

    const result = await this.executor.executeStructured<z.infer<typeof economicSchema>>({
      agentName: 'Economic',
      prompt,
      schema: economicSchema,
      schemaName: 'EconomicAnalysis',
      schemaDescription: 'Structured analysis of economic viability',
      taskType: TaskType.REASONING,
      complexity: 'LOW'
    });

    // Deterministic boundary: stated money wins over the AI estimate, and
    // the hourly figure always shows its basis (budget ÷ rough hours).
    const estimatedHours =
      jobAnalysis?.scopeComplexity === 'LOW' ? 15 :
      jobAnalysis?.scopeComplexity === 'HIGH' ? 80 : 40;
    const analysis = result as EconomicAnalysis;

    const symbol = pay?.currency ? `${pay.currency} ` : '$';
    if (hasExplicitBudget) {
      const rangeNote =
        pay?.budgetMin && pay?.budgetMax && pay.budgetMax > pay.budgetMin
          ? ` (range ${symbol}${pay.budgetMin.toLocaleString()}–${symbol}${pay.budgetMax.toLocaleString()}, judged on the low end)`
          : '';
      return {
        ...analysis,
        status: 'OBSERVED',
        budget,
        currency: pay?.currency,
        expectedValue: budget as number,
        estimatedHours,
        effectiveHourlyRate: Math.round((budget as number) / estimatedHours),
        rateBasis: `${symbol}${(budget as number).toLocaleString()} stated budget${rangeNote} ÷ ~${estimatedHours} estimated hours (rough guess from scope size — actual hours may differ)${pay?.currency ? '. Not converted to USD.' : ''}`,
        rationale: `${symbol}${(budget as number).toLocaleString()} stated budget ÷ ~${estimatedHours} estimated hours ≈ ${symbol}${Math.round((budget as number) / estimatedHours)}/hr. Hours are a rough guess from scope size, so treat the hourly figure as approximate.`,
      };
    }

    if (pay?.monthlySalary) {
      return {
        ...analysis,
        status: 'OBSERVED',
        currency: pay.currency,
        expectedValue: pay.monthlySalary,
        estimatedHours: 160,
        effectiveHourlyRate: Math.round(pay.monthlySalary / 160),
        rateBasis: `${symbol}${pay.monthlySalary.toLocaleString()} stated monthly salary ÷ ~160 hours a month${pay.currency ? '. Not converted to USD.' : ''}`,
      };
    }

    if (pay?.payType === 'equity' || pay?.payType === 'unpaid') {
      return {
        ...analysis,
        status: 'OBSERVED',
        expectedValue: 0,
        estimatedHours,
        effectiveHourlyRate: 0,
        rateBasis: pay.payType === 'equity'
          ? 'Equity only — no cash budget stated.'
          : 'Unpaid — no cash budget stated.',
      };
    }

    if (hasExplicitHourly) {
      const low = hourlyMin && hourlyMin > 0 ? hourlyMin : (hourlyMax as number);
      const high = hourlyMax && hourlyMax > 0 ? hourlyMax : (hourlyMin as number);
      return {
        ...analysis,
        status: 'OBSERVED',
        estimatedHours,
        expectedValue: Math.round(((low + high) / 2) * estimatedHours),
        effectiveHourlyRate: Math.round((low + high) / 2),
        currency: pay?.currency,
        rateBasis: low === high
          ? `${symbol}${low}/hr stated in the job`
          : `${symbol}${low}–${symbol}${high}/hr stated in the job`,
      };
    }

    if (analysis.expectedValue > 0) {
      return {
        ...analysis,
        status: 'ESTIMATED',
        estimatedHours,
        effectiveHourlyRate: Math.round(analysis.expectedValue / estimatedHours),
        rateBasis: `Estimate only: ~$${Math.round(analysis.expectedValue).toLocaleString()} guessed value ÷ ~${estimatedHours} estimated hours. No budget was stated.`,
      };
    }

    return { ...analysis, estimatedHours, rateBasis: 'No budget stated, so pay cannot be worked out yet.' };
  }
}
