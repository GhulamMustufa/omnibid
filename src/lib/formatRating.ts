// Rating display: always two decimals, e.g. 4.95/5 (never 4.949999.../5).
export function formatRating(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return Math.min(5, Math.max(0, value)).toFixed(2);
}
export function formatRatingOutOfFive(value: number): string {
  return `${formatRating(value)}/5`;
}
