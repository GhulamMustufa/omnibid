/**
 * OmniBid brand for Clerk sign-in/register/account boxes.
 *
 * Root cause of white-on-white (29 December 2026): site defaults to dark
 * (white page text), but this appearance was fixed light — white card —
 * and used old Clerk variable names (colorText, colorInputText) that
 * Clerk v7 renamed (colorForeground, colorInputForeground). Labels that
 * had no element class inherited the page's white text on the white card.
 *
 * Fix: one appearance per theme, new + old variable names, and an
 * explicit readable colour for every text element Clerk renders.
 */
export type ClerkTheme = 'light' | 'dark';

const palettes = {
  light: {
    bg: '#ffffff', fg: '#0f172a', muted: '#475569', inputBg: '#ffffff',
    border: '#cbd5e1', primary: '#132f52', primaryFg: '#ffffff',
    card: 'bg-white border-slate-300 shadow-slate-200/70',
    title: 'text-slate-900', sub: 'text-slate-600', label: 'text-slate-900',
    input: 'bg-white text-slate-900 border-slate-300 placeholder:text-slate-400 focus:border-[#132f52]',
    social: 'bg-white border-slate-300 hover:bg-slate-50',
    socialText: 'text-slate-900', divider: 'bg-slate-300', dividerText: 'text-slate-500',
    footerText: 'text-slate-600', link: 'text-[#132f52]',
    popover: 'bg-white border-slate-200', popoverText: 'text-slate-900',
    popoverMuted: 'text-slate-500', hover: 'hover:bg-slate-100',
  },
  dark: {
    bg: '#0f172a', fg: '#f1f5f9', muted: '#94a3b8', inputBg: '#020617',
    border: '#334155', primary: '#f8fafc', primaryFg: '#0f172a',
    card: 'bg-slate-900 border-slate-700 shadow-black/50',
    title: 'text-slate-50', sub: 'text-slate-400', label: 'text-slate-100',
    input: 'bg-slate-950 text-slate-100 border-slate-700 placeholder:text-slate-500 focus:border-amber-400',
    social: 'bg-slate-900 border-slate-700 hover:bg-slate-800',
    socialText: 'text-slate-100', divider: 'bg-slate-700', dividerText: 'text-slate-400',
    footerText: 'text-slate-400', link: 'text-amber-300',
    popover: 'bg-slate-900 border-slate-700', popoverText: 'text-slate-100',
    popoverMuted: 'text-slate-400', hover: 'hover:bg-slate-800',
  },
} as const;

export function getClerkAppearance(theme: ClerkTheme) {
  const p = palettes[theme];
  return {
    variables: {
      colorPrimary: p.primary,
      colorPrimaryForeground: p.primaryFg,
      colorTextOnPrimaryBackground: p.primaryFg,
      colorForeground: p.fg,
      colorText: p.fg,
      colorMutedForeground: p.muted,
      colorTextSecondary: p.muted,
      colorBackground: p.bg,
      colorInput: p.inputBg,
      colorInputBackground: p.inputBg,
      colorInputForeground: p.fg,
      colorInputText: p.fg,
      colorBorder: p.border,
      colorNeutral: theme === 'dark' ? '#f1f5f9' : '#0f172a',
      colorDanger: theme === 'dark' ? '#fda4af' : '#be123c',
      colorSuccess: theme === 'dark' ? '#6ee7b7' : '#047857',
      colorWarning: theme === 'dark' ? '#fcd34d' : '#b45309',
      colorRing: '#f5b301',
      borderRadius: '0.75rem',
      fontFamily: 'inherit',
    },
    elements: {
      card: `rounded-2xl border shadow-xl ${p.card}`,
      headerTitle: `${p.title} font-black`,
      headerSubtitle: p.sub,
      formFieldLabel: `${p.label} font-semibold`,
      formFieldInput: `rounded-xl ${p.input}`,
      formFieldInputShowPasswordButton: p.sub,
      formFieldErrorText: theme === 'dark' ? 'text-rose-300' : 'text-rose-700',
      formFieldSuccessText: theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700',
      formFieldHintText: p.sub,
      formButtonPrimary: 'btn-main font-bold min-h-[44px] shadow-none',
      socialButtonsBlockButton: `rounded-xl min-h-[44px] ${p.social}`,
      socialButtonsBlockButtonText: `${p.socialText} font-semibold`,
      dividerLine: p.divider,
      dividerText: p.dividerText,
      footer: p.footerText,
      footerActionText: p.footerText,
      footerActionLink: `${p.link} font-bold underline decoration-amber-400 decoration-2`,
      formResendCodeLink: `${p.link} font-bold`,
      otpCodeFieldInput: `rounded-xl ${p.input}`,
      identityPreviewText: p.label,
      identityPreviewEditButton: p.link,
      alertText: p.label,
      formFieldAction: `${p.link} font-semibold`,
      // Account panel (UserButton popover + profile modal)
      userButtonPopoverCard: `rounded-2xl border shadow-xl ${p.popover}`,
      userButtonPopoverActionButton: `${p.popoverText} ${p.hover}`,
      userButtonPopoverActionButtonText: p.popoverText,
      userButtonPopoverFooter: p.popoverMuted,
      userPreviewMainIdentifier: `${p.popoverText} font-bold`,
      userPreviewSecondaryIdentifier: p.popoverMuted,
      navbarButton: `${p.popoverText} ${p.hover}`,
      profileSectionTitleText: `${p.popoverText} font-bold`,
      profileSectionContent: p.popoverText,
      formFieldLabelRow: p.label,
      badge: theme === 'dark' ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700',
    },
  };
}

/** Back-compat default (dark is the site default theme). */
export const clerkAppearance = getClerkAppearance('dark');
