import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mergeProfileData, parseList, resolveSkills } from '../src/lib/profile';

describe('profile plumbing', () => {
  it('analyzer skills come from primarySkills, not the legacy field', () => {
    assert.deepStrictEqual(resolveSkills(['React', 'TypeScript'], []), ['React', 'TypeScript']);
    assert.deepStrictEqual(resolveSkills('React, TypeScript', 'PHP'), ['React', 'TypeScript']);
    assert.deepStrictEqual(resolveSkills([], ['Node.js']), ['Node.js']);
  });

  it('saving primarySkills syncs legacy skills', () => {
    const merged = mergeProfileData(
      { skills: '', primarySkills: '', preferredTechnologies: 'Next.js' },
      { primarySkills: ['React', 'TypeScript'] }
    );
    assert.strictEqual(merged.primarySkills, 'React, TypeScript');
    assert.strictEqual(merged.skills, 'React, TypeScript');
  });

  it('partial save does not wipe fields missing from the payload', () => {
    const existing = {
      name: 'Ghulam',
      headline: 'Senior Engineer',
      bio: 'Bio',
      skills: 'React',
      primarySkills: 'React',
      preferredTechnologies: 'Next.js',
      excludedTechnologies: 'PHP',
      preferredProjectTypes: 'SaaS',
      preferredIndustries: 'Fintech',
      location: 'Kuala Lumpur',
      availability: 'Immediate',
      experienceYears: 5,
      targetHourlyRate: 75,
      minProjectBudget: 1000,
    };
    // 60-second setup payload: only 3 fields.
    const merged = mergeProfileData(existing, {
      primarySkills: ['React Native'],
      minProjectBudget: 500,
      excludedTechnologies: ['WordPress'],
    });
    assert.strictEqual(merged.name, 'Ghulam');
    assert.strictEqual(merged.headline, 'Senior Engineer');
    assert.strictEqual(merged.preferredTechnologies, 'Next.js');
    assert.strictEqual(merged.location, 'Kuala Lumpur');
    assert.strictEqual(merged.availability, 'Immediate');
    assert.strictEqual(merged.targetHourlyRate, 75);
    assert.strictEqual(merged.minProjectBudget, 500);
    assert.strictEqual(merged.skills, 'React Native');
  });

  it('new profile from setup-only payload gets safe defaults', () => {
    const merged = mergeProfileData(null, { primarySkills: 'React', minProjectBudget: 500 });
    assert.strictEqual(merged.skills, 'React');
    assert.strictEqual(merged.minProjectBudget, 500);
    assert.strictEqual(merged.targetHourlyRate, null);
  });

  it('parseList handles arrays, strings and junk', () => {
    assert.deepStrictEqual(parseList([' React ', '', 'Node']), ['React', 'Node']);
    assert.deepStrictEqual(parseList('React, Node'), ['React', 'Node']);
    assert.deepStrictEqual(parseList(undefined), []);
  });
});
