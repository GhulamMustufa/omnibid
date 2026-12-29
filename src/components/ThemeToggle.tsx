'use client';
import * as React from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => { setMounted(true); }, []);
  // Real page theme first: on first click resolvedTheme can still be
  // empty while the page is already dark, so the old toggle set dark
  // again and nothing visibly changed.
  const pageIsDark = () => document.documentElement.classList.contains('dark');
  const isDark = mounted ? (resolvedTheme ? resolvedTheme === 'dark' : pageIsDark()) : true;
  const toggle = () => setTheme(pageIsDark() ? 'light' : 'dark');
  return (
    <button type="button" onClick={toggle}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className="relative flex items-center justify-center w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-warning dark:hover:text-warning transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-warning/50"
      title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}>
      {isDark ? <Sun className="h-4 w-4 text-warning" /> : <Moon className="h-4 w-4 text-slate-700" />}
    </button>
  );
}
