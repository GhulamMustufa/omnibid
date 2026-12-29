/**
 * Guest trust guard.
 * A guest may only see the labelled sample result for an exact sample job.
 * Any text the guest pasted or edited themselves must never sit next to a
 * sample APPLY / match score — that could make a scam job look safe.
 */
export type GuestSampleOutcome = 'empty' | 'sample' | 'blocked-own-text';

export function guestSampleOutcome(
  description: string,
  sampleDescriptions: string[],
): GuestSampleOutcome {
  const text = (description || '').trim();
  if (!text) return 'empty';
  const isExactSample = sampleDescriptions.some((s) => s.trim() === text);
  return isExactSample ? 'sample' : 'blocked-own-text';
}
