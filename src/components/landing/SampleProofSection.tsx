import Link from 'next/link';

const examples = [
  {
    verdict: 'APPLY',
    classes: 'bg-success/10 text-success border-success/30',
    job: 'React dashboard for a SaaS product',
    why: 'Matches your skills. Pay is fair. Client has hired before.',
  },
  {
    verdict: 'MAYBE',
    classes: 'bg-warning/10 text-amber-700 dark:text-warning border-warning/30',
    job: 'Mobile app, budget not stated',
    why: 'Good skill match, but pay is unknown. Ask the client first — we give you the questions.',
  },
  {
    verdict: 'SKIP',
    classes: 'bg-danger/10 text-danger border-danger/30',
    job: '“Easy job, pay outside the platform”',
    why: 'Classic scam signs. Do not waste your time or connects (the credits you spend to apply on Upwork).',
  },
];

export default function SampleProofSection() {
  return (
    <section className="py-10 sm:py-14 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight text-center">
          One clear answer, with reasons
        </h2>
        <p className="text-slate-600 dark:text-slate-400 text-center mt-2 max-w-xl mx-auto">
          Every check ends in one of three answers. No long report to read.
        </p>

        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          {examples.map((e) => (
            <div
              key={e.verdict}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black tracking-wide border ${e.classes}`}>
                {e.verdict}
              </span>
              <p className="font-bold text-slate-900 dark:text-white text-sm">{e.job}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{e.why}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5">
          <div className="flex gap-8 text-center shrink-0">
            <div>
              <div className="text-3xl font-black text-slate-900 dark:text-white">96.4%</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">right on a 28-job test</div>
            </div>
            <div>
              <div className="text-3xl font-black text-slate-900 dark:text-white">80%</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">right on a harder 125-job test</div>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-center sm:text-left">
            We test OmniBid on saved job posts with known right answers, and we publish both
            numbers — including the harder one. No result is perfect, so every answer shows its
            reasons and you make the final call.{' '}
            <Link href="/evals" className="font-semibold text-amber-700 dark:text-warning hover:underline">
              See the test results
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
