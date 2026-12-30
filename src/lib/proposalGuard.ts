// Deterministic proposal guardrails: the AI draft must not invent tech,
// availability, timelines, or past work — including paraphrased capability
// claims for skills the profile does not verify. Removed sentences are
// reported so the grounding score can drop; never 100% with contradictions.

const GUARDED_TECH = [
  'stripe', 'paypal', 'razorpay', 'multi-gateway', 'payment gateway',
  'kubernetes', 'docker', 'aws', 'azure', 'gcp', 'firebase', 'supabase',
  'graphql', 'mongodb', 'postgresql', 'postgres', 'mysql', 'redis',
  'flutter', 'swift', 'kotlin', 'angular', 'vue', 'svelte', 'laravel',
  'django', 'rails', 'blockchain', 'web3', 'solidity', 'machine learning',
  'tensorflow', 'pytorch', 'mvp checkout', 'checkout flow',
];

// Alias patterns so paraphrases of a missing skill are still caught.
const SKILL_ALIASES: Record<string, RegExp> = {
  'rest': /\brest(ful)?\b|\bapi integrations?\b|\bnetwork(ing)? (layer|calls?|requests?)\b/i,
  'push notification': /\bpush notifications?\b/i,
  'state management': /\bstate management\b|\bstate handling\b|\basynchronous state\b|\boffline (resilience|sync|support|handling)\b|\bsync conflicts?\b/i,
  'error handling': /\berror handling\b|\berror states?\b/i,
  'secure payment': /\bsecure payments?\b|\bpayment security\b|\bsecure checkout\b/i,
  'payment': /\bsecure payments?\b|\bpayment (flows?|security|integration)\b/i,
  'deployment': /\bdeployment\b|\bdeploy(ing|ed|s)?\b|\bapp store (release|submission)\b/i,
  'security': /\bsecurity edge cases\b|\bsecure\b[^.]*\b(handling|flows?|notifications?)\b/i,
};

export interface ProposalGuardContext {
  jobText: string;
  profileSkills?: string[];
  missingSkills?: string[];
}

export interface SanitizedProposal {
  text: string;
  removedClaims: string[];
}

/** Grounding score after guard removals: never 100 with removed claims. */
export function groundingPenalty(score: number, removedClaims: string[]): number {
  if (!removedClaims.length) return score;
  return Math.max(20, Math.min(score, 100 - removedClaims.length * 15));
}

function mentions(text: string, term: string): boolean {
  return text.toLowerCase().includes(term.toLowerCase());
}

