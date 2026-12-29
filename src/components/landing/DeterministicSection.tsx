export default function DeterministicSection() {
  const hardRules = [
    {
      trigger: 'Excluded technology detected',
      example: 'PHP/WordPress — excluded from your profile',
      outcome: 'SKIP',
      type: 'clear-rule',
    },
    {
      trigger: 'Obvious scam pattern',
      example: '"$30 budget. Finish by tomorrow. No bids higher."',
      outcome: 'SKIP',
      type: 'clear-rule',
    },
    {
      trigger: 'Budget below your minimum',
      example: 'Project budget < your configured floor',
      outcome: 'SKIP',
      type: 'clear-rule',
    },
  ];

  return (
    <section className="py-24 bg-white dark:bg-slate-900">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-block px-3 py-1.5 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Clear rules protection
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              AI reasoning where it helps.{' '}
              <span className="text-warning">Hard rules where certainty matters.</span>
            </h2>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              OmniBid doesn&apos;t ask an LLM to decide everything. Some decisions
              don&apos;t need AI — they need an unbreakable rule.
            </p>
            <div className="p-4 bg-warning/8 border border-warning/20 rounded-xl space-y-1">
              <p className="text-amber-300 text-sm font-semibold">
                LLMs reason about ambiguous opportunities.
              </p>
              <p className="text-warning/70 text-sm">
                Clear rules always follow the limits you set.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {hardRules.map((r) => (
              <div key={r.trigger} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 group hover:border-danger/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{r.trigger}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-500 font-mono">{r.example}</div>
                  </div>
                  <div className="shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-danger text-white text-xs font-black shadow-md shadow-danger/20">
                      → {r.outcome}
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-slate-600" />
                  Clear rule — no AI call needed
                </div>
              </div>
            ))}

            <div className="bg-white dark:bg-slate-900 border border-success/20 rounded-xl p-4">
              <div className="text-sm font-semibold text-success mb-1">All other opportunities</div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Get the full AI check → APPLY / MAYBE / SKIP</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
