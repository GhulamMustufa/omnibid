// Plain-text cleanup for result lists (unknowns, next-step questions).
// The AI and the deterministic checks can both report the same unknown in
// different words; the user should see each one once, as a real question.

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Same-topic unknowns collapse to the first wording we saw.
const TOPICS: Array<{ key: string; test: RegExp }> = [
  { key: 'client-history', test: /client (hiring )?history|client reputation|reviews unavailable|hiring history|no history provided|payment reliability/ },
  { key: 'budget', test: /budget (unstated|unspecified|not|unknown|missing)|exact budget/ },
  { key: 'competition', test: /competing proposal|competition|interview intensity|proposal count/ },
  { key: 'domain-experience', test: /domain experience|industry experience|fintech experience|not asked in your profile/ },
  { key: 'backend-docs', test: /backend (api )?(documentation|docs)|api documentation|documentation (availability|exists|available)/ },
  { key: 'timeline', test: /timeline|deadline/ },
  { key: 'scope', test: /scope (unclear|unknown|ambiguity)|deliverables? (unclear|unknown)/ },
];

export function topicOf(text: string): string | null {
  const norm = normalize(text);
  return TOPICS.find((t) => t.test.test(norm))?.key ?? null;
}

/**
 * Dedupe across result sections: an unknown topic shown in `unknowns` must
 * not repeat in `risks` (Watch out) in different words.
 */
export function dedupeAcrossSections(sections: {
  unknowns?: string[] | null;
  risks?: string[] | null;
}): { unknowns: string[]; risks: string[] } {
  const unknowns = dedupeUnknowns(sections.unknowns);
  const unknownTopics = new Set(unknowns.map(topicOf).filter(Boolean));
  const unknownNorms = new Set(unknowns.map(normalize));
  const risks = dedupeUnknowns(sections.risks).filter((r) => {
    if (unknownNorms.has(normalize(r))) return false;
    const topic = topicOf(r);
    return !(topic && unknownTopics.has(topic));
  });
  return { unknowns, risks };
}

/**
 * Single source of truth for pay numbers: drop AI sentences whose hours or
 * hourly rate contradict the deterministic economics (e.g. AI says 80h/$31
 * while the pay card says ~40h/$63).
 */
export function scrubPayClaims(
  items: string[] | undefined | null,
  econ: { estimatedHours?: number; effectiveHourlyRate?: number | null },
): string[] {
  return (items || []).filter((item) => {
    const text = item || '';
    const hours = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/gi)].map((m) => Number(m[1]));
    const rates = [...text.matchAll(/\$\s*(\d+(?:\.\d+)?)\s*(?:\/\s*h(?:r|our)?|per hour)/gi)].map((m) => Number(m[1]));
    if (econ.estimatedHours && hours.some((h) => Math.abs(h - (econ.estimatedHours as number)) > 2)) return false;
    if (econ.effectiveHourlyRate && rates.some((r) => Math.abs(r - (econ.effectiveHourlyRate as number)) > 2)) return false;
    return true;
  });
}

export function dedupeUnknowns(items: string[] | undefined | null): string[] {
  const seen = new Set<string>();
  const seenTopics = new Set<string>();
  const out: string[] = [];

  for (const raw of items || []) {
    const item = (raw || '').trim();
    if (!item) continue;
    const norm = normalize(item);
    if (seen.has(norm)) continue;

    const topic = TOPICS.find((t) => t.test.test(norm));
    if (topic) {
      if (seenTopics.has(topic.key)) continue;
      seenTopics.add(topic.key);
    }

    seen.add(norm);
    out.push(item);
  }
  return out;
}

