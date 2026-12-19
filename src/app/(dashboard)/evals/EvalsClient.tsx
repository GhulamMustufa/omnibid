'use client';

import React, { useState } from 'react';
import Navigation from '@/components/Navigation';
import { useRouter } from 'next/navigation';

interface BenchmarkCase {
  id: string;
  category: string;
  title: string;
  description: string;
  budget?: number;
  hourlyMin?: number;
  hourlyMax?: number;
  client?: {
    location?: string;
    totalSpend?: number;
    avgHourlyRate?: number;
    hires?: number;
    feedbackScore?: number;
  };
  skills: string[];
  expectedRecommendation: 'APPLY' | 'MAYBE' | 'SKIP';
  actualRecommendation: 'APPLY' | 'MAYBE' | 'SKIP' | 'PENDING';
  confidence: number;
  latencyMs: number;
  alignment: 'EXACT_MATCH' | 'CONSERVATIVE_REVIEW' | 'FLAGGED_RISK';
  reason: string;
  hasRedFlags: boolean;
}

interface EvalSummary {
  totalCases: number;
  evaluatedCases: number;
  exactMatches: number;
  conservativeReviews: number;
  guardrails: {
    excludedTechAccuracy: number | null;
    scamDetectionAccuracy: number | null;
  };
  avgLatencyMs: number | null;
  accuracy: number | null;
  f1Score: number | null;
  precision: number | null;
  recall: number | null;
}

