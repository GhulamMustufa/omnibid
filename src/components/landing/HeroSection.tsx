'use client';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';

function ProductMockup() {
  return (
    <div className="relative w-full max-w-lg mx-auto">
      {/* Glow behind card */}
      <div className="absolute inset-0 -z-10 blur-3xl opacity-30 bg-gradient-to-br from-warning/40 via-success/20 to-slate-900 rounded-3xl" />

      {/* Sample result card: one answer, three reasons */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl shadow-black/5 dark:shadow-black/60">
        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700/60">
          <span className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Sample job check</span>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white leading-tight">Senior React / AI Engineer</div>
              <div className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">React · Next.js · AI tools</div>
            </div>
            <div className="flex-shrink-0 px-4 py-1.5 bg-success text-white dark:text-slate-950 font-black text-base rounded-lg shadow-lg shadow-success/30 tracking-wide">
              APPLY
            </div>
          </div>

          <ul className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
            {[
              { ok: true, text: 'Strong React + TypeScript match' },
              { ok: true, text: 'Pay looks fair ($4,500)' },
              { ok: false, text: 'Client history not known — shown, not guessed' },
            ].map((r) => (
              <li key={r.text} className="flex items-start gap-2 text-sm">
                <span className={r.ok ? 'text-success mt-0.5' : 'text-slate-400 dark:text-slate-500 mt-0.5'}>{r.ok ? '✓' : 'ℹ'}</span>
                <span className={r.ok ? 'text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400'}>{r.text}</span>
              </li>
            ))}
          </ul>

          <div className="w-full text-center py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-800 dark:text-warning">
            See the proposal →
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HeroSection() {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <section className="relative pt-10 lg:pt-14 pb-10 overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-slate-50 dark:bg-slate-950" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[600px] bg-gradient-radial from-warning/12 via-transparent to-transparent rounded-full blur-3xl" />
        {/* Subtle grid */}
        <div
          className="absolute inset-0 opacity-[0.06] dark:opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(15,23,42,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.18) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Copy */}
          <div className="text-center lg:text-left space-y-6">
            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-amber-300 dark:border-warning/30 bg-amber-100 dark:bg-warning/8 text-amber-800 dark:text-warning text-xs font-semibold tracking-wide">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-warning" />
              </span>
              Freelance job checker
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-5xl xl:text-6xl font-black text-slate-900 dark:text-white leading-[1.05] tracking-tight">
              Stop applying to freelance jobs that{' '}
              <span className="text-amber-700 dark:text-warning">aren&apos;t worth</span>{' '}
              your time.
            </h1>

            {/* Sub */}
            <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg mx-auto lg:mx-0">
              Paste a job. OmniBid checks your skills, the pay, and if the client looks real —
              then tells you whether to{' '}
              <span className="text-emerald-700 dark:text-emerald-300 font-bold">APPLY</span>,{' '}
              <span className="text-amber-800 dark:text-warning font-semibold">MAYBE</span>, or{' '}
              <span className="text-rose-700 dark:text-rose-300 font-bold">SKIP</span>.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <Link
                href="/analyzer"
                className="btn-main inline-flex items-center justify-center gap-2 px-6 py-3.5 font-bold text-base rounded-xl transition-all hover:-translate-y-px"
              >
                See a sample result
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
              <Link
                href={isLoaded && isSignedIn ? '/analyzer' : '/sign-in'}
                className="btn-quiet inline-flex items-center justify-center gap-2 px-6 py-3.5 font-semibold text-base rounded-xl transition-all"
              >
                {isLoaded && isSignedIn ? 'Check a job — 5 free checks a day' : 'Sign in — 5 free checks a day'}
              </Link>
            </div>

            {/* Friction reducer */}
            <p className="text-sm text-slate-500">
              {isLoaded && isSignedIn ? 'No need to connect Upwork. Paste a job, get a clear answer.' : 'No need to connect Upwork. Sign in, paste a job, get a clear answer.'}
            </p>
          </div>

          {/* Right: Product mockup */}
          <div className="lg:pl-4">
            <ProductMockup />
          </div>
        </div>
      </div>
    </section>
  );
}
