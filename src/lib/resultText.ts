// Plain-text cleanup for result lists (unknowns, next-step questions).
// The AI and the deterministic checks can both report the same unknown in
// different words; the user should see each one once, as a real question.

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Same-topic unknowns collapse to the first wording we saw.
const TOPICS: Array<{ key: string; test: RegExp }> = [
  { key: 'client-history', test: /client (hiring )?history|client reputation|reviews unavailable|hiring history/ },
  { key: 'budget', test: /budget (unstated|unspecified|not|unknown|missing)|exact budget/ },
  { key: 'competition', test: /competing proposal|competition|interview intensity|proposal count/ },
  { key: 'domain-experience', test: /domain experience|industry experience|fintech experience|not asked in your profile/ },
];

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
  // Generic fallback: still a question, never a bare statement.
  const cleaned = text.replace(/\.$/, '').replace(/^(unknown|missing|unstated)[:\s-]*/i, '');
  return `Can you confirm: ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}?`;
}

export function unknownsToQuestions(items: string[] | undefined | null, limit = 3): string[] {
  return dedupeUnknowns(items).slice(0, limit).map(unknownToQuestion);
}
