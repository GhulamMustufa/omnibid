'use client';

import { ClerkProvider } from '@clerk/nextjs';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { getClerkAppearance } from '@/lib/clerkAppearance';

/**
 * Clerk box follows the site theme. Site default is dark, so start dark
 * and switch once next-themes reports the saved choice — no white flash
 * card with white text.
 */
export function ClerkThemeProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const theme = mounted && resolvedTheme === 'light' ? 'light' : 'dark';
  return (
    <ClerkProvider
      appearance={getClerkAppearance(theme)}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