function skillPattern(skill: string): RegExp | null {
  const core = skill.toLowerCase()
    .replace(/\b(apis?|experience|development|flows?|skills?)\b/g, '')
    .replace(/\s+/g, ' ').trim();
  if (!core) return null;
  for (const [alias, pattern] of Object.entries(SKILL_ALIASES)) {
    if (core.includes(alias) || alias.includes(core)) return pattern;
  }
  const escaped = core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${escaped}\\b`, 'i');
}

// Capability framing: first person, gerunds, or process claims. Questions to
// the client and honest negations are not claims.
function isCapabilityClaim(sentence: string): boolean {
  const s = sentence.trim();
  if (s.endsWith('?')) return false;
  if (/\b(i (do not|don't|cannot|can't|have not|haven't)|not (my|in my)|no experience)\b/i.test(s)) return false;
  return /\b(i|my|we|our)\b/i.test(s)
    || /\b(structuring|handling|integrating|building|implementing|managing|delivering|designing|developing|shipping)\b/i.test(s)
    || /\b(experience|expert|expertise|speciali[sz]e|proficient|skilled)\b/i.test(s)
    || /\b(standard process|part of my|approach includes|focus on)\b/i.test(s);
}

export function sanitizeProposalDetailed(text: string, ctx: ProposalGuardContext): SanitizedProposal {
  const job = ctx.jobText || '';
  const profile = (ctx.profileSkills || []).join(', ');
  const missingPatterns = (ctx.missingSkills || [])
    .filter(Boolean)
    .filter((s) => !mentions(profile, s.replace(/\b(apis?|experience|development)\b/gi, '').trim()))
    .map(skillPattern)
    .filter((p): p is RegExp => p !== null);

  const sentences = (text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const removedClaims: string[] = [];
  const kept = sentences.filter((s) => {
    const lower = s.toLowerCase();
    const reject = () => { removedClaims.push(s); return false; };
    // Meta sentences about the proposal itself never reach the client.
    if (/^(this proposal|in this proposal|my proposal|as an ai|i am writing to (apply|express)|i would like to apply for this)/i.test(s)) return reject();
    for (const tech of GUARDED_TECH) {
      if (mentions(lower, tech) && !mentions(job, tech) && !mentions(profile, tech)) return reject();
    }
    // Any capability claim for a skill not verified in the profile.
    if (isCapabilityClaim(s) && missingPatterns.some((p) => p.test(s))) return reject();
    // Generic state/offline competence claims need a verified state skill,
    // even when the job never named it (UNKNOWN is not verified).
    if (isCapabilityClaim(s)
      && /\basynchronous state\b|\boffline (resilience|sync|support|handling)\b|\bsync conflicts?\b/i.test(s)
      && !/state|offline|sync/i.test(profile)) return reject();
    // Availability, explicit or implicit — the user's to state, never AI's.
    if (/\b(start|begin|available|join|chat|call|meet|discuss)\b[^.]*\b(immediately|right away|today|tomorrow|this week|next week)\b/.test(lower)) return reject();
    if (/\bi am available\b|\bi'm available\b|\bmy availability\b/.test(lower)) return reject();
    // Timeline-delivery promises.
    if (/\b(deliver|finish|complete|ship|done)\b[^.]*\b(within|in|by)\b[^.]*\b(\d+\s*-?\s*(week|day|month)|your timeline|the timeline|deadline)\b/.test(lower)) return reject();
    if (/\bwithin your\b[^.]*\btimeline\b/.test(lower)) return reject();
    // Week-by-week plans invent a schedule.
    if (/\bweek\s*\d+(\s*[-–]\s*\d+)?\s*[:\-]/i.test(s)) return reject();
    // Invented past work.
    if (/\bi (built|shipped|delivered|developed) (similar|a|an|the)\b/.test(lower) && !mentions(profile, 'similar')) return reject();
    return true;
  });

  let body = kept.join(' ').trim();
  // One sign-off only: AI drafts often repeat Best regards / [Your name]
  // (and the similar-apps placeholder). Strip every copy here; the single
  // uniform sign-off is added at the end below.
  body = body
    .replace(/\b(best|kind)\s+regards,?\s*(\[(your\s+)?name\])?/gi, ' ')
    .replace(/\b(thanks|thank you|sincerely|regards|cheers),?\s+\[(your\s+)?name\]/gi, ' ')
    .replace(/\[(your\s+)?name\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let addSeen = false;
  body = body.replace(/\[add[^\]]*\]/gi, (m) => {
    if (addSeen) return '';
    addSeen = true;
    return m;
  }).replace(/\s+/g, ' ').trim();
  // Cover job specifics the draft ignored (charts/a11y/tests/timeline).
  const specifics: string[] = [];
  if (/chart|graph|kpi|dashboard/i.test(job) && !/chart|kpi/i.test(body)) specifics.push('the charts and KPI views');
  if (/accessib|wcag|a11y/i.test(job) && !/accessib|wcag/i.test(body)) specifics.push('accessibility');
  if (/\btests?\b|testing/i.test(job) && !/\btests?\b|testing/i.test(body)) specifics.push('automated tests for the key flows');
  if (specifics.length) body += `${body ? ' ' : ''}I would cover ${specifics.join(', ')} as part of the build.`;
  if (/\d+\s*(weeks?|days?)|timeline/i.test(job) && !/timeline|milestone/i.test(body)) {
    body += ' Happy to agree clear milestones against your timeline before starting.';
  }
  if (!body) {
    const skills = (ctx.profileSkills || []).slice(0, 3).join(', ');
    body = skills
      ? `I work with ${skills} and can help with this project. Happy to discuss the details and confirm the approach before starting.`
      : 'I can help with this project. Happy to discuss the details and confirm the approach before starting.';
  }
  // Strip an inline greeting/sign-off so formatting below is uniform.
  body = body.replace(/^(hi|hello)( there)?[,!]?\s+/i, '').replace(/\s*(best|kind) regards,?\s*(\[your name\])?$/i, '').trim();
  if (body && !/[.!?]$/.test(body)) body += '.';

  const asksExamples = /\b(share|send|show|provide)\b[^.]*\b(similar|examples?|portfolio|past work|apps? you)/i.test(job)
    || /\b\d+\s+similar\b/i.test(job);
  const countMatch = job.match(/(\d+)\s+similar/i);
  const placeholder = asksExamples && !body.includes('[add')
    ? `\n\n[add ${countMatch ? countMatch[1] : '2'} similar apps you built — links or short descriptions]`
    : '';

  return {
    text: `Hi there,\n\n${body}${placeholder}\n\nBest regards,\n[Your name]`,
    removedClaims,
  };
}

export function sanitizeProposal(text: string, ctx: ProposalGuardContext): string {
  return sanitizeProposalDetailed(text, ctx).text;
}
