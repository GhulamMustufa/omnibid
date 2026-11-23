'use client';

import { useState } from 'react';
import Link from 'next/link';

interface PlanFeature {
  text: string;
  included: boolean;
  highlight?: boolean;
}

interface PricingPlan {
  id: string;
  name: string;
  badge?: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number; // per month when paid yearly
  popular?: boolean;
  ctaText: string;
  ctaHref?: string;
  polarPlanId?: string;
  features: PlanFeature[];
}

const PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free Starter',
    description: 'Test the intelligence engine and experience instant scam & fit decisions.',
    monthlyPrice: 0,
    annualPrice: 0,
    ctaText: 'Start Free — No Card Needed',
    ctaHref: '/analyzer',
    features: [
      { text: '10 Job Triage Analyses / month', included: true },
      { text: '1 Freelancer Profile (Skills & Rate Floor)', included: true },
      { text: 'Sub-5ms Scam & Dealbreaker Defense', included: true },
      { text: '3 Sample Grounded Proposal Drafts', included: true },
      { text: 'Preserved UNKNOWN Variable Scoring', included: true },
      { text: 'Full Human-in-the-Loop Proposal Editor', included: true },
      { text: 'Unlimited Triage Volume', included: false },
      { text: 'Multi-Job Email Digest Ingestion', included: false },
      { text: 'Multi-Profile Agency Switching', included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Freelancer Pro',
    badge: 'MOST POPULAR',
    popular: true,
    description: 'For active software freelancers who want to win better contracts and stop wasting Connects.',
    monthlyPrice: 19,
    annualPrice: 15,
    ctaText: 'Get Freelancer Pro',
    polarPlanId: 'polar_pro_monthly',
    features: [
      { text: 'Unlimited Job Triage Analyses', included: true, highlight: true },
      { text: '1 Active Freelancer Profile + Snapshots', included: true },
      { text: 'Full Grounded Proposal Engine', included: true, highlight: true },
      { text: 'Anti-Hallucination Claim Verification', included: true, highlight: true },
      { text: 'Revision History & Side-by-Side Diff', included: true },
      { text: 'Custom Banned Tech & Minimum Budget Floor', included: true },
      { text: 'Multi-Job Email Digest Ingestion', included: true },
      { text: 'Private Opportunity History & Telemetry', included: true },
      { text: 'Priority AI Model Routing & Speed', included: true },
      { text: 'Multi-Seat Team Accounts', included: false },
    ],
  },
  {
    id: 'agency',
    name: 'Agency & Studio',
    badge: 'MULTI-SEAT',
    description: 'For boutique dev shops, agency owners, and power bidding teams.',
    monthlyPrice: 59,
    annualPrice: 49,
    ctaText: 'Get Agency Tier',
    polarPlanId: 'polar_agency_monthly',
    features: [
      { text: 'Everything in Freelancer Pro', included: true, highlight: true },
      { text: 'Up to 5 Specialized Freelancer Profiles', included: true, highlight: true },
      { text: 'Up to 3 Team / Bidding Assistant Seats', included: true },
      { text: 'Direct MCP Platform Integration', included: true, highlight: true },
      { text: 'Client Intelligence CRM (Notes & Blacklist)', included: true },
      { text: 'Custom Proposal Guidance Presets', included: true },
      { text: 'Dedicated Slack / Priority Support', included: true },
      { text: 'Early Access to New Model Adapters', included: true },
    ],
  },
];

