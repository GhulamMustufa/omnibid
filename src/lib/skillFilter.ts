// Drop non-skill nouns the extractor sometimes lists as skills
// ("Fintech App", "Payment Screens") — they inflate required-skill counts.
const NON_SKILL_SUFFIX = /\b(app|apps|screens?|dashboard|website|portal|platform|system|product|mvp|features?|development|solutions?|services?)$/i;
const KNOWN_TECH = /^(react|next\.?js|node\.?js|typescript|javascript|python|postgres|mysql|mongodb|redis|docker|kubernetes|aws|gcp|azure|graphql|rest|api|apis|firebase|supabase|prisma|tailwind|vue|angular|svelte|flutter|swift|kotlin|java|go|rust|php|laravel|django|rails|expo|redux|jest|vitest|playwright|stripe|openai|gemini|llm|rag)/i;

export function filterNonSkills(skills: string[] | undefined | null): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of skills || []) {
    const skill = (raw || '').trim();
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (seen.has(key)) continue;
    // Multi-word phrases ending in a product noun are deliverables, not skills,
    // unless they start with a known technology ("React Native" stays).
    if (NON_SKILL_SUFFIX.test(skill) && !KNOWN_TECH.test(skill)) continue;
    if (/^(fintech|healthcare|e-?commerce|banking|insurance|education|travel|logistics)$/i.test(skill)) continue;
    seen.add(key);
    out.push(skill);
  }
  return out;
}
