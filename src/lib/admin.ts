import { localDateKey } from './freeLimit';
/**
 * Small admin rules — pure functions, easy to test.
 * Who is admin? Only emails listed in the ADMIN_EMAILS setting
 * (comma list, set in Vercel). No setting = nobody is admin.
 * No email is written in code.
 */

export function parseAdminEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(
  email: string | null | undefined,
  rawAdminEmails: string | undefined | null,
): boolean {
  if (!email) return false;
  return parseAdminEmails(rawAdminEmails).includes(email.trim().toLowerCase());
}

/** Free checks per day setting: whole number from 1 to 100, else null. */
export function validateFreeLimit(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  if (n < 1 || n > 100) return null;
  return n;
}

export interface BonusState {
  bonusChecks: number;
  /** Local day the bonus was given, e.g. "2026-12-22". */
  bonusDate: string | null;
}

/** Bonus checks count only on the local day admin gave them. */
export function bonusForToday(state: BonusState | null | undefined, now: Date = new Date(), timeZone: unknown = 'UTC'): number {
  if (!state || !state.bonusDate) return 0;
  const today = localDateKey(now, timeZone);
  if (state.bonusDate !== today) return 0;
  return Math.max(0, Math.floor(state.bonusChecks) || 0);
}

export function effectiveDailyLimit(baseLimit: number, bonus: number): number {
  return Math.max(1, Math.floor(baseLimit) || 5) + Math.max(0, Math.floor(bonus) || 0);
}

/** Rough AI cost: about $0.007 for one check. This is an estimate only. */
export const ESTIMATED_COST_PER_CHECK_USD = 0.007;

export function estimatedAiCostUsd(checks: number): number {
  return Math.round(Math.max(0, checks) * ESTIMATED_COST_PER_CHECK_USD * 100) / 100;
}

export const BLOCKED_MESSAGE =
  'Your checks are paused for now. Please email us if you think this is a mistake.';
