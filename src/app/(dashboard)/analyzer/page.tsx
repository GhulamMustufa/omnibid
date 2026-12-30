'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import { dedupeUnknowns, dedupeAcrossSections, unknownsToQuestions, dedupeWhyAgainstRisks } from '@/lib/resultText';
import { profileNudgeText } from '@/lib/profileCompleteness';
import { guestSampleOutcome } from '@/lib/guestSample';
import { useAuth, SignInButton } from '@clerk/nextjs';
import { JOB_TEXT_MAX_CHARS, JOB_TEXT_FULL_READ_CHARS } from '@/lib/jobTextLimit';

interface Preset {
  label: string;
  badge: string;
  badgeColor: string;
  data: {
    title: string;
    description: string;
    budget?: number;
    hourlyMin?: number;
    hourlyMax?: number;
    client?: {
      location?: string;
      totalSpend?: number;
      feedbackScore?: number;
      hires?: number;
    };
  };
}

const PRESETS: Preset[] = [
  {
    label: 'Sample job 1 — AI engineer',
    badge: 'Sample',
    badgeColor: 'bg-success/10 text-success border-success/30',
    data: {
      title: 'Build an AI helper with Next.js',
      description: `We need a developer to build an AI helper that does tasks for our users.
Work: Next.js, TypeScript, connect to AI services (OpenAI), save data in a database.
Budget: $4,500 fixed. Please share examples of AI tools you built.`,
      budget: 4500,
      hourlyMin: 60,
      hourlyMax: 85,
      client: {
        location: 'United States',
        totalSpend: 62000,
        feedbackScore: 4.95,
        hires: 24
      }
    }
  },
  {
    label: 'Sample job 2 — React dashboard',
    badge: 'Sample',
    badgeColor: 'bg-amber-100 text-slate-900 border-amber-300 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/30',
    data: {
      title: '',
      description: `Need a frontend developer to connect our dashboard to live data.
The backend is ready (Node.js). Your job: show tables clearly and update the screen when new data arrives.
Budget: $800 fixed. Timeline: about 2 weeks.`,
      budget: 800,
      hourlyMin: undefined,
      hourlyMax: undefined,
      client: undefined // Demonstrates RAW JD with NO client data
    }
  },
  {
    label: 'Sample job 3 — WordPress, $30',
    badge: 'Sample',
    badgeColor: 'bg-danger/10 text-danger border-danger/30',
    data: {
      title: 'WordPress plugin in 24 hours, cheap',
      description: `Need a WordPress plugin that takes payments and manages members. Total budget is $30. Must be finished by tomorrow morning. Do not bid higher or you will be reported.`,
      budget: 30,
      hourlyMin: undefined,
      hourlyMax: undefined,
      client: undefined
    }
  }
];

const DEMO_RESULT = {
  success: true,
  isDemo: true,
  confidence: 0.92,
  summary: 'Sample only. Not a result for your job. Sign in for a real check against your own profile.',
  scores: { technicalFit: 85, clientRisk: 'LOW', scopeClarity: 'HIGH' },
  opportunityId: 'demo',
  recommendation: 'APPLY',
  score: 85,
  decision: {
    status: 'APPLY',
    rationale: 'Sample match: the sample job needs Next.js, TypeScript, and AI tools, which match the sample profile. The sample client has a strong history and pay is fair.',
    risks: ['Timeline is not explicitly stated', 'May require managing multiple AI providers'],
    missingSkills: [],
    redFlags: [],
    opportunities: ['Long-term work possible', 'Skills match well'],
    confidence: 0.92,
  },
  economics: {
    status: 'ESTIMATED',
    effectiveHourlyRate: 85,
    estimatedDuration: '1-3 months',
    recommendedRate: '$85/hr',
    expectedTotalValue: '$15,000+',
    competitiveness: 'MEDIUM',
    notes: 'The client has spent over $62k before, so they pay well for good work.',
  },
  proposal: {
    content: `Hi there,

I can build your AI helper with Next.js and TypeScript, and connect it to AI services.

[add 2 similar tools you built]

Happy to do a short call this week to talk about the plan.

Best,
[Your name] (sample)`,
    strategy: 'Show real examples. Keep it short. End with a short call offer.',
  },
  trace: {
    logs: [
      { step: 'INGEST', timestamp: new Date().toISOString(), message: 'Parsed job description and client data' },
      { step: 'EVALUATE', timestamp: new Date().toISOString(), message: 'Compared sample job with sample profile' },
      { step: 'PROPOSE', timestamp: new Date().toISOString(), message: 'Sample draft only — not saved' },
    ]
  }
};

