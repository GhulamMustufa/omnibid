'use client';

import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';

const freeFeatures = [
  'See a sample result, no account',
  '5 free checks a day when you sign in',
  'Apply / Maybe / Skip with reasons',
  'Proposal draft after a real check',
];

// Paid plans are not for sale yet, so they stay small: one line each.
const paidPlans = [
  {
    name: 'Freelancer Pro',
    price: '$19/mo',
    note: 'Higher check limits, saved checks (planned)',
    href: 'mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20Freelancer%20Pro',
  },
  {
    name: 'Agency',
    price: '$59/mo',
    note: 'Multiple freelancer profiles (planned)',
    href: 'mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20Agency',
  },
];

export default function PricingSection() {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <section className="py-10 sm:py-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800" id="pricing">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight text-center">Pricing</h2>
        <p className="text-slate-600 dark:text-slate-400 text-center mt-2 max-w-xl mx-auto">
          Free is live today. Paid plans are planned pricing only — join the waitlist and we will email you when they open.
        </p>
        <div className="grid lg:grid-cols-5 gap-4 mt-8 items-stretch">
          {/* Free is the hero */}
          <div className="lg:col-span-3 rounded-2xl p-6 flex flex-col bg-slate-50 dark:bg-slate-950 border border-warning ring-1 ring-warning/40">
            <h3 className="font-black text-slate-900 dark:text-white">Free</h3>
            <div className="text-4xl font-black text-slate-900 dark:text-white mt-2">$0</div>
            <p className="text-xs font-semibold text-amber-700 dark:text-warning mt-1">Available now</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400 flex-1">
              {freeFeatures.map((f) => (
                <li key={f} className="flex gap-2"><span className="text-success shrink-0">✓</span><span>{f}</span></li>
              ))}
            </ul>
            <Link href={isLoaded && !isSignedIn ? '/sign-in' : '/analyzer'} className="btn-main mt-5 inline-flex min-h-[44px] items-center justify-center px-5 py-3 rounded-xl font-bold text-sm transition-all hover:-translate-y-px">
              {!isLoaded ? 'Check a job' : isSignedIn ? 'Check a job — 5 free checks a day' : 'Sign in — 5 free checks a day'}
            </Link>
          </div>

          {/* Paid waitlist plans, kept small */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {paidPlans.map((plan) => (
              <div key={plan.name} className="rounded-2xl p-5 flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                  <span className="font-black text-slate-900 dark:text-white">{plan.price}</span>
                </div>
                <p className="text-xs font-semibold text-amber-700 dark:text-warning mt-1">Planned — not for sale yet</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{plan.note}</p>
                <Link href={plan.href} className="mt-3 inline-flex min-h-[44px] items-center px-4 py-2 rounded-xl font-bold text-sm border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">
                  Join the waitlist
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
