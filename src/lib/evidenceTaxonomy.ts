// One evidence status per skill/claim. A skill must never be INFERRED and
// CONTRADICTED at the same time. Profile silence is UNKNOWN, not a
// contradiction — only an explicitly excluded technology contradicts.

import type { StructuredEvidenceItem } from '../domain/models';

export interface TaxonomyInput {
  positiveMatches?: string[];
  hiddenRequirements?: string[];
  unknowns?: string[];
  missingRequirements?: string[];
  excludedTechnologies?: string[];
}

function key(claim: string): string {
  return claim.toLowerCase().replace(/[^a-z0-9+#. ]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b(apis?|experience|development|skills?)\b/g, '').replace(/\s+/g, ' ').trim();
}

function matchesExcluded(claim: string, excluded: string[]): boolean {
  const k = key(claim);
  return excluded.some((e) => {
    const ek = key(e);
    return ek.length > 0 && (k === ek || k.includes(ek) || ek.includes(k));
  });
}

export function buildEvidenceTaxonomy(input: TaxonomyInput): StructuredEvidenceItem[] {
  const excluded = input.excludedTechnologies || [];
  const byKey = new Map<string, StructuredEvidenceItem>();
  // Priority: CONTRADICTED > UNKNOWN(missing) > VERIFIED > INFERRED.
  // Insert weakest first so stronger states overwrite the same skill.
  const put = (item: StructuredEvidenceItem) => byKey.set(key(item.claim) || item.claim.toLowerCase(), item);

  for (const claim of input.hiddenRequirements || []) {
    put({ claim, state: 'INFERRED', notes: 'Inferred from stack dependencies and architecture' });
  }
  for (const claim of input.positiveMatches || []) {
    put({ claim, state: 'VERIFIED', source: 'Profile Skills & Past Projects' });
  }
  for (const claim of input.unknowns || []) {
    put({ claim, state: 'UNKNOWN', notes: 'Variable unstated or unverified in job description' });
  }
  for (const claim of input.missingRequirements || []) {
    if (matchesExcluded(claim, excluded)) {
      put({ claim, state: 'CONTRADICTED', notes: 'On your excluded technologies list' });
    } else {
      // Not in profile = unknown, not contradicted. Silence proves nothing.
      put({ claim, state: 'UNKNOWN', notes: 'Not listed in your profile, so unverified — not a proven gap' });
    }
  }
  return [...byKey.values()];
}
