/** Label for a saved check in My checks. FAILED must never show as PENDING. */
export function checkStatusLabel(opp: {
  status?: string | null;
  decision?: { recommendation?: string | null } | null;
}): string {
  const rec = opp.decision?.recommendation?.trim().toUpperCase();
  if (rec) return rec;
  if (opp.status === 'FAILED') return 'Failed — try again';
  return 'PENDING';
}
