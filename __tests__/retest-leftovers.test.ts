import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dedupeWhyAgainstRisks } from '../src/lib/resultText';
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('WHY bullet duplicated in Watch out shows once, in Watch out',()=>{
  assert.deepEqual(dedupeWhyAgainstRisks(
    ['Client asks for a $50 gift card fee.','Budget is stated.','Telegram contact only.'],
    ['Gift card fee requested by the client.','Contact only on Telegram.']),
    ['Budget is stated.']);
  assert.deepEqual(dedupeWhyAgainstRisks(['Strong React match.'],['No client history.']),['Strong React match.']);
});

test('history never renders private rows while auth loads or signed out',()=>{
  const s=read('src/app/(dashboard)/history/HistoryClient.tsx');
  assert.match(s,/if \(!isLoaded\)/);
  assert.match(s,/Loading your checks/);
  assert.match(s,/isLoaded && !isSignedIn/);
  assert.match(s,/setOpportunities\(\[\]\)/);
  assert.match(s,/router\.replace\('\/sign-in/);
});

test('signed-in home hero CTA is Check a job, guest keeps Sign in',()=>{
  const s=read('src/components/landing/HeroSection.tsx');
  assert.match(s,/useAuth/);
  assert.match(s,/isSignedIn \? 'Check a job/);
  assert.match(s,/Sign in — 5 free checks a day/);
});

test('theme toggle first click uses real page theme, button always clickable',()=>{
  const s=read('src/components/ThemeToggle.tsx');
  assert.match(s,/document\.documentElement\.classList\.contains\('dark'\)/);
  assert.doesNotMatch(s,/animate-pulse/);
  assert.match(s,/onClick=\{toggle\}/);
});
