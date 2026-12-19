import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { profileCompleteness } from '../src/lib/profileCompleteness';
import robots from '../src/app/robots';

test('profile completeness: empty, partial, complete, min=0 unset', () => {
  assert.equal(profileCompleteness(null).percent, 0);
  const partial = profileCompleteness({ primarySkills: ['React'], minProjectBudget: 0 });
  assert.ok(partial.percent > 0 && partial.percent < 100);
  assert.ok(partial.missing.some((m) => m.includes('minimum pay')));
  const full = profileCompleteness({
    primarySkills: ['React', 'TypeScript'],
    minProjectBudget: 1000,
    excludedTechnologies: ['WordPress'],
    headline: 'Senior engineer',
    experienceYears: 6,
  });
  assert.equal(full.percent, 100);
  assert.equal(full.missing.length, 0);
});

test('llms.txt exists with honest limits', () => {
  assert.ok(existsSync('public/llms.txt'));
  const txt = readFileSync('public/llms.txt', 'utf8');
  assert.match(txt, /freelance job checker/i);
  assert.match(txt, /5 free checks a day/i);
  assert.match(txt, /not.*omnibid\.com|different/i);
});

test('robots explicitly allows AI crawlers on public pages only', () => {
  const r: any = robots();
  const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
  for (const agent of ['GPTBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'Bingbot']) {
    const rule = rules.find((x: any) => x.userAgent === agent);
    assert.ok(rule, `missing ${agent}`);
    assert.ok(JSON.stringify(rule.disallow).includes('/api/'));
  }
});

test('stale copy: discovery pages state 5 free checks a day', () => {
  for (const f of ['src/app/freelance-job-checker/page.tsx', 'src/app/upwork-scam-job-checker/page.tsx', 'src/app/freelance-job-red-flags/page.tsx']) {
    assert.match(readFileSync(f, 'utf8'), /5 free checks a day/, f);
  }
});

test('mobile: no fixed 3-col squeeze, page cannot overflow sideways', () => {
  const analyzer = readFileSync('src/app/(dashboard)/analyzer/page.tsx', 'utf8');
  assert.doesNotMatch(analyzer, /"grid grid-cols-3 gap-2"/);
  const css = readFileSync('src/app/globals.css', 'utf8');
  assert.match(css, /overflow-x:\s*clip/);
  const nav = readFileSync('src/components/landing/LandingNav.tsx', 'utf8');
  assert.match(nav, /min-h-\[44px\]/);
});
