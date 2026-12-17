// Deterministic proposal guardrails: the AI draft must not invent tech,
// availability, timelines, or past work. Sentences that break a rule are
// removed; missing proof becomes a placeholder the user fills in.

// Technologies that must appear in the job or profile before a proposal may
// claim them. Not exhaustive — covers common invented-stack claims.
const GUARDED_TECH = [
  'stripe', 'paypal', 'razorpay', 'multi-gateway', 'payment gateway',
  'kubernetes', 'docker', 'aws', 'azure', 'gcp', 'firebase', 'supabase',
  'graphql', 'mongodb', 'postgresql', 'postgres', 'mysql', 'redis',
  'flutter', 'swift', 'kotlin', 'angular', 'vue', 'svelte', 'laravel',
  'django', 'rails', 'blockchain', 'web3', 'solidity', 'machine learning',
  'tensorflow', 'pytorch', 'mvp checkout', 'checkout flow',
];

export interface ProposalGuardContext {
  jobText: string;
  profileSkills?: string[];
  missingSkills?: string[];
}

function mentions(text: string, term: string): boolean {
  return text.toLowerCase().includes(term.toLowerCase());
}

export function sanitizeProposal(text: string, ctx: ProposalGuardContext): string {
  const job = ctx.jobText || '';
  const profile = (ctx.profileSkills || []).join(', ');
  const missing = (ctx.missingSkills || []).filter(Boolean);

  const sentences = (text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const kept = sentences.filter((s) => {
    const lower = s.toLowerCase();
    // Invented tech: guarded term in neither job nor profile.
    for (const tech of GUARDED_TECH) {
      if (mentions(lower, tech) && !mentions(job, tech) && !mentions(profile, tech)) return false;
    }
    // Experience claim for a skill the fit check says is missing.
    for (const skill of missing) {
      const core = skill.toLowerCase().replace(/\b(apis?|experience|development)\b/g, '').trim();
      if (core && lower.includes(core) && /\b(experience|expert|built|integrated|shipped|years)\b/.test(lower)) return false;
    }
    // Availability claims are the user's to make, never the AI's.
    if (/\b(start|begin|available|join)\b[^.]*\b(immediately|right away|today|tomorrow|this week)\b/.test(lower)) return false;
    if (/\bi am available\b|\bi'm available\b/.test(lower)) return false;
    // Week-by-week plans invent a schedule; timeline comes from the job.
    if (/\bweek\s*\d+(\s*[-–]\s*\d+)?\s*[:\-]/i.test(s)) return false;
    // Invented past work.
    if (/\bi (built|shipped|delivered|developed) (similar|a|an|the)\b/.test(lower) && !mentions(profile, 'similar')) return false;
    return true;
  });

  let body = kept.join(' ').trim();
  if (!body) {
    const skills = (ctx.profileSkills || []).slice(0, 3).join(', ');
    body = skills
      ? `I work with ${skills} and can help with this project. Happy to discuss the details and confirm the approach before starting.`
      : 'I can help with this project. Happy to discuss the details and confirm the approach before starting.';
  }

  // Client asked for examples: placeholder, never invented proof.
  const asksExamples = /\b(share|send|show|provide)\b[^.]*\b(similar|examples?|portfolio|past work|apps? you)/i.test(job)
    || /\b\d+\s+similar\b/i.test(job);
  const countMatch = job.match(/(\d+)\s+similar/i);
  const placeholder = asksExamples && !body.includes('[add')
    ? `\n\n[add ${countMatch ? countMatch[1] : '2'} similar apps you built — links or short descriptions]`
    : '';

  const greeting = /^hi\b|^hello\b/i.test(body) ? '' : 'Hi there,\n\n';
  const signOff = /best regards|kind regards|thanks,|thank you,/i.test(body)
    ? ''
    : '\n\nBest regards,\n[Your name]';

  return `${greeting}${body}${placeholder}${signOff}`;
}
