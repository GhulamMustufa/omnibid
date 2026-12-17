/** Label for a saved check in My checks. FAILED must never show as PENDING. */
export function checkStatusLabel(opp: {
  status?: string | null;
  decision?: { recommendation?: string | null } | null;
}): string {
  if (opp.decision?.recommendation) return opp.decision.recommendation;
  if (opp.status === 'FAILED') return 'Failed — try again';
  return 'PENDING';
}
