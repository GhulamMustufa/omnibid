import { parseJobBudget } from './jobBudget';
import { ScamDetector } from './scamDetector';
import { hasNonNegatedMatch } from './negation';

/** Instant rules-only verdict (<2s, $0). Hard SKIP only when code is sure:
 * scam signs, unpaid work, USD budget far below minimum, excluded tech.
 * Everything else goes to the AI check — quick look never says APPLY. */
export interface QuickProfile {
  skills: string[];
  minProjectBudget?: number;
  excludedTechnologies?: string[];
  dealbreakers?: string[];
}
export interface QuickVerdict {
  verdict: 'SKIP' | 'CHECK';
  hardSkip: boolean;
  reasons: string[];
}

export function quickVerdict(title: string, text: string, profile: QuickProfile): QuickVerdict {
  const reasons: string[] = [];
  const full = `${title}\n${text}`;
  if (!full.trim()) return { verdict: 'CHECK', hardSkip: false, reasons };
  const budget = parseJobBudget(full);
  const scam = ScamDetector.analyze(text, title, budget.budget);
  if (scam.hasCriticalViolation || scam.isScam) {
    reasons.push(...scam.riskSignals.slice(0, 2));
  }
  const min = profile.minProjectBudget ?? 1000;
  // Only USD budgets compare to the USD minimum; other currencies go to AI.
  const isUsd = !budget.currency || budget.currency === 'USD';
  if (isUsd && budget.budget !== undefined && budget.budget > 0 && budget.budget < min * 0.5) {
    reasons.push(`Budget $${budget.budget} is far below your $${min} minimum for one job.`);
  }
  for (const tech of profile.excludedTechnologies ?? []) {
    const escaped = tech?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (tech && hasNonNegatedMatch(full, new RegExp(`\\b${escaped}\\b`, 'i'))) {
      reasons.push(`${tech} is on your never-want list.`);
      break;
    }
  }
  const hardSkip = reasons.length > 0;
  return { verdict: hardSkip ? 'SKIP' : 'CHECK', hardSkip, reasons };
}
