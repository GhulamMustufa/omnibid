export default function DecisionBadges() {
  const decisions = [
    {
      label: 'APPLY',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40',
      border: 'border-emerald-300 dark:border-emerald-800',
      badge: 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-900 dark:text-emerald-100 dark:border-emerald-700',
      text: 'text-slate-700 dark:text-slate-200',
      signalsText: 'text-slate-600 dark:text-slate-400',
      bullet: 'bg-emerald-700 dark:bg-emerald-300',
      description:
        'Strong opportunity. Your skills, economics, and project quality justify spending time on it. The evidence supports moving forward.',
      signals: ['High technical fit', 'Viable budget', 'Clear scope'],
    },
    {
      label: 'MAYBE',
      bg: 'bg-amber-50 dark:bg-amber-950/40',
      border: 'border-amber-300 dark:border-amber-800',
      badge: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900 dark:text-amber-100 dark:border-amber-700',
      text: 'text-slate-700 dark:text-slate-200',
      signalsText: 'text-slate-600 dark:text-slate-400',
      bullet: 'bg-amber-700 dark:bg-amber-300',
      description:
        'Potentially worthwhile, but important information is missing or uncertain. Consider whether clarification is worth your time before committing.',
      signals: ['Partial fit', 'Unknown client', 'Ambiguous scope'],
    },
    {
      label: 'SKIP',
      bg: 'bg-rose-50 dark:bg-rose-950/40',
      border: 'border-rose-300 dark:border-rose-800',
      badge: 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-900 dark:text-rose-100 dark:border-rose-700',
      text: 'text-slate-700 dark:text-slate-200',
      signalsText: 'text-slate-600 dark:text-slate-400',
      bullet: 'bg-rose-700 dark:bg-rose-300',
      description:
        'The opportunity violates important constraints, has serious risks, or isn\'t worth your expected return. Protect your time.',
      signals: ['Excluded technology', 'Budget too low', 'Scam signals detected'],
    },
  ];

  return (
    <section className="py-24 bg-white dark:bg-slate-950" id="decisions">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-4 mb-16">
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Three decisions. One clear answer.
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl mx-auto">
            OmniBid doesn&apos;t give you a list of factors to weigh yourself.
            It gives you a decision — and shows you exactly why.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {decisions.map((d) => (
            <div
              key={d.label}
              className={`surface-card ${d.bg} border ${d.border} rounded-2xl p-6 space-y-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 backdrop-blur-sm`}
            >
              <div className={`inline-block px-4 py-1.5 rounded-lg font-black text-lg tracking-wide ${d.badge} shadow-md`}>
                {d.label}
              </div>
              <p className={`text-sm leading-relaxed font-medium ${d.text}`}>{d.description}</p>
              <div className="pt-2 space-y-2">
                {d.signals.map((s) => (
                  <div key={s} className={`flex items-center gap-2.5 text-xs font-medium ${d.signalsText}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${d.bullet} shadow-sm`} />
                    {s}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="text-center mt-10 text-slate-600 dark:text-slate-400 text-sm">
          OmniBid doesn&apos;t just tell you what to do.{' '}
          <span className="text-slate-900 dark:text-white font-semibold">It shows you why.</span>
        </p>
      </div>
    </section>
  );
}