export default function ManualJobAnalyzer() {
  // Input states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState<string>('');
  const [hourlyMin, setHourlyMin] = useState<string>('');
  const [hourlyMax, setHourlyMax] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [clientLocation, setClientLocation] = useState('');
  const [clientSpend, setClientSpend] = useState('');
  const [clientRating, setClientRating] = useState('');
  const [clientHires, setClientHires] = useState('');
  const [clientVerified, setClientVerified] = useState(false);

  const [profile, setProfile] = useState<any>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Loading & Execution states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'decision' | 'proposal' | 'trace'>('decision');
  const [setupSkills, setSetupSkills] = useState('');
  const [setupMinPay, setSetupMinPay] = useState('');
  const [setupNever, setSetupNever] = useState('');
  const [setupSkipped, setSetupSkipped] = useState(false);
  const [savingSetup, setSavingSetup] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [proposalText, setProposalText] = useState('');
  const [guestBlocked, setGuestBlocked] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef<HTMLDivElement>(null);

  // Paywall state
  const { isSignedIn, isLoaded } = useAuth();
  // Free checks left today (5 a day, resets local midnight).
  const [freeLeft, setFreeLeft] = useState<number | null>(null);
  const [freeLabel, setFreeLabel] = useState<string | null>(null);
  const [resetLabel, setResetLabel] = useState<string | null>(null);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const analyzingRef = useRef(false);

  const applyFreeChecks = useCallback((data: any) => {
    if (data?.freeChecks) {
      setFreeLeft(data.freeChecks.remaining);
      setFreeLabel(data.freeChecksLabel || null);
      setResetLabel(data.freeChecks.resetLabel || null);
    }
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    fetch('/api/opportunities/analyze', { headers: { 'x-omnibid-timezone': timeZone } })
      .then((res) => res.json())
      .then(applyFreeChecks)
      .catch(() => {});
  }, [isSignedIn, applyFreeChecks, timeZone]);

  // Guest draft: keep pasted text after refresh/back. Browser only, never sent to server.
  const draftRestoredRef = useRef(false);
  useEffect(() => {
    if (!isLoaded || isSignedIn || draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    try {
      if (sessionStorage.getItem('omnibid_inspect_job')) return;
      const raw = sessionStorage.getItem('omnibid_guest_draft');
      if (!raw) return;
      const draft = JSON.parse(raw) as { title?: string; description?: string };
      if (draft.title) setTitle(draft.title);
      if (draft.description) setDescription(draft.description);
    } catch { /* bad draft: ignore, start clean */ }
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isLoaded || isSignedIn || !draftRestoredRef.current) return;
    try {
      if (!title.trim() && !description.trim()) {
        sessionStorage.removeItem('omnibid_guest_draft');
      } else {
        sessionStorage.setItem('omnibid_guest_draft', JSON.stringify({ title, description }));
      }
    } catch { /* storage full/blocked: typing still works */ }
  }, [isLoaded, isSignedIn, title, description]);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile');
      const data = await res.json();
      if (data.success && data.profile) {
        setProfile(data.profile);
      } else {
        setProfile(null);
      }
    } catch {
      console.warn('Could not load profile');
    } finally {
      setProfileLoaded(true);
    }
  }, []);

  // Fetch active default profile on mount
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Honest progress while checking (verdict first, proposal after).
  useEffect(() => {
    if (!isAnalyzing) return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [isAnalyzing]);

  // Verdict arrives first; proposal draft is written in the background.
  // Poll until it lands (about 90 seconds max), then stop quietly.
  useEffect(() => {
    if (!result?.proposalPending || result?.proposal || !result?.opportunityId) return;
    let tries = 0;
    const t = setInterval(async () => {
      tries++;
      if (tries > 30) { clearInterval(t); return; }
      try {
        const res = await fetch(`/api/opportunities/proposal?id=${result.opportunityId}`);
        const data = await res.json();
        if (data?.proposal) {
          clearInterval(t);
          setResult((r: any) => (r ? { ...r, proposal: data.proposal, proposalPending: false } : r));
        }
      } catch { /* keep polling */ }
    }, 3000);
    return () => clearInterval(t);
  }, [result?.proposalPending, result?.proposal, result?.opportunityId]);

  // Bring the answer into view, especially on mobile.
  useEffect(() => {
    if (result && !isAnalyzing) {
      setProposalText(result.proposal?.content || '');
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [result, isAnalyzing]);

  // Check for benchmark inspection
  useEffect(() => {    try {
      const stored = sessionStorage.getItem('omnibid_inspect_job');
      if (stored) {
        const job = JSON.parse(stored);
        setTitle(job.title || '');
        setDescription(job.description || '');
        setBudget(job.budget ? String(job.budget) : '');
        setHourlyMin(job.hourlyMin ? String(job.hourlyMin) : '');
        setHourlyMax(job.hourlyMax ? String(job.hourlyMax) : '');
        if (job.client) {
          setShowAdvanced(true);
          setClientLocation(job.client.location || '');
          setClientSpend(job.client.totalSpend ? String(job.client.totalSpend) : '');
          setClientRating(job.client.feedbackScore ? String(job.client.feedbackScore) : '');
        }
        sessionStorage.removeItem('omnibid_inspect_job');

        setTimeout(() => {
          const targetDesc = job?.description ?? description;
          if (!targetDesc || !targetDesc.trim()) {
            setError('Please paste a job description.');
            return;
          }

          setIsAnalyzing(true);
          setError(null);
          setResult(null);
          setCopied(false);

          if (!isSignedIn) {
            const outcome = guestSampleOutcome(targetDesc, PRESETS.map((x) => x.data.description));
            setTimeout(() => {
              if (outcome === 'sample') {
                setResult(DEMO_RESULT);
                setActiveTab('decision');
              } else {
                setGuestBlocked(true);
              }
              setIsAnalyzing(false);
            }, 600);
            return;
          }

          const payload = {
            title: (job?.title ?? title)?.trim() || undefined,
            description: targetDesc.trim(),
            platform: 'MANUAL',
            budget: job?.budget !== undefined ? (job.budget ? parseFloat(job.budget) : undefined) : (budget ? parseFloat(budget) : undefined),
            hourlyMin: job?.hourlyMin !== undefined ? (job.hourlyMin ? parseFloat(job.hourlyMin) : undefined) : (hourlyMin ? parseFloat(hourlyMin) : undefined),
            hourlyMax: job?.hourlyMax !== undefined ? (job.hourlyMax ? parseFloat(job.hourlyMax) : undefined) : (hourlyMax ? parseFloat(hourlyMax) : undefined),
            client: clientSpend || clientRating || clientHires || clientVerified || clientLocation ? {
              location: clientLocation || undefined,
              totalSpend: clientSpend ? Number(clientSpend) : undefined,
              feedbackScore: clientRating ? Number(clientRating) : undefined,
              hires: clientHires ? Number(clientHires) : undefined,
              paymentVerified: clientVerified || undefined
            } : undefined,
            profile: profile ? profile : undefined,
          };

          fetch('/api/opportunities/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-omnibid-timezone': timeZone },
            body: JSON.stringify(payload),
          })
            .then((res) => res.json())
            .then((data) => {
              applyFreeChecks(data);
              if (!data.success) {
                throw new Error(data.error || 'Check failed. Please try again in a minute.');
              }
              setResult(data);
              setActiveTab('decision');
            })
            .catch((err) => {
              setError(err?.message || 'Check failed. Please try again in a minute.');
            })
            .finally(() => {
              setIsAnalyzing(false);
            });
        }, 150);
      }
    } catch {
      // ignore
    }
  }, [
    applyFreeChecks,
    budget,
    clientLocation,
    clientRating,
    clientSpend,
    clientHires,
    clientVerified,
    description,
    hourlyMax,
    hourlyMin,
    isSignedIn,
    profile,
    timeZone,
    title,
  ]);

  const loadPreset = (preset: Preset) => {
    setTitle(preset.data.title);
    setDescription(preset.data.description);
    setBudget(preset.data.budget ? String(preset.data.budget) : '');
    setHourlyMin(preset.data.hourlyMin ? String(preset.data.hourlyMin) : '');
    setHourlyMax(preset.data.hourlyMax ? String(preset.data.hourlyMax) : '');
    
    if (preset.data.client) {
      setClientLocation(preset.data.client.location || '');
      setClientSpend(preset.data.client.totalSpend ? String(preset.data.client.totalSpend) : '');
      setClientRating(preset.data.client.feedbackScore ? String(preset.data.client.feedbackScore) : '');
    } else {
      setClientLocation('');
      setClientSpend('');
      setClientRating('');
    }
    setResult(null);
    setError(null);
    setGuestBlocked(false);
  };

  const needsSetup = Boolean(isSignedIn && profileLoaded && (!profile || profile.isDefault));
  // Good profile = relevant answer. Nudge, never block checking.
  const profileNudge = isSignedIn && profileLoaded && profile && !profile.isDefault ? profileNudgeText(profile) : null;

  async function saveSetup(thenCheck: boolean) {
    if (!setupSkills.trim()) {
      setSetupError('Add at least one skill, for example: React, TypeScript.');
      return;
    }
    setSavingSetup(true);
    setSetupError(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-omnibid-timezone': timeZone },
        body: JSON.stringify({
          primarySkills: setupSkills.split(',').map((x) => x.trim()).filter(Boolean),
          minProjectBudget: setupMinPay ? parseFloat(setupMinPay) : null,
          excludedTechnologies: setupNever.split(',').map((x) => x.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Could not save. Please try again.');
      setProfile(data.profile);
      setSetupSkipped(false);
      if (thenCheck && description.trim()) {
        setTimeout(() => executeTriage(undefined, data.profile), 50);
      }
    } catch (err: any) {
      setSetupError(err.message || 'Could not save. Please try again.');
    } finally {
      setSavingSetup(false);
    }
  }

  async function executeTriage(customPayload?: any, profileOverride?: any) {
    if (analyzingRef.current) return; // double-tap
    const targetDesc = customPayload?.description ?? description;
    if (!targetDesc || !targetDesc.trim()) {
      setError('Please paste a job description.');
      return;
    }

    if (needsSetup && !setupSkipped && !profileOverride) {
      setError('First, answer the 3 quick questions above — or tap "Skip for now".');
      setupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    analyzingRef.current = true;
    setIsAnalyzing(true);
    setError(null);
    setResult(null);
    setCopied(false);
    setGuestBlocked(false);

    if (!isSignedIn) {
      const outcome = guestSampleOutcome(targetDesc, PRESETS.map((x) => x.data.description));
      setTimeout(() => {
        if (outcome === 'sample') {
          setResult(DEMO_RESULT);
          setActiveTab('decision');
        } else {
          // Guest pasted/edited own text: never show sample APPLY next to it.
          setGuestBlocked(true);
        }
        analyzingRef.current = false;
        setIsAnalyzing(false);
      }, 600);
      return;
    }

    try {
      const payload = {
        title: (customPayload?.title ?? title)?.trim() || undefined,
        description: targetDesc.trim(),
        platform: 'MANUAL',
        budget: customPayload?.budget !== undefined ? (customPayload.budget ? parseFloat(customPayload.budget) : undefined) : (budget ? parseFloat(budget) : undefined),
        hourlyMin: customPayload?.hourlyMin !== undefined ? (customPayload.hourlyMin ? parseFloat(customPayload.hourlyMin) : undefined) : (hourlyMin ? parseFloat(hourlyMin) : undefined),
        hourlyMax: customPayload?.hourlyMax !== undefined ? (customPayload.hourlyMax ? parseFloat(customPayload.hourlyMax) : undefined) : (hourlyMax ? parseFloat(hourlyMax) : undefined),
        client: clientSpend || clientRating || clientHires || clientVerified || clientLocation ? {
          location: clientLocation || undefined,
          totalSpend: clientSpend ? Number(clientSpend) : undefined,
          feedbackScore: clientRating ? Number(clientRating) : undefined,
          hires: clientHires ? Number(clientHires) : undefined,
          paymentVerified: clientVerified || undefined
        } : undefined,
        profile: profileOverride || profile || undefined,
      };

      const res = await fetch('/api/opportunities/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-omnibid-timezone': timeZone },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      applyFreeChecks(data);
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Check failed. Please try again in a minute.');
      }

      setResult({ ...data, usedSampleProfile: needsSetup && setupSkipped && !profileOverride });
      setActiveTab('decision');
    } catch (err: any) {
      setError(err?.message || 'Check failed. Please try again in a minute.');
    } finally {
      analyzingRef.current = false;
      setIsAnalyzing(false);
    }
  }

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    executeTriage();
  };

  const copyProposalToClipboard = () => {
    if (proposalText) {
      navigator.clipboard.writeText(proposalText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const recommendation = result?.recommendation;

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <Navigation />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center" aria-live="polite">
          <p className="text-lg font-bold">Loading your checker…</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">One moment while we check your sign-in.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-amber-300 selection:text-slate-900 transition-colors duration-200">
      <Navigation />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
        {/* Top Header & Active Profile Banner */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-slate-900/80 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-xl backdrop-blur-md">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-warning bg-warning/10 px-2.5 py-0.5 rounded-full border border-warning/20">
                Check a job
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Paste text. Get a clear answer.</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Should you apply to this job?
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Paste a job. OmniBid checks it against your skills and pay, then says Apply, Maybe, or Skip — and why.
            </p>
          </div>

          {/* Active Profile Warning */}
          {profileLoaded && !isSignedIn && (
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 mt-3">
              You are not signed in, so this page shows a <strong>sample result</strong> — not a check of your job.{' '}
              <Link href="/sign-in" className="inline-flex min-h-[44px] items-center underline font-bold">Sign in — 5 free checks a day</Link>
            </div>
          )}
          {profileLoaded && isSignedIn && (!profile || profile.isDefault) && (
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 mt-3">
              Answer 3 quick questions below so checks match you, not a sample profile.
            </div>
          )}
          {profileNudge && (
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 mt-3">
              {profileNudge}{' '}
              <Link href="/profile" className="underline">Complete your profile</Link>
            </div>
          )}
        </div>


        {/* 60-second setup for signed-in users without a profile */}
        {needsSetup && !setupSkipped && (
          <div ref={setupRef} className="order-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">3 quick questions (about 60 seconds)</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">So the check matches you — your skills, your pay, your no-go jobs.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">1. Your main skills</label>
                <input type="text" value={setupSkills} onChange={(e) => setSetupSkills(e.target.value)}
                  placeholder="React, TypeScript, Node.js"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-warning" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">2. Lowest pay you accept for one job ($)</label>
                <input type="number" min="0" value={setupMinPay} onChange={(e) => setSetupMinPay(e.target.value)}
                  placeholder="e.g. 500 for one job (not per hour)"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-warning" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">3. Jobs you never want</label>
                <input type="text" value={setupNever} onChange={(e) => setSetupNever(e.target.value)}
                  placeholder="WordPress, PHP"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-warning" />
              </div>
            </div>
            {setupError && <p className="text-xs text-danger dark:text-rose-300">{setupError}</p>}
            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" disabled={savingSetup} onClick={() => saveSetup(true)}
                className="btn-main min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-sm">
                {savingSetup ? 'Saving…' : description.trim() ? 'Save and check this job' : 'Save my answers'}
              </button>
              <button type="button" onClick={() => setSetupSkipped(true)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm">
                Skip for now
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">If you skip, the check uses a sample profile and the result will say so.</p>
          </div>
        )}
        {needsSetup && setupSkipped && (
          <div className="order-2 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800">
            Using a sample profile for now.{' '}
            <button type="button" className="underline" onClick={() => setSetupSkipped(false)}>Answer the 3 questions</button>
          </div>
        )}

        {/* Sample jobs — above the paste box for guests, below for signed-in */}
        <div className={`${isSignedIn ? 'order-4' : 'order-2'} space-y-2`}>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{isSignedIn ? 'Or try a sample job:' : 'Try a sample job first — no sign-in needed:'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRESETS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => loadPreset(p)}
                className="text-left p-3.5 rounded-xl bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all group flex flex-col justify-between shadow-sm dark:shadow-none"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200 group-hover:text-warning dark:group-hover:text-warning transition-colors">
                      {p.label}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${p.badgeColor}`}>
                      {p.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {p.data.description.substring(0, 100)}...
                  </p>
                </div>
                <span className="text-xs text-amber-800 dark:text-amber-300 font-semibold mt-2 flex items-center gap-1">
                  Use this sample →
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Main Workspace Layout */}
        <div className="order-3 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Input Form (5 cols) */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-xl space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <span>Paste the job</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">Paste text only</span>
            </h2>

            <form onSubmit={handleAnalyze} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Job text (needed)
                </label>
                <textarea
                  rows={8}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Paste the full job post here — text only, not a link."
                  aria-describedby="job-text-count"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-warning font-mono leading-relaxed"
                />
                <p id="job-text-count" aria-live="polite" className={`mt-1.5 text-xs ${description.length > JOB_TEXT_MAX_CHARS ? 'font-bold text-danger dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}>
                  {description.length.toLocaleString()} / 50,000 letters.
                  {description.length > JOB_TEXT_MAX_CHARS
                    ? ' Too long — please shorten it before checking.'
                    : description.length > JOB_TEXT_FULL_READ_CHARS
                      ? ' Over 20,000 letters, the end may not be fully read. Shorter is better.'
                      : ' Keep it under 20,000 letters so the full job is read.'}
                </p>
              </div>


              {/* Collapsible Advanced Info (Client / Hourly) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="min-h-[44px] text-sm text-slate-600 dark:text-slate-400 hover:text-warning dark:hover:text-warning flex items-center gap-1 font-medium transition-colors"
                >
                  <span>{showAdvanced ? '▾ Hide details' : '▸ Add details (optional)'}</span>
                </button>

                {showAdvanced && (
                  <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Job title (optional)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Next.js Developer"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-base sm:text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-warning"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Budget in the job ($, if stated)
                  </label>
                  <input
                    type="number"
                    value={budget}
                    onChange={e => setBudget(e.target.value)}
                    placeholder="e.g. 3500"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-base sm:text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-warning"
                  />
                </div>
              </div>
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Hourly Min ($/hr)</label>
                        <input
                          type="number"
                          value={hourlyMin}
                          onChange={e => setHourlyMin(e.target.value)}
                          placeholder="45"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Hourly Max ($/hr)</label>
                        <input
                          type="number"
                          value={hourlyMax}
                          onChange={e => setHourlyMax(e.target.value)}
                          placeholder="80"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Client Location</label>
                        <input
                          type="text"
                          value={clientLocation}
                          onChange={e => setClientLocation(e.target.value)}
                          placeholder="e.g. USA"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Client Spend ($)</label>
                        <input
                          type="number"
                          value={clientSpend}
                          onChange={e => setClientSpend(e.target.value)}
                          placeholder="e.g. 25000"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Rating (1-5)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={clientRating}
                          onChange={e => setClientRating(e.target.value)}
                          placeholder="e.g. 4.9"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Client hires</label>
                        <input type="number" value={clientHires} onChange={e => setClientHires(e.target.value)} placeholder="e.g. 18" className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-200" />
                      </div>
                      <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <input type="checkbox" checked={clientVerified} onChange={e => setClientVerified(e.target.checked)} /> Payment verified
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-danger/10 border border-danger/30 text-danger dark:text-rose-300 text-xs">
                  {error}{' '}
                  <button type="submit" className="inline-flex min-h-[44px] items-center underline font-bold">Try again</button>
                </div>
              )}

              {!isSignedIn && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                  Sample only: without sign-in you will see an example result, not a check of this job.
                  {description.trim() && <> <Link href="/sign-in" className="inline-flex min-h-[44px] items-center underline font-bold">Sign in to check THIS job</Link></>}
                </p>
              )}
              {isSignedIn && freeLabel && (
                <p className="text-center text-xs font-semibold text-slate-600 dark:text-slate-300" aria-live="polite">
                  {freeLabel}{resetLabel ? ` · ${resetLabel}` : ''}
                  {freeLeft === 0 && (
                    <>
                      {' — come back tomorrow, or '}
                      <a href="mailto:ghulammustafa.mf@gmail.com?subject=OmniBid%20waitlist%3A%20more%20checks" className="inline-flex min-h-[44px] items-center underline font-bold">
                        join the waitlist for more checks
                      </a>
                    </>
                  )}
                </p>
              )}
              <button
                type="submit"
                disabled={isAnalyzing || (isSignedIn && freeLeft === 0)}
                className="btn-main w-full py-3.5 px-4 rounded-xl font-extrabold text-sm transition-all flex items-center justify-center gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>{isSignedIn ? 'Checking… verdict in a few seconds. Saved in My checks when done.' : 'Loading sample result…'}</span>
                  </>
                ) : (
                  <>
                    <span></span>
                    <span>{isSignedIn ? 'Check this job — verdict in a few seconds' : 'See a sample result'}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* RIGHT: Triage Decision & Proposal Engine (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Empty State when no analysis has run */}
            {!result && !isAnalyzing && !guestBlocked && (
              <div className="bg-white/60 dark:bg-slate-900/40 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-12 text-center space-y-4 shadow-sm dark:shadow-none">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-warning/10 border border-warning/20 text-warning flex items-center justify-center text-2xl font-bold shadow-inner">
                  
                </div>
                <div className="max-w-md mx-auto space-y-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Your answer will show here
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Paste a job and tap Check. You will get Apply, Maybe, or Skip — with the reasons in plain words.
                  </p>
                </div>
              </div>
            )}

            {/* Guest pasted own text: plain notice, no sample verdict */}
            {guestBlocked && !isAnalyzing && (
              <div ref={resultRef} className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm" role="status">
                <span className="inline-block text-xs font-bold uppercase tracking-wider bg-amber-100 text-slate-900 dark:bg-amber-400/15 dark:text-amber-200 border border-amber-300 dark:border-amber-400/30 px-2.5 py-1 rounded-full">Sample only</span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Sample only. Not a result for your job.</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  We did not check the text you pasted, so we will not show an Apply, Maybe, or Skip answer for it.
                  Not saved — sign in to save and get a real check of this job.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Link href="/sign-in" className="btn-main inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm">Sign in — 5 free checks a day</Link>
                  <button type="button" onClick={() => { setGuestBlocked(false); loadPreset(PRESETS[0]); }} className="btn-quiet inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm">See a sample job instead</button>
                </div>
              </div>
            )}

            {/* Progress steps */}
            {isAnalyzing && (
              <div ref={resultRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm" aria-live="polite">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{isSignedIn ? 'Checking this job…' : 'Loading sample result…'}</h3>
                <ol className="space-y-2.5 text-sm">
                  {(isSignedIn ? ['Reading the job', 'Checking fit with your skills', 'Checking client and pay', 'Writing your answer'] : ['Loading sample job', 'Loading sample profile', 'Loading sample answer', 'Loading sample draft']).map((step, i) => {
                    const active = Math.min(3, Math.floor(elapsed / 3));
                    return (
                      <li key={step} className={i < active ? 'text-success font-semibold' : i === active ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-400 dark:text-slate-500'}>
                        {i < active ? '✓ ' : i === active ? '… ' : '○ '}{step}
                      </li>
                    );
                  })}
                </ol>
                <p className="text-xs text-slate-500 dark:text-slate-400">Verdict in a few seconds. Clear skip jobs answer instantly. Proposal writes after.</p>
              </div>
            )}

            {/* Complete Result View */}
            {result && !isAnalyzing && (
              <div ref={resultRef} className="space-y-6 scroll-mt-24">
                {profileNudge && !result.isDemo && (
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800">
                    {profileNudge}{' '}
                    <Link href="/profile" className="underline">Complete your profile</Link>
                  </div>
                )}
                {result.usedSampleProfile && (
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800">
                    This check used a <strong>sample profile</strong>, not your skills and pay. Answer the 3 quick questions above for a check that matches you.
                  </div>
                )}

                {/* DEMO BANNER */}
                {result.isDemo && (
                  <div className="bg-amber-100 dark:bg-warning/10 border-b border-amber-200 dark:border-warning/20 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl"></span>
                      <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">
                        <strong>Sample only. Not a result for your job.</strong> Sample profile. Not saved{isSignedIn ? ' — check your own job to save a real result.' : ' — sign in to save and check your own job.'}
                      </p>
                    </div>
                    {isSignedIn ? (
                      <Link href="/analyzer" className="btn-main whitespace-nowrap px-4 py-2 font-bold text-sm rounded-lg transition-all inline-flex items-center min-h-[44px]">
                        Check a job
                      </Link>
                    ) : (
                      <SignInButton mode="modal" fallbackRedirectUrl="/analyzer">
                        <button className="btn-main whitespace-nowrap px-4 py-2 font-bold text-sm rounded-lg transition-all min-h-[44px]">
                          Sign In Now
                        </button>
                      </SignInButton>
                    )}
                  </div>
                )}

                {/* Tabs: Answer | Proposal | How we checked */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <button
                    onClick={() => setActiveTab('decision')}
                    className={`px-2 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all min-h-[44px] text-center flex items-center justify-center ${
                      activeTab === 'decision'
                        ? 'btn-main shadow-md'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    1. Answer
                  </button>

                  {(result.proposal || recommendation !== 'SKIP') && (
                    <button
                      onClick={() => setActiveTab('proposal')}
                      className={`px-2 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all min-h-[44px] text-center flex items-center gap-1.5 ${
                        activeTab === 'proposal'
                          ? 'btn-main shadow-md'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>2. Proposal</span>
                      {result.proposal && (
                        <span className="hidden sm:inline text-xs font-bold bg-amber-100 text-slate-900 dark:bg-amber-400/15 dark:text-amber-200 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-400/30">
                          {result.isDemo ? 'Sample draft' : 'Draft ready'}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    onClick={() => setActiveTab('trace')}
                    className={`px-2 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all min-h-[44px] text-center flex items-center justify-center ${
                      activeTab === 'trace'
                        ? 'btn-main shadow-md'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {result.proposal || recommendation !== 'SKIP' ? '3. How' : '2. How'}
                  </button>
                </div>

                {/* TAB 1: DECISION & SCORECARD */}
                {activeTab === 'decision' && (
                  <div className="space-y-6">
                    {/* Hero Decision Banner */}
                    <div className={`p-6 rounded-2xl border shadow-xl ${
                      recommendation === 'APPLY'
                        ? 'bg-success/10 dark:bg-emerald-950/40 border-success/30 dark:border-success/40 text-emerald-900 dark:text-emerald-300'
                        : recommendation === 'MAYBE'
                        ? 'bg-warning/10 dark:bg-amber-950/40 border-warning/30 dark:border-warning/40 text-amber-900 dark:text-amber-300'
                        : 'bg-danger/10 dark:bg-rose-950/40 border-danger/30 dark:border-danger/40 text-rose-900 dark:text-rose-300'
                    }`}>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`text-2xl sm:text-3xl font-black px-4 py-1.5 rounded-xl border ${
                            recommendation === 'APPLY'
                              ? 'bg-success text-slate-950 border-success shadow-lg shadow-success/20'
                              : recommendation === 'MAYBE'
                              ? 'bg-amber-400 text-slate-900 border-amber-400 shadow-lg shadow-amber-400/20'
                              : 'bg-danger text-white border-danger shadow-lg shadow-danger/20'
                          }`}>
                            {recommendation}
                          </span>
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                              How sure we are
                            </div>
                            <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                              {Math.round((result.confidence || 0.9) * 100)}% Confidence
                            </div>
                          </div>
                        </div>

                        {recommendation === 'APPLY' && result.proposal && (
                          <button
                            onClick={() => setActiveTab('proposal')}
                            className="px-4 py-2 bg-success hover:bg-success text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-success/20"
                          >
                            {result.isDemo ? 'See sample proposal →' : 'See your proposal →'}
                          </button>
                        )}
                      </div>

                      <p className="mt-4 text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed border-t border-slate-200 dark:border-slate-800/60 pt-3">
                        {result.summary || result.reason}
                      </p>
                    </div>


                    {/* Clear next step */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 shadow-sm">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Your next step</h4>
                      {recommendation === 'APPLY' && result.isDemo && (
                        <p className="text-sm text-slate-700 dark:text-slate-300">This is a sample answer for a sample job. {isSignedIn ? 'Check your own job before you apply.' : 'Sign in to check your own job before you apply.'}</p>
                      )}
                      {recommendation === 'APPLY' && !result.isDemo && (
                        <p className="text-sm text-slate-700 dark:text-slate-300">This job looks worth it. {result.proposal ? 'Open the Proposal tab, make it yours, copy it, and apply.' : 'Apply soon — good jobs fill fast.'}</p>
                      )}
                      {recommendation === 'MAYBE' && (
                        <div className="text-sm text-slate-700 dark:text-slate-300 space-y-2">
                          <p>Not clear yet. Ask the client these before you spend time or connects (Upwork application credits):</p>
                          <ul className="list-disc pl-5 space-y-1">
                            {(result.unknowns?.length > 0 ? unknownsToQuestions(result.unknowns, 3, description) : ['What is the exact budget?', 'What does finished work look like?']).map((q: string, i: number) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ul>
                          <p>{result.proposal ? 'If the answers look good, your proposal draft is ready in the Proposal tab.' : 'Your proposal draft will be in the Proposal tab once answers look good.'}</p>
                        </div>
                      )}
                      {recommendation === 'SKIP' && (
                        <p className="text-sm text-slate-700 dark:text-slate-300">Skip this one and save your time and connects (Upwork application credits). Paste the next job to check it.</p>
                      )}
                    </div>

                    {/* Score cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {/* Skills match */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl space-y-1 shadow-sm">
                        <div className="text-xs uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Skills match</div>
                        <div className="text-2xl font-black text-slate-900 dark:text-amber-300">
                          {result.scores?.technicalFit ?? 0}
                          <span className="text-xs text-slate-400 dark:text-slate-500 font-normal"> / 100</span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {result.scores?.technicalFit > 75 ? 'Strong match' : (result.scores?.technicalFit > 40 ? 'Okay match' : result.scores?.technicalFit > 0 ? 'Weak match' : 'Not enough signal')}
                        </div>
                      </div>

                      {/* Economic Quality */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl space-y-1 shadow-sm">
                        <div className="text-xs uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Pay</div>
                        <div className={`text-xl font-black ${recommendation === 'SKIP' ? 'text-danger' : 'text-success'}`}>
                          {result.economics?.budget
                            ? `${result.economics.currency ? result.economics.currency + ' ' : '$'}${Number(result.economics.budget).toLocaleString()}`
                            : result.economics?.status === 'OBSERVED' ? 'Rate stated' : 'Estimate'}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {result.economics?.effectiveHourlyRate ? `~$${result.economics.effectiveHourlyRate}/hr` : result.economics?.budget ? 'Budget stated' : 'Pay not stated'}
                          {result.economics?.rateBasis && (
                            <span className="block mt-0.5">{result.economics.rateBasis}</span>
                          )}
                        </div>
                      </div>

                      {/* Client risk */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl space-y-1 shadow-sm">
                        <div className="text-xs uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Client risk</div>
                        <div className={`text-xl font-black ${
                          result.scores?.clientRisk === 'UNKNOWN' ? 'text-slate-500 dark:text-slate-400' :
                          result.scores?.clientRisk === 'HIGH' ? 'text-danger' : 'text-success'
                        }`}>
                          {result.scores?.clientRisk || 'UNKNOWN'}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {result.scores?.clientRisk === 'UNKNOWN' ? 'No history provided'
                            : result.scores?.clientRisk === 'LOW' ? 'Low risk — high trust'
                            : result.scores?.clientRisk === 'HIGH' ? 'High risk — check carefully'
                            : 'Some history — check first'}
                        </div>
                      </div>

                      {/* Job clarity */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl space-y-1 shadow-sm">
                        <div className="text-xs uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Work clear?</div>
                        <div className="text-xl font-black text-blue-600 dark:text-blue-400">
                          {result.scores?.scopeClarity || 'MEDIUM'}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Is the work clear?
                        </div>
                      </div>
                    </div>

                    {/* 3 Detail Cards: Why / Unknowns / Risks */}
                    <div className="space-y-4">
                      {/* WHY Drivers */}
                      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 shadow-sm">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-success flex items-center gap-1.5">
                          <span>✓</span> Why:
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {dedupeWhyAgainstRisks(result.positiveEvidence?.length > 0 ? result.positiveEvidence : result.reasons || [result.reason], result.risks).map((r: string, idx: number) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-success font-bold">•</span>
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* UNKNOWNS Card */}
                      {result.unknowns && result.unknowns.length > 0 && recommendation !== 'MAYBE' && (
                        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 shadow-sm">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span>ℹ️</span> What we do not know yet:
                          </h4>
                          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                            {dedupeUnknowns(result.unknowns).map((u: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-slate-400 dark:text-slate-500 font-bold">•</span>
                                <span>{u}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* RISKS Card */}
                      {result.risks && dedupeAcrossSections({ unknowns: result.unknowns, risks: result.risks }).risks.length > 0 && (
                        <div className="bg-white dark:bg-slate-900/90 border border-rose-300 dark:border-danger/20 rounded-xl p-5 space-y-2 shadow-sm">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-danger flex items-center gap-1.5">
                            <span>⚠️</span> Watch out for:
                          </h4>
                          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                            {dedupeAcrossSections({ unknowns: result.unknowns, risks: result.risks }).risks.map((risk: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-danger font-bold">•</span>
                                <span>{risk}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: PROPOSAL */}
                {activeTab === 'proposal' && !result.proposal && recommendation !== 'SKIP' && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Your proposal</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
{result.proposalPending
                        ? 'Writing your proposal now — your verdict is ready in the first tab. This draft will appear here in a few seconds.'
                        : 'No draft yet for this check. Ask the client these first — if answers look good, run the check again and your draft will be here.'}
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {unknownsToQuestions(result.unknowns, 3, description).map((q: string, i: number) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {activeTab === 'proposal' && result.proposal && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="hidden sm:inline text-xs font-bold bg-amber-100 text-slate-900 dark:bg-amber-400/15 dark:text-amber-200 px-2.5 py-0.5 rounded border border-amber-300 dark:border-amber-400/30">
                            {result.isDemo ? 'Sample profile — not saved' : result.usedSampleProfile ? 'Sample profile' : 'Checked against your profile'}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">{result.isDemo ? 'Not saved — sign in to save' : 'Only claims we can support'}</span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                          {result.isDemo ? 'Sample proposal draft' : 'Your proposal'}
                        </h3>
                      </div>

                      <button
                        onClick={copyProposalToClipboard}
                        className="btn-main px-4 py-2 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 self-start sm:self-auto"
                      >
                        {copied ? '✓ Copied!' : result.isDemo ? 'Copy sample draft' : 'Copy proposal'}
                      </button>
                    </div>

                    {/* Proposal Body */}
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Fill the [brackets] before sending. Edit here, then copy:</label>
                    <textarea
                      value={proposalText}
                      onChange={(e) => setProposalText(e.target.value)}
                      rows={14}
                      className="w-full bg-slate-50 dark:bg-slate-950 p-5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-base sm:text-sm leading-relaxed shadow-inner focus:outline-none focus:border-warning"
                    />

                    {/* Evidence & Human Approval Link */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800/80 text-xs">
                      <div className="text-slate-600 dark:text-slate-400">
                        <span className="font-bold text-slate-800 dark:text-slate-200">You stay in control:</span> OmniBid never sends anything for you.
                      </div>
                      {result.opportunityId && result.opportunityId !== 'demo' && (
                        <Link
                          href={`/traces/${result.opportunityId}`}
                          className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold rounded-lg transition-all self-start sm:self-auto shrink-0 flex items-center gap-1"
                        >
                          See saved versions ›
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: HOW WE CHECKED */}
                {activeTab === 'trace' && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-sm">
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          How we checked
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          The checks behind this answer, step by step.
                        </p>
                      </div>
                      <Link
                        href={`/traces/${result.opportunityId}`}
                        className="text-xs text-warning hover:underline font-semibold"
                      >
                        See full details →
                      </Link>
                    </div>

                    {/* Telemetry runs */}
                    <div className="space-y-3">
                      {result.opportunity?.agentRuns?.map((agent: any) => (
                        <div key={agent.id} className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white">{agent.agentName}</span>
                            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400 font-mono">({agent.model})</span>
                          </div>
                          <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400 font-mono text-xs">
                            {agent.durationMs && <span>took {(agent.durationMs / 1000).toFixed(1)}s</span>}
                            <span className="text-success">✓ OK</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>

        </div>

      </main>
    </div>
  );
}
