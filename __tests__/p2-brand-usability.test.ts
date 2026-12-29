import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = (p: string) => readFileSync(p, 'utf8');

test('P2-6 sign-in box uses navy brand appearance', () => {
  const a = read('src/lib/clerkAppearance.ts');
  assert.match(a, /primary: '#132f52'/); // light theme navy; dark theme follows btn-main
  assert.match(a, /formButtonPrimary/);
  assert.match(a, /card:/);
  // Appearance now comes from theme-aware provider in layout, so auth
  // pages must NOT force a fixed appearance.
  assert.match(read('src/app/layout.tsx'), /ClerkThemeProvider/);
  assert.match(read('src/components/ClerkThemeProvider.tsx'), /getClerkAppearance/);
});

test('P2-7 404 page has logo, easy words, Go to home', () => {
  assert.ok(existsSync('src/app/not-found.tsx'));
  const s = read('src/app/not-found.tsx');
  assert.match(s, /Logo/); assert.match(s, /Go to home/);
  assert.match(s, /could not find|not found/i); assert.match(s, /btn-main/);
});

test('P2-8 privacy and terms have top bar and footer', () => {
  for (const f of ['src/app/privacy/page.tsx','src/app/terms/page.tsx']) {
    const s = read(f);
    assert.match(s, /LandingNav/, f); assert.match(s, /LandingFooter/, f);
  }
});

test('P2-9 evals filter chips wrap, not cut off', () => {
  const s = read('src/app/(dashboard)/evals/EvalsClient.tsx');
  assert.match(s, /flex flex-wrap items-center gap-1\.5/);
  assert.doesNotMatch(s, /overflow-x-auto pb-2 scrollbar-thin/);
});

test('P2-10 footer and icon tap targets at least 44', () => {
  assert.match(read('src/components/landing/LandingFooter.tsx'), /min-h-\[44px\]/);
  assert.match(read('src/components/ThemeToggle.tsx'), /w-11 h-11|min-h-\[44px\]/);
  assert.match(read('src/components/Navigation.tsx'), /navItemClass[\s\S]*?min-h-\[44px\]/);
});

test('P2-11 guest pasted text survives refresh via session draft', () => {
  const s = read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(s, /omnibid_guest_draft/);
  assert.match(s, /sessionStorage\.setItem\('omnibid_guest_draft'/);
  assert.match(s, /sessionStorage\.getItem\('omnibid_guest_draft'\)/);
});

test('P2-12 verdict words use darker text on light tint', () => {
  const s = read('src/components/landing/DecisionBadges.tsx');
  assert.match(s, /text-emerald-800/); assert.match(s, /text-amber-900/); assert.match(s, /text-rose-800/);
  assert.match(s, /APPLY/); assert.match(s, /MAYBE/); assert.match(s, /SKIP/);
});

test('P2-13 cards have stronger border and white surface', () => {
  const css = read('src/app/globals.css');
  assert.match(css, /\.surface-card\s*\{/);
  assert.match(css, /border:\s*1px solid #cbd5e1/);
  assert.match(read('src/components/landing/DecisionBadges.tsx'), /surface-card/);
});