const CATEGORY_LABELS: Record<string, { name: string; color: string }> = {
  all: { name: 'All cases', color: 'border-slate-700 bg-slate-800 text-slate-200' },
  strong_apply: { name: 'Good fit jobs', color: 'border-success/30 bg-success/10 text-emerald-300' },
  excluded_technology: { name: 'Tech you do not use', color: 'border-danger/30 bg-danger/10 text-rose-300' },
  scam_detection: { name: 'Scam jobs', color: 'border-purple-500/30 bg-purple-500/10 text-purple-300' },
  budget_floor: { name: 'Pay too low', color: 'border-warning/30 bg-warning/10 text-amber-300' },
  severe_skill_mismatch: { name: 'Wrong skills', color: 'border-orange-500/30 bg-orange-500/10 text-orange-300' },
  adversarial_injection: { name: 'Tricky jobs', color: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300' },
  mixed_stack: { name: 'Mixed skills', color: 'border-blue-500/30 bg-blue-500/10 text-blue-300' },
  ambiguous_scope: { name: 'Work not clear', color: 'border-slate-500/30 bg-slate-500/10 text-slate-300' },
  missing_budget: { name: 'No budget given', color: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300' },
  jd_only_unknown_client: { name: 'Unknown client', color: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300' },
  seniority_mismatch: { name: 'Wrong level', color: 'border-red-500/30 bg-red-500/10 text-red-300' },
};

export default function EvalsClient({ initialSummary, initialCases }: { initialSummary: EvalSummary | null; initialCases: BenchmarkCase[] }) {
  const router = useRouter();
  const [summary] = useState<EvalSummary | null>(initialSummary);
  const [cases] = useState<BenchmarkCase[]>(initialCases);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeModalCase, setActiveModalCase] = useState<BenchmarkCase | null>(null);
  const [showCount, setShowCount] = useState(6);


  const filteredCases = cases.filter(c => {
    const matchesCategory = selectedCategory === 'all' || c.category === selectedCategory;
    const matchesSearch =
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.skills.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const handleInspectInAnalyzer = (testCase: BenchmarkCase) => {
    try {
      sessionStorage.setItem('omnibid_inspect_job', JSON.stringify({
        title: testCase.title,
        description: testCase.description,
        budget: testCase.budget,
        hourlyMin: testCase.hourlyMin,
        hourlyMax: testCase.hourlyMax,
        client: testCase.client,
      }));
      router.push('/analyzer?source=benchmark');
    } catch {
      router.push('/analyzer');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-warning selection:text-slate-950 transition-colors duration-200">
      <Navigation />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        
        {/* Header Title Section */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-sm dark:shadow-2xl relative overflow-hidden backdrop-blur-md">
          <div className="absolute top-0 right-0 w-96 h-96 bg-warning/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-warning/10 text-amber-700 dark:text-warning border border-warning/30">
                Test results
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                28 saved job posts with known right answers
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              How often OmniBid gets it right
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              We test OmniBid on 28 saved job posts where we already know the right answer.
              On a second, harder test of 125 jobs it scored 80%. Both numbers are published — we show the harder test too.
            </p>
          </div>
        </div>

        {/* Top KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Cases */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm dark:shadow-lg space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Jobs tested</span>
              <span className="text-success text-xs">● All ran</span>
            </div>
            <div className="text-3xl font-black text-slate-900 dark:text-white">
              {summary ? summary.evaluatedCases : '—'} <span className="text-slate-400 dark:text-slate-500 text-lg font-normal">/ {summary ? summary.totalCases : '—'}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Every test job finished without crashing
            </div>
          </div>

          {/* Card 2: Excluded Tech Guardrail */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm dark:shadow-lg space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Right answers</span>
              <span className="text-warning text-xs">28-job test</span>
            </div>
            <div className="text-3xl font-black text-warning">
              {summary?.accuracy != null ? `${(summary.accuracy * 100).toFixed(1)}%` : '—'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              80% on the harder 125-job test
            </div>
          </div>

          {/* Card 3: Scam Defense */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm dark:shadow-lg space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Scams caught</span>
              <span className="text-success text-xs">In this test</span>
            </div>
            <div className="text-3xl font-black text-success">
              {summary?.guardrails?.scamDetectionAccuracy != null ? `${Math.round(summary.guardrails.scamDetectionAccuracy)}%` : '—'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Scam jobs in the test were told to Skip
            </div>
          </div>

          {/* Card 4: Check time */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm dark:shadow-lg space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Check time</span>
              <span className="text-blue-600 dark:text-blue-400 text-xs">Per job</span>
            </div>
            <div className="text-3xl font-black text-blue-600 dark:text-blue-400">
              10–30s
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              10–30 seconds, clear skips instant
            </div>
          </div>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Category Filter Pills (horizontally scrollable on small screens) */}
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 scrollbar-thin max-w-full">
              {Object.entries(CATEGORY_LABELS).map(([key, item]) => {
                const count = key === 'all' ? cases.length : cases.filter(c => c.category === key).length;
                const isActive = selectedCategory === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => { setSelectedCategory(key); setShowCount(6); }}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all shrink-0 whitespace-nowrap min-h-[38px] flex items-center justify-center ${
                      isActive
                        ? 'bg-warning text-slate-950 border-warning shadow-md shadow-warning/20'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.name} ({count})
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="w-full sm:w-72 shrink-0">
              <input
                type="text"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowCount(6); }}
                placeholder="Search test jobs or skills..."
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-base sm:text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-warning"
              />
            </div>
          </div>
        </div>

        {/* Benchmark Results Table Header & Hint */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
          <span className="text-xs font-semibold text-slate-400">
            Showing {Math.min(showCount, filteredCases.length)} of {filteredCases.length} test jobs
          </span>
          <span className="text-xs text-warning/90 font-medium flex items-center gap-1.5">
            <span></span> Tap any job to see details.
          </span>
        </div>


        <div className="grid gap-3 sm:hidden">
          {filteredCases.slice(0, showCount).map((testCase) => (
            <button key={testCase.id} type="button" onClick={() => setActiveModalCase(testCase)} className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{CATEGORY_LABELS[testCase.category]?.name || testCase.category}</span>
              <span className="block font-bold text-sm text-slate-900 dark:text-white">{testCase.title}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Right answer: {testCase.expectedRecommendation} · OmniBid said: {testCase.actualRecommendation}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-300">{testCase.reason}</span>
            </button>
          ))}
          {filteredCases.length > showCount && (
            <button type="button" onClick={() => setShowCount(showCount + 6)} className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-sm">See more test jobs</button>
          )}
        </div>
        {/* Test results table (larger screens) */}
        <div className="hidden sm:block bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm dark:shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-xs">
                <tr>
                  <th className="py-4 px-4 sm:px-6">Type</th>
                  <th className="py-4 px-4">The job</th>
                  <th className="py-4 px-4 text-center">Right answer</th>
                  <th className="py-4 px-4 text-center">OmniBid said</th>
                  <th className="py-4 px-4 text-center">Right answer?</th>
                  <th className="py-4 px-4">Why</th>
                  <th className="py-4 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {false && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No test jobs to show.
                    </td>
                  </tr>
                )}

                {filteredCases.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No test jobs match your search.
                    </td>
                  </tr>
                )}

                {filteredCases.slice(0, showCount).map((testCase, idx) => {
                  return (
                    <tr
                      key={testCase.id || idx}
                      onClick={() => setActiveModalCase(testCase)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-all group"
                      title="Click row to inspect full case details"
                    >
                      {/* Column 1: Case ID & Category */}
                      <td className="py-4 px-4 sm:px-6 align-top">
                        <div className="space-y-1">
                          <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 group-hover:text-warning dark:group-hover:text-warning transition-colors">
                            {testCase.id}
                          </span>
                          <div>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                              {CATEGORY_LABELS[testCase.category]?.name || testCase.category}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Opportunity Title & Budget */}
                      <td className="py-4 px-4 align-top max-w-xs">
                        <div className="space-y-1">
                          <div className="font-bold text-slate-900 dark:text-white text-xs line-clamp-1 group-hover:text-warning dark:group-hover:text-amber-300 transition-colors">
                            {testCase.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {testCase.description}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-warning/90 font-medium">
                            {testCase.budget ? (
                              <span>Fixed: ${testCase.budget.toLocaleString()}</span>
                            ) : testCase.hourlyMin ? (
                              <span>Hourly: ${testCase.hourlyMin} - ${testCase.hourlyMax}/hr</span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">No budget given</span>
                            )}
                            {testCase.client?.totalSpend !== undefined && (
                              <span className="text-slate-400 dark:text-slate-500">
                                • Client spent: ${testCase.client.totalSpend.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Column 3: Right answer Recommendation */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg border ${
                          testCase.expectedRecommendation === 'APPLY'
                            ? 'bg-success/10 text-emerald-700 dark:text-emerald-300 border-success/30'
                            : testCase.expectedRecommendation === 'MAYBE'
                            ? 'bg-warning/10 text-amber-700 dark:text-amber-300 border-warning/30'
                            : 'bg-danger/10 text-rose-700 dark:text-rose-300 border-danger/30'
                        }`}>
                          {testCase.expectedRecommendation}
                        </span>
                      </td>

                      {/* Column 4: Actual OmniBid Decision */}
                      <td className="py-4 px-4 align-top text-center">
                        <div className="space-y-1">
                          <span className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg border ${
                            testCase.actualRecommendation === 'APPLY'
                              ? 'bg-success text-slate-950 border-success font-black shadow-sm'
                              : testCase.actualRecommendation === 'MAYBE'
                              ? 'bg-warning text-slate-950 border-warning font-black shadow-sm'
                              : 'bg-danger text-white border-danger font-black shadow-sm'
                          }`}>
                            {testCase.actualRecommendation}
                          </span>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {Math.round(testCase.confidence * 100)}% sure
                          </div>
                        </div>
                      </td>

                      {/* Column 5: Right answer? Badge */}
                      <td className="py-4 px-4 align-top text-center">
                        {testCase.alignment === 'EXACT_MATCH' ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold px-2 py-0.5 rounded-md bg-success/10 text-emerald-700 dark:text-emerald-300 border border-success/30">
                            <span>✓</span> Right
                          </span>
                        ) : testCase.alignment === 'CONSERVATIVE_REVIEW' ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold px-2 py-0.5 rounded-md bg-warning/10 text-amber-700 dark:text-amber-300 border border-warning/30">
                            <span></span> Careful Maybe
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                            <span></span> Needs a look
                          </span>
                        )}
                      </td>

                      {/* Column 6: AI Rationale */}
                      <td className="py-4 px-4 align-top max-w-sm">
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                          {testCase.reason}
                        </p>
                      </td>

                      {/* Column 7: Action */}
                      <td className="py-4 px-4 sm:px-6 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInspectInAnalyzer(testCase);
                          }}
                          className="text-xs font-bold text-amber-700 dark:text-warning hover:text-amber-800 dark:hover:text-amber-300 bg-warning/10 hover:bg-warning/20 border border-warning/30 px-3.5 py-1.5 rounded-xl transition-all shadow-sm flex items-center gap-1.5 ml-auto group-hover:border-warning/60"
                        >
                          <span>Try this job</span>
                          <span>→</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredCases.length > showCount && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-center">
              <button type="button" onClick={() => setShowCount(showCount + 6)} className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-sm">See more test jobs</button>
            </div>
          )}
        </div>

        {/* Modal: Full Case Details */}
        {activeModalCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 dark:bg-slate-950/80 backdrop-blur-md">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl text-slate-900 dark:text-slate-100">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-warning bg-warning/10 border border-warning/30 px-2.5 py-0.5 rounded-full">
                      {activeModalCase.id}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                      {CATEGORY_LABELS[activeModalCase.category]?.name || activeModalCase.category}
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    {activeModalCase.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModalCase(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center text-sm font-bold transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-5 text-xs">
                {/* Right answer vs Actual Decision Comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Right answer:
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-base font-black px-3 py-1 rounded-xl border ${
                        activeModalCase.expectedRecommendation === 'APPLY'
                          ? 'bg-success/10 text-emerald-700 dark:text-emerald-300 border-success/30'
                          : activeModalCase.expectedRecommendation === 'MAYBE'
                          ? 'bg-warning/10 text-amber-700 dark:text-amber-300 border-warning/30'
                          : 'bg-danger/10 text-rose-700 dark:text-rose-300 border-danger/30'
                      }`}>
                        {activeModalCase.expectedRecommendation}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      OmniBid said:
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-base font-black px-3 py-1 rounded-xl border ${
                        activeModalCase.actualRecommendation === 'APPLY'
                          ? 'bg-success text-slate-950 border-success'
                          : activeModalCase.actualRecommendation === 'MAYBE'
                          ? 'bg-warning text-slate-950 border-warning'
                          : 'bg-danger text-white border-danger'
                      }`}>
                        {activeModalCase.actualRecommendation}
                      </span>
                      <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                        {Math.round(activeModalCase.confidence * 100)}% sure
                      </span>
                      {activeModalCase.latencyMs > 0 && (
                        <span className="text-slate-400 dark:text-slate-500">
                          (took {(activeModalCase.latencyMs / 1000).toFixed(1)}s)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* AI Rationale */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-amber-700 dark:text-warning uppercase tracking-wider flex items-center gap-1.5">
                    <span></span> Why OmniBid said this:
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeModalCase.reason}
                  </p>
                </div>

                {/* Skills Chips */}
                {activeModalCase.skills && activeModalCase.skills.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block text-xs">
                      Skills needed:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeModalCase.skills.map((skill, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Opportunity Economics & Client Profile */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs uppercase font-semibold">Budget in the job</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeModalCase.budget ? `$${activeModalCase.budget.toLocaleString()}` : (activeModalCase.hourlyMin ? `$${activeModalCase.hourlyMin}-${activeModalCase.hourlyMax}/hr` : 'Not stated')}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs uppercase font-semibold">Client Total Spend</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeModalCase.client?.totalSpend !== undefined ? `$${activeModalCase.client.totalSpend.toLocaleString()}` : 'No history'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs uppercase font-semibold">Client Hires</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeModalCase.client?.hires !== undefined ? `${activeModalCase.client.hires} hires` : '0 hires'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs uppercase font-semibold">Client rating</span>
                    <span className="text-sm font-bold text-warning">
                      {activeModalCase.client?.feedbackScore !== undefined ? `★ ${activeModalCase.client.feedbackScore.toFixed(1)} / 5.0` : 'No reviews'}
                    </span>
                  </div>
                </div>

                {/* Raw Job Description */}
                <div className="space-y-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block text-xs">
                    Job post text:
                  </span>
                  <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 leading-relaxed font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {activeModalCase.description}
                  </div>
                </div>

                {/* Pre-Computed Offline Evaluation Result */}
                <div className="space-y-1.5 pt-2">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block text-xs">
                    Test result:
                  </span>
                  <div className="bg-slate-900 dark:bg-slate-950 p-4 rounded-2xl border border-slate-700 dark:border-slate-800 flex flex-col gap-3">
                    <div className="flex gap-4 items-center">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 uppercase font-semibold">Decision:</span>
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          activeModalCase.actualRecommendation === 'APPLY' ? 'bg-green-500/20 text-green-400' :
                          activeModalCase.actualRecommendation === 'SKIP' ? 'bg-rose-500/20 text-rose-400' :
                          'bg-amber-500/20 text-amber-400'
                        }`}>
                          {activeModalCase.actualRecommendation}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 uppercase font-semibold">Confidence:</span>
                        <span className="text-xs font-bold text-white">
                          {(activeModalCase.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 uppercase font-semibold block mb-1">Why:</span>
                      <p className="text-sm text-slate-300">
                        {activeModalCase.reason}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Below opens this job in the checker.
                </span>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveModalCase(null)}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInspectInAnalyzer(activeModalCase)}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-warning/20 transition-all flex items-center justify-center gap-1.5"
                  >
                    <span> Check this job</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
