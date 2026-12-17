'use client';

import React, { useState } from 'react';
import { 
  updateProposalDraft, 
  regenerateProposalAction, 
  restoreProposalRevision 
} from '@/app/actions';

export interface ProposalRevisionItem {
  id: string;
  version: number;
  content: string;
  source: string;
  userGuidance?: string | null;
  evidenceUsed?: string | null;
  claimWarnings?: string | null;
  qualityScore?: number | null;
  createdAt: Date | string;
}

export interface ProposalReviewEditorProps {
  opportunityId: string;
  initialProposal?: {
    id: string;
    content: string;
    status: string;
    activeVersion?: number;
    evidenceUsed?: string | null;
    claimWarnings?: string | null;
    qualityScore?: number | null;
    revisions?: ProposalRevisionItem[];
  } | null;
  jobPosting?: {
    title: string;
    description: string;
    skills: string;
    budget?: number | null;
    hourlyMin?: number | null;
    hourlyMax?: number | null;
  } | null;
  isDemo?: boolean;
}

export default function ProposalReviewEditor({
  opportunityId,
  initialProposal,
  jobPosting,
  isDemo = false,
}: ProposalReviewEditorProps) {
  const [content, setContent] = useState(initialProposal?.content || '');
  const [status, setStatus] = useState(initialProposal?.status || 'DRAFT');
  const [activeVersion, setActiveVersion] = useState(initialProposal?.activeVersion || 1);
  const [revisions, setRevisions] = useState<ProposalRevisionItem[]>(initialProposal?.revisions || []);
  const [userGuidance, setUserGuidance] = useState('');
  const [showGuidanceInput, setShowGuidanceInput] = useState(false);
  const [compareVersion, setCompareVersion] = useState<number | null>(null);
  const [showJobDetails, setShowJobDetails] = useState(false);

  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Parse claim warnings if present
  let parsedWarnings: { claim: string; reason: string; severity?: string }[] = [];
  if (initialProposal?.claimWarnings) {
    try {
      const parsed = JSON.parse(initialProposal.claimWarnings);
      if (Array.isArray(parsed)) parsedWarnings = parsed;
    } catch {}
  }

  // Parse evidence citations if present
  let parsedEvidence: string[] = [];
  if (initialProposal?.evidenceUsed) {
    try {
      const parsed = JSON.parse(initialProposal.evidenceUsed);
      if (Array.isArray(parsed)) parsedEvidence = parsed;
    } catch {}
  }

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const readingTimeSec = Math.round((wordCount / 200) * 60);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ text, type });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const handleCopy = () => {
    if (!content) return;
    navigator.clipboard.writeText(content);
    setCopied(true);
    showNotification('Proposal text copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSaveDraft = async (newStatus: string = status) => {
    if (isDemo) {
      setStatus(newStatus);
      showNotification('Demo proposal updated locally.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateProposalDraft(opportunityId, content, newStatus);
      if (res.success) {
        setStatus(res.status);
        if (res.version) {
          setActiveVersion(res.version);
          // Add local revision
          const newRev: ProposalRevisionItem = {
            id: `rev-${res.version}`,
            version: res.version,
            content,
            source: 'USER_EDITED',
            createdAt: new Date(),
          };
          setRevisions(prev => [newRev, ...prev.filter(r => r.version !== res.version)]);
        }
        showNotification(
          newStatus === 'APPROVED' 
            ? '✓ Proposal marked as Approved! (You retain full control to send)' 
            : newStatus === 'SUBMITTED' 
            ? '✓ Proposal marked as Submitted on platform.' 
            : '✓ Draft saved successfully.'
        );
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to save proposal draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    if (isDemo) {
      showNotification('Sign in to regenerate proposals with customized guidance.', 'error');
      return;
    }

    setRegenerating(true);
    try {
      const res = await regenerateProposalAction(opportunityId, userGuidance.trim() || undefined);
      if (res.success && res.proposal?.content) {
        setContent(res.proposal.content);
        setUserGuidance('');
        setShowGuidanceInput(false);
        showNotification('✓ Proposal regenerated with tailored technical approach!');
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to regenerate proposal', 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const handleRestoreVersion = async (version: number) => {
    if (isDemo) {
      const target = revisions.find(r => r.version === version);
      if (target) {
        setContent(target.content);
        setActiveVersion(version);
        setCompareVersion(null);
        showNotification(`Restored revision v${version}`);
      }
      return;
    }

    setSaving(true);
    try {
      const res = await restoreProposalRevision(opportunityId, version);
      if (res.success) {
        setContent(res.content);
        setActiveVersion(res.activeVersion);
        setCompareVersion(null);
        showNotification(`✓ Restored revision v${res.activeVersion}`);
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to restore revision', 'error');
    } finally {
      setSaving(false);
    }
  };

  const comparisonRevision = compareVersion ? revisions.find(r => r.version === compareVersion) : null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5 sm:space-y-6 shadow-sm">
      {/* Top Header & Human Approval Notification */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
              status === 'APPROVED' 
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800' 
                : status === 'SUBMITTED'
                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
            }`}>
              {status === 'APPROVED' ? '✓ Human Approved' : status === 'SUBMITTED' ? '🚀 Submitted' : '✍️ Draft (Review Required)'}
            </span>

            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Version v{activeVersion}
            </span>

            <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-mono">
              {wordCount} words (~{readingTimeSec}s read)
            </span>
          </div>

          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-2">
            Client Bidding Proposal & Human Review
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            OmniBid never automatically submits or contacts clients. Review, edit, and approve every word before applying.
          </p>
        </div>

        {/* Action Controls */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full md:w-auto">
          {status !== 'APPROVED' && status !== 'SUBMITTED' && (
            <button
              onClick={() => handleSaveDraft('APPROVED')}
              disabled={saving || !content.trim()}
              className="col-span-2 sm:col-span-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 min-h-[42px]"
            >
              ✓ Approve Proposal
            </button>
          )}

          {status === 'APPROVED' && (
            <button
              onClick={() => handleSaveDraft('SUBMITTED')}
              disabled={saving}
              className="col-span-2 sm:col-span-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 min-h-[42px]"
            >
              Mark as Submitted
            </button>
          )}

          <button
            onClick={handleCopy}
            className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 min-h-[42px]"
          >
            {copied ? '✓ Copied' : '📋 Copy Text'}
          </button>

          <button
            onClick={() => handleSaveDraft(status)}
            disabled={saving}
            className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-xl transition-all disabled:opacity-50 min-h-[42px]"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div className={`p-3 rounded-xl text-xs font-medium flex items-center justify-between ${
          feedbackMsg.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800' 
            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
        }`}>
          <span>{feedbackMsg.text}</span>
          <button onClick={() => setFeedbackMsg(null)} className="text-xs font-bold px-1.5 py-0.5 opacity-70 hover:opacity-100">✕</button>
        </div>
      )}

      {/* Claim Warnings / Grounding Quality Banner */}
      {parsedWarnings.length > 0 ? (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-amber-700 dark:text-amber-400 font-bold text-xs">⚠️ Claim Verification Warning</span>
            <span className="text-xs text-amber-800 dark:text-amber-300">
              {parsedWarnings.length} unsupported claim(s) were removed from this draft:
            </span>
          </div>
          <ul className="list-disc pl-5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            {parsedWarnings.map((w, idx) => (
              <li key={idx}>
                <span className="font-semibold">&ldquo;{w.claim}&rdquo;</span> — {w.reason}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 italic">
            These claims were already removed — review the draft below before submitting, and add only proof you can back up.
          </p>
        </div>
      ) : (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <span className="font-bold">✓ 100% Grounded in Verified Experience</span>
            <span>All project and skill references in this draft are validated against your portfolio knowledge base.</span>
          </div>
          {initialProposal?.qualityScore && (
            <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60">
              Score: {Math.round(initialProposal.qualityScore)}/100
            </span>
          )}
        </div>
      )}

      {/* Collapsible Original Job Requirements */}
      {jobPosting && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowJobDetails(prev => !prev)}
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
          >
            <span>📌 Client Job Details ({jobPosting.title || 'Job Opportunity'})</span>
            <span>{showJobDetails ? '▲ Hide' : '▼ View Requirements'}</span>
          </button>
          {showJobDetails && (
            <div className="p-4 bg-white dark:bg-slate-900 space-y-2 text-xs border-t border-slate-200 dark:border-slate-800">
              <div className="flex gap-4 text-slate-500 dark:text-slate-400 flex-wrap">
                {jobPosting.budget && <span>Budget: <strong className="text-slate-800 dark:text-slate-200">${jobPosting.budget}</strong></span>}
                {jobPosting.hourlyMin && <span>Hourly: <strong className="text-slate-800 dark:text-slate-200">${jobPosting.hourlyMin} - ${jobPosting.hourlyMax || jobPosting.hourlyMin}/hr</strong></span>}
                {jobPosting.skills && <span>Skills: <strong className="text-slate-800 dark:text-slate-200">{jobPosting.skills}</strong></span>}
              </div>
              <div className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto font-mono text-[11px] p-2 bg-slate-50 dark:bg-slate-950 rounded">
                {jobPosting.description}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Proposal Body Editor or Side-by-Side Comparison */}
      {compareVersion && comparisonRevision ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-xs font-semibold">
            <span>Comparing Current Draft (v{activeVersion}) with Historical Revision v{comparisonRevision.version}</span>
            <button
              onClick={() => setCompareVersion(null)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ✕ Exit Comparison View
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Historical Revision */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/60 dark:bg-slate-950/60 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="font-bold text-xs text-slate-600 dark:text-slate-400">
                  Revision v{comparisonRevision.version} ({comparisonRevision.source})
                </span>
                <button
                  onClick={() => handleRestoreVersion(comparisonRevision.version)}
                  className="px-2.5 py-1 bg-warning hover:bg-warning/80 text-slate-950 font-bold text-[11px] rounded transition-all"
                >
                  Restore this version
                </button>
              </div>
              <pre className="text-xs text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap break-words max-h-96 overflow-y-auto overflow-x-auto leading-relaxed">
                {comparisonRevision.content}
              </pre>
            </div>

            {/* Right: Current Active Draft */}
            <div className="border border-blue-200 dark:border-blue-900 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-2 shadow-sm">
              <div className="flex items-center justify-between border-b border-blue-100 dark:border-blue-900/60 pb-2">
                <span className="font-bold text-xs text-blue-700 dark:text-blue-400">
                  Current Draft (v{activeVersion})
                </span>
                <span className="text-[11px] text-slate-400">Active</span>
              </div>
              <textarea
                value={content}
                onChange={e => setContent(e.target.value)}
                rows={12}
                className="w-full text-sm text-slate-800 dark:text-slate-200 font-mono p-1 bg-transparent resize-y focus:outline-none leading-relaxed"
              />
            </div>
          </div>
        </div>
      ) : (
        /* Standard Single Editor */
        <div className="space-y-3">
          <div className="relative">
            <textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              rows={12}
              placeholder="Your evidence-grounded proposal draft..."
              className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm leading-relaxed shadow-inner focus:outline-none focus:ring-2 focus:ring-warning/50 resize-y"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span>Make edits directly above. Click &ldquo;Save Draft&rdquo; to record a revision.</span>
            <span>{content.length} characters</span>
          </div>
        </div>
      )}

      {/* Regeneration Controls */}
      <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Regenerate or Fine-Tune Proposal
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Give specific instructions (e.g., &ldquo;Focus on Next.js 15 Server Actions and keep it under 150 words&rdquo;).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowGuidanceInput(prev => !prev)}
              className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            >
              {showGuidanceInput ? 'Hide Instructions' : '✍️ Add Custom Guidance'}
            </button>

            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className="px-3.5 py-1.5 bg-warning hover:bg-warning/80 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              {regenerating ? (
                <>
                  <span className="w-3 h-3 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
                  Regenerating...
                </>
              ) : (
                '⚡ Regenerate'
              )}
            </button>
          </div>
        </div>

        {showGuidanceInput && (
          <div className="pt-2">
            <input
              type="text"
              value={userGuidance}
              onChange={e => setUserGuidance(e.target.value)}
              placeholder="e.g. Keep under 180 words; ask a question about their database schema..."
              className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-warning"
            />
          </div>
        )}
      </div>

      {/* Revision History & Version Selector */}
      {revisions.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Revision History ({revisions.length} version{revisions.length === 1 ? '' : 's'})
          </h4>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {revisions.map(rev => {
              const isActive = rev.version === activeVersion;
              return (
                <div
                  key={rev.id || rev.version}
                  className={`p-3 flex items-center justify-between text-xs transition-colors ${
                    isActive ? 'bg-blue-50/50 dark:bg-blue-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                      isActive 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}>
                      v{rev.version}
                    </span>

                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <span>{rev.source}</span>
                        {isActive && <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase">(Active Draft)</span>}
                      </div>
                      {rev.userGuidance && (
                        <div className="text-[11px] text-slate-500 italic mt-0.5">
                          Directive: &ldquo;{rev.userGuidance}&rdquo;
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(rev.createdAt).toLocaleTimeString()} · {new Date(rev.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCompareVersion(prev => prev === rev.version ? null : rev.version)}
                      className="px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded font-medium text-[11px]"
                    >
                      {compareVersion === rev.version ? 'Close Diff' : 'Compare'}
                    </button>

                    {!isActive && (
                      <button
                        onClick={() => handleRestoreVersion(rev.version)}
                        className="px-2.5 py-1 text-warning hover:bg-warning/10 rounded font-bold text-[11px]"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Internal Evidence Citations (Preserved for audit, hidden from client text) */}
      {parsedEvidence.length > 0 && (
        <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800/60 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>
            <strong>Internal Evidence Tracing:</strong> Grounded using {parsedEvidence.length} items from your profile knowledge base.
          </span>
          <span className="font-mono text-[11px]">
            {parsedEvidence.join(', ')}
          </span>
        </div>
      )}
    </div>
  );
}
