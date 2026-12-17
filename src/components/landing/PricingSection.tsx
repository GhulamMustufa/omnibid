import Link from 'next/link';

const plans = [
  {
    name: 'Free',
    price: '$0',
    note: 'Available now',
    features: [
      'See a sample result, no account',
      'Sign in for real checks against your skills',
      'Apply / Maybe / Skip with reasons',
      'Proposal draft after a real check',
    ],
    cta: 'Check a job',
    href: '/analyzer',
    primary: true,
  },
  {
    name: 'Freelancer Pro',
    price: '$19/mo',
    note: 'Planned — not for sale yet',
    features: ['Higher check limits (planned)', 'Saved checks and outcomes (planned)', 'Everything in Free'],
    cta: 'Join the waitlist',
    href: 'mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20Freelancer%20Pro',
    primary: false,
  },
  {
    name: 'Agency',
    price: '$59/mo',
    note: 'Planned — not for sale yet',
    features: ['Multiple freelancer profiles (planned)', 'Everything in Pro'],
    cta: 'Join the waitlist',
    href: 'mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20Agency',
    primary: false,
  },
];

export default function PricingSection() {
  return (
    <section className="py-10 sm:py-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800" id="pricing">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight text-center">Pricing</h2>
        <p className="text-slate-600 dark:text-slate-400 text-center mt-2 max-w-xl mx-auto">
          Free is live today. Paid plans are planned pricing only — join the waitlist and we will email you when they open.
        </p>
        <div className="grid sm:grid-cols-3 gap-4 mt-8 items-stretch">
          {plans.map((plan) => (
            <div key={plan.name} className={`rounded-2xl p-5 flex flex-col bg-slate-50 dark:bg-slate-950 border ${plan.primary ? 'border-warning ring-1 ring-warning/40' : 'border-slate-200 dark:border-slate-800'}`}>
              <h3 className="font-black text-slate-900 dark:text-white">{plan.name}</h3>
              <div className="text-3xl font-black text-slate-900 dark:text-white mt-2">{plan.price}</div>
              <p className="text-xs font-semibold text-amber-700 dark:text-warning mt-1">{plan.note}</p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-success shrink-0">✓</span><span>{f}</span></li>
                ))}
              </ul>
              <Link href={plan.href} className={`mt-5 inline-flex justify-center px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${plan.primary ? 'bg-warning text-slate-950 shadow-lg shadow-warning/25 hover:-translate-y-px' : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
