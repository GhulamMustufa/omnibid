/**
 * Free plan limit: 5 real checks per day for signed-in users.
 * Guests only see the sample, so they never use a free check.
 * The day resets at midnight UTC — one simple rule for every country.
 * Only finished checks count: a failed check never uses up a free check.
 */

export const FREE_DAILY_LIMIT = 5;

export const WAITLIST_HREF =
  'mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20more%20checks';

export function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function nextUtcMidnight(now: Date = new Date()): Date {
  const start = startOfUtcDay(now);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export interface FreeChecksState {
  limit: number;
  used: number;
  remaining: number;
  limitReached: boolean;
  /** ISO time when the count resets (next midnight UTC). */
  resetsAt: string;
}

export function freeChecksState(usedToday: number, now: Date = new Date(), limit: number = FREE_DAILY_LIMIT): FreeChecksState {
  const used = Math.max(0, Math.floor(usedToday) || 0);
  const safeLimit = Math.max(1, Math.floor(limit) || FREE_DAILY_LIMIT);
  const remaining = Math.max(0, safeLimit - used);
  return {
    limit: safeLimit,
    used,
    remaining,
    limitReached: remaining === 0,
    resetsAt: nextUtcMidnight(now).toISOString(),
  };
}

/** Easy words for the UI, e.g. "3 free checks left today". */
export function freeChecksLabel(remaining: number): string {
  if (remaining <= 0) return 'No free checks left today';
  if (remaining === 1) return '1 free check left today';
  return `${remaining} free checks left today`;
}

export function limitReachedMessage(limit: number = FREE_DAILY_LIMIT): string {
  return `You have used your ${limit} free checks for today. Come back tomorrow for ${limit} more, or join the waitlist for more checks.`;
}

/** Only a finished check (DECIDED) uses up a free check. */
export function countsTowardFreeLimit(status: string | null | undefined): boolean {
  return status === 'DECIDED';
}

// Double-tap guard: one running check per user at a time (per instance).
// The daily count in the database is the real limit; this only stops
// the same tap being sent twice while a check is still running.
const runningChecks = new Set<string>();

export function tryStartCheck(userId: string): boolean {
  if (runningChecks.has(userId)) return false;
  runningChecks.add(userId);
  return true;
}

export function finishCheck(userId: string): void {
  runningChecks.delete(userId);
}
