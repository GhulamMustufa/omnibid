'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import { checkStatusLabel } from '@/lib/checkLabel';

interface Opportunity {
  id: string;
  status?: string;
  platform: string;
  createdAt: string;
  jobPosting?: {
    title: string;
    budget?: number;
    hourlyMin?: number;
    hourlyMax?: number;
  };
  decision?: {
    recommendation: string;
    confidence: number;
    reason: string;
  };
  score?: {
    skillMatch: number;
  };
  proposal?: {
    content: string;
  };
}

export default function HistoryClient({ initialData }: { initialData: Opportunity[] }) {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [opportunities, setOpportunities] = useState<Opportunity[]>(initialData);
  // Privacy: the moment sign-out lands, clear private rows and leave.
  // Before this, history stayed on screen until a manual reload.
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setOpportunities([]);
      router.replace('/sign-in?redirect_url=%2Fhistory');
    }
  }, [isLoaded, isSignedIn, router]);
  const [isLoading] = useState(false);
  const [error] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [verdict, setVerdict] = useState<'ALL' | 'APPLY' | 'MAYBE' | 'SKIP'>('ALL');
  const [visibleCount, setVisibleCount] = useState(10);

  const filtered = opportunities.filter((opp) => {
    const rec = checkStatusLabel(opp);
    const matchesVerdict = verdict === 'ALL' || rec === verdict;
    const matchesSearch = (opp.jobPosting?.title || '').toLowerCase().includes(search.trim().toLowerCase());
    return matchesVerdict && matchesSearch;
  });
  const visible = filtered.slice(0, visibleCount);
  const [isArchiving, setIsArchiving] = useState<string | null>(null);



  const handleArchive = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setIsArchiving(id);
      const res = await fetch('/api/opportunities/history', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunityId: id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to archive');
      
      // Remove from state
      setOpportunities((prev) => prev.filter((opp) => opp.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsArchiving(null);
    }
  };

  // Never show private rows while auth is loading or after sign-out.
  if (!isLoaded) return <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 text-slate-600 dark:text-slate-300">Loading your checks…</div>;
  if (isLoaded && !isSignedIn) return null;
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-amber-300 selection:text-slate-900 transition-colors duration-200">
      <Navigation />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-slate-900/80 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-xl backdrop-blur-md">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              My checks
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Every job you checked, in one place.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300">
              {opportunities.length} checks
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm font-medium border border-red-200 dark:border-red-500/20">
            ⚠️ {error}
          </div>
        )}

        {opportunities.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setVisibleCount(10); }}
              placeholder="Search your checks…"
              className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-warning"
            />
            <div className="flex gap-1.5">
              {(['ALL', 'APPLY', 'MAYBE', 'SKIP'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => { setVerdict(v); setVisibleCount(10); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border min-h-[40px] ${verdict === v ? 'btn-main' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'}`}
                >
                  {v === 'ALL' ? 'All' : v}
                </button>
              ))}
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl h-24 animate-pulse"></div>
            ))}
          </div>
        ) : opportunities.length === 0 ? (
          <div className="bg-slate-100/50 dark:bg-slate-900/30 border border-slate-200/50 dark:border-slate-800/50 rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
            <span className="text-4xl mb-4 grayscale opacity-50">📂</span>
            <h3 className="text-xl font-bold text-slate-600 dark:text-slate-300 mb-2">No checks yet</h3>
            <p className="text-slate-500 dark:text-slate-500 max-w-sm text-sm">
              Jobs you check will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((opp) => {
              const rec = checkStatusLabel(opp);
              const isExpanded = expandedId === opp.id;
              
              return (
                <div 
                  key={opp.id}
                  onClick={() => setExpandedId(isExpanded ? null : opp.id)}
                  className={`bg-white dark:bg-slate-900 border ${isExpanded ? 'border-warning/50 shadow-md' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'} rounded-2xl overflow-hidden cursor-pointer transition-all duration-200`}
                >
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                      <div className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border shrink-0 ${
                        rec === 'APPLY' ? 'bg-success/10 text-success border-success/20' :
                        rec === 'MAYBE' ? 'bg-warning/10 text-warning border-warning/20' :
                        'bg-danger/10 text-danger border-danger/20'
                      }`}>
                        {rec}
                      </div>
                      <div className="truncate min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                          {opp.jobPosting?.title || 'Unknown Title'}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3 mt-1">
                          <span>{new Date(opp.createdAt).toLocaleDateString()}</span>
                          {opp.score && <span>Match: {Math.round(opp.score.skillMatch)}%</span>}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 sm:gap-3 justify-end sm:ml-auto">
                      <button
                        onClick={(e) => handleArchive(opp.id, e)}
                        disabled={isArchiving === opp.id}
                        className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-danger bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-danger/10 rounded-lg transition-colors disabled:opacity-50 min-h-[38px] flex items-center justify-center"
                      >
                        {isArchiving === opp.id ? 'Archiving...' : 'Archive'}
                      </button>
                      <div className="text-slate-400 w-6 flex justify-center text-sm">
                        {isExpanded ? '▴' : '▾'}
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/50 bg-slate-50/50 dark:bg-slate-900/50">
                      <div className="space-y-3">
                        <div>
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Why</span>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                            {opp.decision?.reason || 'No reasoning available.'}
                          </p>
                        </div>
                        {opp.decision?.confidence && (
                          <div className="text-xs text-slate-500">
                            Confidence: {Math.round(opp.decision.confidence * 100)}%
                          </div>
                        )}
                        {opp.proposal?.content ? (
                          <div className="pt-2">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Proposal draft</span>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    await navigator.clipboard.writeText(opp.proposal?.content ?? '');
                                    toast.success('Copied!');
                                  } catch {
                                    toast.error('Copy failed — select the text and copy it.');
                                  }
                                }}
                                className="btn-main px-4 py-2 rounded-xl text-xs font-bold min-h-[44px]"
                              >
                                Copy proposal
                              </button>
                            </div>
                            <div className="mt-2 text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-wrap font-mono">
                              {opp.proposal.content}
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2">
                            <span className="text-xs text-slate-400 italic">No proposal for this job.</span>
                          </div>
                        )}
                        <div className="pt-4 pb-2">
                          <Link 
                            href={`/traces/${opp.id}`}
                            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
                          >
                            How we decided
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-8">No checks match. Try a different search.</p>
            )}
            {filtered.length > visibleCount && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 10)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  See more ({filtered.length - visibleCount} left)
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