/** Turn an unknown into a question the freelancer can ask the client. */
export function unknownToQuestion(unknown: string): string {
  const text = unknown.trim();
  if (text.endsWith('?')) return text;
  const norm = normalize(text);

  if (/client (hiring )?history|client reputation|reviews/.test(norm)) {
    return 'Have you hired freelancers for similar work before, and how did it go?';
  }
  if (/budget/.test(norm)) {
    return 'What is your exact budget for this work?';
  }
  if (/competing proposal|competition|interview/.test(norm)) {
    return 'How many people are you interviewing, and when will you decide?';
  }
  if (/timeline|deadline|duration/.test(norm)) {
    return 'What is your deadline, and is it fixed?';
  }
  if (/scope|deliverable|finished|requirements/.test(norm)) {
    return 'What exactly should the finished work include?';
  }
  if (/domain experience|industry experience|fintech|not asked/.test(norm)) {
    return 'Is experience in your industry required, or is strong technical work enough?';
  }
  if (/backend|api documentation|documentation/.test(norm)) {
    return 'Is there documentation for the backend APIs I would connect to?';
  }
  // Generic fallback: grammatical question, never a bare statement.
  const cleaned = text
    .replace(/\.$/, '')
    .replace(/\b(availability )?(is )?unknown\b/i, '')
    .replace(/^(unknown|missing|unstated)[:\s-]*/i, '')
    .trim();
  const topic = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  return `Could you share more detail about ${topic}?`;
}

export function unknownsToQuestions(
  items: string[] | undefined | null,
  limit = 3,
  jobText?: string,
): string[] {
  // Never ask what the job already states (e.g. deadline when it says 3 weeks).
  const job = (jobText || '').toLowerCase();
  const timelineStated = /\b\d+\s*(weeks?|days?|months?)\b/.test(job) || /timeline|deadline/.test(job);
  const budgetStated = /\$\s?[\d,]+/.test(job) || /budget/.test(job);
  return dedupeUnknowns(items)
    .filter((u) => {
      const topic = topicOf(u);
      if (topic === 'timeline' && timelineStated) return false;
      if (topic === 'budget' && budgetStated) return false;
      return true;
    })
    .slice(0, limit)
    .map(unknownToQuestion);
}

/** Dedupe WHY/reason lines: exact copies and near copies (same key words). */
export function dedupeReasons(items: string[] | undefined | null): string[] {
  const out: string[] = [];
  const seenNorm: string[] = [];
  const seenTokens: Set<string>[] = [];
  const STOP = new Set(['the','a','an','is','are','for','to','of','by','client','asks','asked','requested','request','this','that','with','on','in']);
  for (const raw of items || []) {
    const item = (raw || '').trim();
    if (!item) continue;
    const norm = normalize(item);
    if (seenNorm.includes(norm)) continue;
    const tokens = new Set(norm.split(' ').filter((w) => w && !STOP.has(w)));
    const near = seenTokens.some((prev) => {
      if (!tokens.size || !prev.size) return false;
      const inter = [...tokens].filter((w) => prev.has(w)).length;
      return inter / Math.min(tokens.size, prev.size) >= 0.8;
    });
    if (near) continue;
    seenNorm.push(norm); seenTokens.push(tokens); out.push(item);
  }
  return out;
}

/** WHY lines that repeat a Watch-out warning show once — in Watch out. */
export function dedupeWhyAgainstRisks(reasons: string[]|undefined|null, risks: string[]|undefined|null): string[] {
  const STOP=new Set(['the','a','an','is','are','for','to','of','by','client','asks','asked','requested','request','this','that','with','on','in','only','contact']);
  const toks=(t:string)=>new Set(normalize(t).replace(/\$?\d+/g,' ').split(' ').filter(w=>w&&!STOP.has(w)));
  const riskToks=(risks||[]).map(toks).filter(t=>t.size);
  return dedupeReasons(reasons).filter(r=>{
    const t=toks(r); if(!t.size) return false;
    return !riskToks.some(prev=>{
      const inter=[...t].filter(w=>prev.has(w)).length;
      return inter/Math.min(t.size,prev.size)>=0.6;
    });
  });
}
