import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const allSrc = () => {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx|ts)$/.test(e.name)) out.push(fs.readFileSync(p, 'utf8'));
    }
  };
  walk(path.join(root, 'src'));
  return out.join('\n');
};

test('no Opportunity Intelligence / Benchmarks jargon', () => {
  const src = allSrc();
  assert.ok(!src.includes('Opportunity Intelligence'));
  assert.ok(!src.includes('AI Benchmarks'));
  assert.ok(src.includes('Freelance Job Checker'));
  assert.ok(src.includes('Check a job'));
  assert.ok(src.includes('Test results'));
});

test('evals numbers render on server, not Loading/0', () => {
  const page = read('src/app/(dashboard)/evals/page.tsx');
  assert.ok(!page.includes('Loading benchmark'));
  assert.ok(!page.includes("fetch('/api/evals')"));
  assert.ok(page.includes('getEvalData'));
});

test('guest sample button + optional details + minimum pay example', () => {
  const page = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.ok(page.includes('See sample (sign in for your job)'));
  assert.ok(page.includes('Add details (optional)'));
  assert.ok(/Lowest pay you accept for one job/.test(page));
});

test('no EV codes, dealbreakers wording, scope creep', () => {
  const src = allSrc();
  assert.ok(!/EV-00\d/.test(read('src/components/landing/HeroSection.tsx') + read('src/components/landing/ProposalSection.tsx')));
  assert.ok(!src.toLowerCase().includes('dealbreaker'));
  assert.ok(!src.toLowerCase().includes('scope creep'));
});
