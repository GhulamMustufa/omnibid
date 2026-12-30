// Canonical pay maths: one deterministic source for hours/rate, used by the
// Economic agent, its telemetry trace payload, and the UI — so they can never
// disagree (trace said no hours/null rate while UI asserted 40h/$63).

export interface CanonicalEconomicsInput {
  budget?: number;
  hourlyMin?: number;
  hourlyMax?: number;
  scopeComplexity?: string;
  pay?: { currency?: string; monthlySalary?: number; budgetMin?: number; budgetMax?: number; payType?: string };
}

export function estimatedHoursFor(scopeComplexity?: string): number {
  return scopeComplexity === 'LOW' ? 15 : scopeComplexity === 'HIGH' ? 80 : 40;
}

export function canonicalEconomics<T extends Record<string, unknown>>(
  analysis: T,
  input: CanonicalEconomicsInput,
): Omit<T, 'estimatedHours' | 'effectiveHourlyRate' | 'rateBasis' | 'status' | 'expectedValue'> & { estimatedHours: number; effectiveHourlyRate: number; rateBasis: string; status: string; expectedValue: number } {
  const { budget, hourlyMin, hourlyMax, pay } = input;
  const estimatedHours = estimatedHoursFor(input.scopeComplexity);
  const symbol = pay?.currency ? `${pay.currency} ` : '$';
  const base = { ...analysis } as Record<string, unknown>;

  if (budget !== undefined && budget > 0) {
    const rangeNote =
      pay?.budgetMin && pay?.budgetMax && pay.budgetMax > pay.budgetMin
        ? ` (range ${symbol}${pay.budgetMin.toLocaleString()}–${symbol}${pay.budgetMax.toLocaleString()}, judged on the low end)`
        : '';
    const rate = Math.round(budget / estimatedHours);
    return {
      ...base,
      status: 'OBSERVED',
      budget,
      currency: pay?.currency,
      expectedValue: budget,
      estimatedHours,
      effectiveHourlyRate: rate,
      rateBasis: `${symbol}${budget.toLocaleString()} stated budget${rangeNote} ÷ ~${estimatedHours} estimated hours (rough guess from scope size — actual hours may differ)${pay?.currency ? '. Not converted to USD.' : ''}`,
      rationale: `${symbol}${budget.toLocaleString()} stated budget ÷ ~${estimatedHours} estimated hours ≈ ${symbol}${rate}/hr. Hours are a rough guess from scope size, so treat the hourly figure as approximate.`,
    } as never;
  }

  if (pay?.monthlySalary) {
    return {
      ...base, status: 'OBSERVED', currency: pay.currency,
      expectedValue: pay.monthlySalary, estimatedHours: 160,
      effectiveHourlyRate: Math.round(pay.monthlySalary / 160),
      rateBasis: `${symbol}${pay.monthlySalary.toLocaleString()} stated monthly salary ÷ ~160 hours a month${pay.currency ? '. Not converted to USD.' : ''}`,
    } as never;
  }

  if (pay?.payType === 'equity' || pay?.payType === 'unpaid') {
    return {
      ...base, status: 'OBSERVED', expectedValue: 0, estimatedHours,
      effectiveHourlyRate: 0,
      rateBasis: pay.payType === 'equity' ? 'Equity only — no cash budget stated.' : 'Unpaid — no cash budget stated.',
    } as never;
  }

  const hasHourly = (hourlyMin !== undefined && hourlyMin > 0) || (hourlyMax !== undefined && hourlyMax > 0);
  if (hasHourly) {
    const low = hourlyMin && hourlyMin > 0 ? hourlyMin : (hourlyMax as number);
    const high = hourlyMax && hourlyMax > 0 ? hourlyMax : (hourlyMin as number);
    return {
      ...base, status: 'OBSERVED', estimatedHours,
      expectedValue: Math.round(((low + high) / 2) * estimatedHours),
      effectiveHourlyRate: Math.round((low + high) / 2),
      currency: pay?.currency,
      rateBasis: low === high ? `${symbol}${low}/hr stated in the job` : `${symbol}${low}–${symbol}${high}/hr stated in the job`,
    } as never;
  }

  const expected = typeof base.expectedValue === 'number' ? base.expectedValue : 0;
  if (expected > 0) {
    return {
      ...base, status: 'ESTIMATED', estimatedHours,
      effectiveHourlyRate: Math.round(expected / estimatedHours),
      rateBasis: `Estimate only: ~$${Math.round(expected).toLocaleString()} guessed value ÷ ~${estimatedHours} estimated hours. No budget was stated.`,
    } as never;
  }

  return {
    ...base, estimatedHours, effectiveHourlyRate: 0,
    rateBasis: 'No budget stated, so pay cannot be worked out yet.',
  } as never;
}

/** Budget vs user's minimum: $2,400 vs $500 min is strong, not 55. */
export function budgetFitScore(budget?: number, minProjectBudget?: number): number | undefined {
  if (!budget || budget <= 0) return undefined;
  const min = minProjectBudget && minProjectBudget > 0 ? minProjectBudget : 1000;
  const r = budget / min;
  if (r >= 3) return 95;
  if (r >= 2) return 90;
  if (r >= 1.5) return 85;
  if (r >= 1) return 80;
  if (r >= 0.8) return 55;
  if (r >= 0.5) return 45;
  return 25;
}
