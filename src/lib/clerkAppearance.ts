// OmniBid brand for Clerk sign-in box: navy main, amber accent, same card style.
export const clerkAppearance = {
  variables: {
    colorPrimary: '#132f52',
    colorText: '#0f172a',
    colorTextSecondary: '#475569',
    colorBackground: '#ffffff',
    colorInputBackground: '#ffffff',
    colorInputText: '#0f172a',
    borderRadius: '0.75rem',
    fontFamily: 'inherit',
  },
  elements: {
    card: 'rounded-2xl border border-slate-300 shadow-xl shadow-slate-200/70',
    headerTitle: 'text-slate-900 font-black',
    headerSubtitle: 'text-slate-600',
    formButtonPrimary: 'btn-main font-bold min-h-[44px] shadow-none hover:bg-[#0d2440]',
    formFieldInput: 'rounded-xl border-slate-300 focus:border-[#132f52]',
    footerActionLink: 'text-[#132f52] font-bold underline decoration-amber-400 decoration-2',
    socialButtonsBlockButton: 'rounded-xl border-slate-300 min-h-[44px]',
    dividerLine: 'bg-slate-300',
    dividerText: 'text-slate-500',
  },
} as const;
