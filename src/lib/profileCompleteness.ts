// How complete a freelancer profile is, in easy words for the UI.
// A good profile gives a relevant answer: skills, minimum pay and
// jobs-you-never-want are what the check judges a job against.
import { parseList } from './profile';

export interface ProfileCompleteness {
  percent: number;
  missing: string[];
}

export function profileCompleteness(profile: Record<string, unknown> | null | undefined): ProfileCompleteness {
  if (!profile || profile.isDefault) return { percent: 0, missing: ['your main skills', 'your minimum pay', 'jobs you never want'] };
  let percent = 0;
  const missing: string[] = [];

  const skills = parseList(profile.primarySkills).length ? parseList(profile.primarySkills) : parseList(profile.skills);
  if (skills.length >= 2) percent += 40;
  else if (skills.length === 1) { percent += 25; missing.push('a few more skills'); }
  else missing.push('your main skills');

  const minPay = Number(profile.minProjectBudget ?? 0);
  if (minPay > 0) percent += 30;
  else missing.push('your minimum pay');

  if (parseList(profile.excludedTechnologies).length > 0) percent += 15;
  else missing.push('jobs you never want');

  if (String(profile.headline ?? '').trim() && Number(profile.experienceYears ?? 0) > 0) percent += 15;
  else missing.push('your headline and years of experience');

  return { percent: Math.min(100, percent), missing };
}

export function profileNudgeText(profile: Record<string, unknown> | null | undefined): string | null {
  const { percent, missing } = profileCompleteness(profile);
  if (percent >= 100) return null;
  return `Your profile is ${percent}% complete. Add ${missing.slice(0, 2).join(' and ')} for a more accurate answer.`;
}
