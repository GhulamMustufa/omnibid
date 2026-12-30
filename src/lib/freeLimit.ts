/**
 * Free plan limit: 5 real checks per day for signed-in users.
 * Guests only see the sample, so they never use a free check.
 * The day resets at midnight in the user browser timezone.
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

/** Browser timezone is untrusted: only a real IANA name, else UTC. */
export function validateTimeZone(value: unknown): string {
  if (typeof value !== 'string' || value.length > 64 || !/^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/.test(value)) return 'UTC';
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions().timeZone || 'UTC';
  } catch { return 'UTC'; }
}

function localParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' }).formatToParts(now);
  const get=(t:string)=>Number(parts.find(p=>p.type===t)?.value);
  return { year:get('year'), month:get('month'), day:get('day'), hour:get('hour')%24, minute:get('minute'), second:get('second') };
}
function zonedMidnightUtc(year:number, month:number, day:number, timeZone:string): Date {
  let guess = Date.UTC(year, month-1, day);
  for (let i=0;i<3;i++) {
    const p=localParts(new Date(guess), timeZone);
    const shown=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
    const wanted=Date.UTC(year,month-1,day);
    const next=guess+(wanted-shown);
    if (next===guess) break;
    guess=next;
  }
  return new Date(guess);
}
export function startOfLocalDay(now: Date = new Date(), timeZoneInput: unknown = 'UTC'): Date {
  const timeZone=validateTimeZone(timeZoneInput); const p=localParts(now,timeZone);
  return zonedMidnightUtc(p.year,p.month,p.day,timeZone);
}
export function nextLocalMidnight(now: Date = new Date(), timeZoneInput: unknown = 'UTC'): Date {
  const timeZone=validateTimeZone(timeZoneInput); const p=localParts(now,timeZone);
  const next=new Date(Date.UTC(p.year,p.month-1,p.day+1));
  return zonedMidnightUtc(next.getUTCFullYear(),next.getUTCMonth()+1,next.getUTCDate(),timeZone);
}
export function localDateKey(now: Date = new Date(), timeZoneInput: unknown = 'UTC'): string { const p=localParts(now,validateTimeZone(timeZoneInput)); return `${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}`; }
export function freeChecksResetLabel(_now: Date = new Date(), timeZoneInput: unknown = 'UTC'): string {
  return `Resets at midnight (${validateTimeZone(timeZoneInput)})`;
}

export interface FreeChecksState {
  limit: number;
  used: number;
  remaining: number;
  limitReached: boolean;
  /** ISO time when count resets (next local midnight). */
  timeZone: string;
  resetLabel: string;
  resetsAt: string;
}

export function freeChecksState(usedToday: number, now: Date = new Date(), limit: number = FREE_DAILY_LIMIT, timeZoneInput: unknown = 'UTC'): FreeChecksState {
  const timeZone = validateTimeZone(timeZoneInput);
  const used = Math.max(0, Math.floor(usedToday) || 0);
  const safeLimit = Math.max(1, Math.floor(limit) || FREE_DAILY_LIMIT);
  const remaining = Math.max(0, safeLimit - used);
  return {
    limit: safeLimit,
    used,
    remaining,
    limitReached: remaining === 0,
    resetsAt: nextLocalMidnight(now, timeZone).toISOString(),
    timeZone,
    resetLabel: freeChecksResetLabel(now, timeZone),
  };
}

/** Easy words for the UI, e.g. "3 free checks left today". */
export function freeChecksLabel(remaining: number): string {
  if (remaining <= 0) return 'No free checks left today';
  if (remaining === 1) return '1 free check left today';
  return `${remaining} free checks left today`;
}

export function limitReachedMessage(limit: number = FREE_DAILY_LIMIT, timeZone: unknown = 'UTC'): string {
  return `You have used your ${limit} free checks for today. They reset at midnight (${validateTimeZone(timeZone)}). Come back then for ${limit} more, or join the waitlist for more checks.`;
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