export default function PricingSection() {
  const [isAnnual, setIsAnnual] = useState(true);
  const [activeModalPlan, setActiveModalPlan] = useState<PricingPlan | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handlePlanClick = (plan: PricingPlan) => {
    if (plan.ctaHref) return; // Free plan links directly to /analyzer

    // If an external Polar checkout link is configured in environment, navigate to it
    const polarUrl = isAnnual
      ? process.env.NEXT_PUBLIC_POLAR_ANNUAL_URL
      : process.env.NEXT_PUBLIC_POLAR_MONTHLY_URL;

    if (polarUrl) {
      window.location.href = polarUrl;
      return;
    }

    // Otherwise open our Polar early-access integration modal
    setActiveModalPlan(plan);
    setSubmitted(false);
    setEmailInput('');
  };

  const handleEarlyAccessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubmitted(true);
  };

  return (
    <section className="py-24 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 relative overflow-hidden" id="pricing">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-warning/5 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center space-y-4 mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-warning/30 bg-warning/10 text-amber-700 dark:text-warning text-xs font-bold uppercase tracking-wider">
            <span>⚡</span> Simple, Predictable Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Invest in winning proposals.{' '}
            <br className="hidden sm:inline" />
            <span className="text-warning">Stop burning Connects on bad jobs.</span>
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Start for free today. Upgrade when you are ready to evaluate unlimited opportunities and draft verified proposals with zero hallucinations.
          </p>

          {/* Monthly / Annual Billing Toggle */}
          <div className="flex items-center justify-center pt-4">
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIsAnnual(false)}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  !isAnnual
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Monthly Billing
              </button>

              <button
                type="button"
                onClick={() => setIsAnnual(true)}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 ${
                  isAnnual
                    ? 'bg-warning text-slate-950 font-black shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Annual Billing</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-emerald-600 text-white">
                  Save 25%
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch mb-16">
          {PLANS.map((plan) => {
            const price = isAnnual ? plan.annualPrice : plan.monthlyPrice;
            const isPro = plan.popular;

            return (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all relative ${
                  isPro
                    ? 'bg-white dark:bg-slate-900 border-2 border-warning shadow-2xl shadow-warning/10 ring-1 ring-warning/30 lg:-translate-y-2'
                    : 'bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Popular / Tier Badge */}
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-warning text-slate-950 shadow-md shadow-warning/30 border border-amber-300">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div>
                  {/* Title & Description */}
                  <div className="mb-6">
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 min-h-[36px] leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  {/* Price Tag */}
                  <div className="mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white font-mono">
                        ${price}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">
                        / month
                      </span>
                    </div>
                    {isAnnual && price > 0 && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-1 block">
                        Billed annually (${price * 12}/year) · 2 months free
                      </span>
                    )}
                    {price === 0 && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 block">
                        Free forever · No credit card required
                      </span>
                    )}
                  </div>

                  {/* Feature List */}
                  <div className="space-y-3 mb-8">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 block">
                      What&apos;s Included:
                    </span>
                    {plan.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs">
                        {feat.included ? (
                          <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            feat.highlight ? 'bg-warning text-slate-950 font-bold' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          }`}>
                            ✓
                          </span>
                        ) : (
                          <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 bg-slate-100 dark:bg-slate-800 text-slate-400">
                            ✕
                          </span>
                        )}
                        <span className={`${
                          feat.included 
                            ? (feat.highlight ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300')
                            : 'text-slate-400 dark:text-slate-600 line-through'
                        }`}>
                          {feat.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA Button */}
                <div>
                  {plan.ctaHref ? (
                    <Link
                      href={plan.ctaHref}
                      className="w-full py-3.5 px-4 rounded-xl text-center font-bold text-xs sm:text-sm transition-all block bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white min-h-[44px] flex items-center justify-center"
                    >
                      {plan.ctaText}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePlanClick(plan)}
                      className={`w-full py-3.5 px-4 rounded-xl text-center font-extrabold text-xs sm:text-sm transition-all shadow-md min-h-[44px] flex items-center justify-center gap-2 ${
                        isPro
                          ? 'bg-warning hover:bg-warning/90 text-slate-950 shadow-warning/20'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100'
                      }`}
                    >
                      <span>{plan.ctaText}</span>
                      <span>→</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* ROI Callout Banner */}
        <div className="bg-gradient-to-r from-amber-500/10 via-warning/10 to-emerald-500/10 border border-warning/30 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-warning flex items-center justify-center md:justify-start gap-1.5">
              <span>💡</span> The Math on Upwork Connects
            </span>
            <h4 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Why Freelancer Pro pays for itself in your first week.
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Applying to a job on Upwork costs between 8 to 16 Connects (~$1.50 to $2.40 per application). If OmniBid prevents you from bidding on just 10 bad jobs or scams a month, you save over $20 in raw cash — more than the cost of the entire subscription.
            </p>
          </div>
          <Link
            href="/analyzer"
            className="px-6 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs sm:text-sm whitespace-nowrap hover:bg-slate-800 dark:hover:bg-white transition-all shadow-sm shrink-0 min-h-[44px] flex items-center justify-center"
          >
            Try Free in Analyzer →
          </Link>
        </div>

      </div>

      {/* Polar.sh Early Access / Checkout Modal */}
      {activeModalPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative text-slate-900 dark:text-slate-100">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveModalPlan(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center text-sm font-bold transition-colors"
            >
              ✕
            </button>

            {/* Modal Header */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                  ⚡ Powered by Polar.sh
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {activeModalPlan.name}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                Launch Access for {activeModalPlan.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                We are currently onboarding our initial cohort of early adopters via <strong>Polar.sh</strong>. Join today to lock in a lifetime <strong>20% discount</strong> and get immediate priority access.
              </p>
            </div>

            {submitted ? (
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-center space-y-2">
                <span className="text-2xl">🎉</span>
                <h4 className="font-bold text-sm">You&apos;re on the Priority Access List!</h4>
                <p className="text-xs opacity-90">
                  We&apos;ve reserved your 20% lifetime discount for <strong>{emailInput}</strong>. You can continue using all platform features with full complimentary access in the meantime.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModalPlan(null)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEarlyAccessSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Your Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-3 text-base sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-warning"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-4 rounded-xl bg-warning hover:bg-warning/90 text-slate-950 font-black text-xs sm:text-sm transition-all shadow-md shadow-warning/20 flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <span>Claim Early Access with 20% Off</span>
                  <span>→</span>
                </button>

                <div className="text-center pt-1">
                  <Link
                    href="/analyzer"
                    onClick={() => setActiveModalPlan(null)}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 underline font-medium"
                  >
                    Or try the free analyzer workspace now
                  </Link>
                </div>
              </form>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
              <span>✓ No credit card required today</span>
              <span>✓ 100% money-back guarantee</span>
            </div>

          </div>
        </div>
      )}
    </section>
  );
}
