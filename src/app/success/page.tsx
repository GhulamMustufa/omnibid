'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function SuccessContent() {
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get('checkout_id');

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl space-y-6">
        <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-3xl">
          ✓
        </div>
        
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider font-bold text-warning bg-warning/10 px-3 py-1 rounded-full border border-warning/20">
            Payment Confirmed
          </span>
          <h1 className="text-2xl font-black tracking-tight">Welcome to OmniBid Pro!</h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Your subscription has been activated via Polar.sh. You now have unlimited job triage, scam defense, and verified proposal generation.
          </p>
        </div>

        {checkoutId && (
          <div className="text-xs text-slate-500 font-mono bg-slate-950 p-2 rounded-lg border border-slate-800/80 truncate">
            Checkout ID: {checkoutId}
          </div>
        )}

        <div className="space-y-3 pt-2">
          <Link
            href="/analyzer"
            className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl bg-warning hover:bg-warning/90 text-slate-950 font-bold transition-all shadow-lg shadow-warning/10"
          >
            Start Analyzing Jobs →
          </Link>
          <Link
            href="/dashboard"
            className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-all"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">Loading confirmation...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
