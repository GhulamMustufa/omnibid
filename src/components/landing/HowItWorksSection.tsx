import Link from 'next/link';

const steps = [
  {
    number: '1',
    title: 'Paste the job',
    description: 'Copy any freelance job post and paste it in. No account needed to see a sample.',
  },
  {
    number: '2',
    title: 'Answer 3 quick questions',
    description: 'Your main skills, your minimum pay, and jobs you never want. About a minute, once.',
  },
  {
    number: '3',
    title: 'Get a clear answer',
    description: 'Apply, Maybe, or Skip — with the reasons in plain words, and a proposal draft if it is worth it.',
  },
];

export default function HowItWorksSection() {
  return (
    <section className="py-10 sm:py-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800" id="how-it-works">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight text-center">
          How it works
        </h2>

        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          {steps.map((s) => (
            <div
              key={s.number}
              className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2"
            >
              <div className="w-9 h-9 rounded-xl bg-warning/10 border border-warning/30 flex items-center justify-center text-amber-700 dark:text-warning font-black text-sm">
                {s.number}
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">{s.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{s.description}</p>
            </div>
          ))}
        </div>

        <div className="text-center mt-8">
          <Link
            href="/analyzer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-warning text-slate-950 font-bold text-base rounded-xl shadow-lg shadow-warning/25 hover:-translate-y-px transition-all"
          >
            Check a job
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
          <p className="text-slate-500 text-sm mt-2">Clear skip jobs answer instantly. Full check usually 10–30 seconds.</p>
        </div>
      </div>
    </section>
  );
}
