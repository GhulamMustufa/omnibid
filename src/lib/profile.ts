// Pure helpers for profile plumbing. Kept separate so they can be unit-tested
// without a database.
//
// The bug these fix: the Profile form edits `primarySkills`, but the analyzer
// read the legacy `skills` field, and saving a partial form wiped every field
// that was not in the payload. Now: primarySkills is the source of truth,
// `skills` is kept in sync with it, and missing fields keep their old values.

export function parseList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function listToString(value: unknown): string {
  return parseList(value).join(', ');
}

/** Skills the analyzer should use: what the user typed as primary skills. */
export function resolveSkills(primarySkills: unknown, legacySkills: unknown): string[] {
  const primary = parseList(primarySkills);
  return primary.length > 0 ? primary : parseList(legacySkills);
}

type ProfileRecord = Record<string, unknown> | null | undefined;

const LIST_FIELDS = [
  'skills',
  'primarySkills',
  'preferredTechnologies',
  'excludedTechnologies',
  'preferredProjectTypes',
  'preferredIndustries',
] as const;

const TEXT_FIELDS = ['name', 'headline', 'bio', 'location', 'availability'] as const;

export type MergedProfileData = {
  name: string;
  headline: string;
  bio: string;
  location: string;
  availability: string;
  skills: string;
  primarySkills: string;
  preferredTechnologies: string;
  excludedTechnologies: string;
  preferredProjectTypes: string;
  preferredIndustries: string;
  experienceYears: number;
  targetHourlyRate: number | null;
  minProjectBudget: number | null;
};

/**
 * Merge a save payload into the existing profile.
 * Only fields present in the payload change; everything else is preserved.
 */
export function mergeProfileData(
  existing: ProfileRecord,
  data: Record<string, unknown>
): MergedProfileData {
  const has = (key: string) => key in data && data[key] !== undefined;
  const merged = {} as MergedProfileData;

  for (const field of TEXT_FIELDS) {
    merged[field] = has(field) ? String(data[field] ?? '') : String(existing?.[field] ?? '');
  }
  if (!merged.name) merged.name = 'Senior Freelancer';

  for (const field of LIST_FIELDS) {
    merged[field] = has(field) ? listToString(data[field]) : listToString(existing?.[field]);
  }

  // Keep legacy `skills` in sync with `primarySkills` (and vice versa) so
  // every reader — analyzer, pipeline, prompts — sees the same skills.
  if (has('primarySkills')) {
    merged.skills = merged.primarySkills;
  } else if (has('skills') && !merged.primarySkills) {
    merged.primarySkills = merged.skills;
  }

  merged.experienceYears = has('experienceYears')
    ? Number(data.experienceYears) || 0
    : Number(existing?.experienceYears ?? 5);

  for (const field of ['targetHourlyRate', 'minProjectBudget'] as const) {
    if (has(field)) {
      merged[field] = data[field] === null || data[field] === '' ? null : Number(data[field]);
    } else {
      merged[field] =
        existing?.[field] === null || existing?.[field] === undefined
          ? null
          : Number(existing[field]);
    }
  }

  return merged;
}
