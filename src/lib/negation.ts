/**
 * Negation check: "no unpaid test" / "never use Telegram" is a promise
 * the bad thing will NOT happen — it must not be read as a red flag.
 * Looks at the words just before a match, inside the same sentence.
 */
const NEGATORS = /\b(?:no|not|never|without|none|neither|nor|don't|dont|doesn't|doesnt|won't|wont|isn't|isnt|aren't|arent|no\s+need\s+for|free\s+of)\b/i;

export function isNegatedAt(text: string, matchIndex: number): boolean {
  const before = text.slice(Math.max(0, matchIndex - 60), matchIndex);
  // Only the current sentence/clause counts.
  const clause = before.split(/[.!?;\n]/).pop() || '';
  // Last ~6 words before the match.
  const tail = clause.trim().split(/\s+/).slice(-6).join(' ');
  return NEGATORS.test(tail);
}

/** True when the regex matches at least once WITHOUT a negator before it. */
export function hasNonNegatedMatch(text: string, pattern: RegExp): boolean {
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const re = new RegExp(pattern.source, flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (!isNegatedAt(text, m.index)) return true;
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return false;
}
