import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/landing/LandingNav";
import LandingFooter from "@/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: "Terms",
  description: "Simple terms for using OmniBid, the freelance job checker.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <><LandingNav /><main className="mx-auto max-w-3xl px-4 pb-16 pt-28 sm:px-6">
      <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-[#132f52] underline decoration-amber-400 decoration-2 dark:text-white">← OmniBid home</Link>
      <h1 className="mt-6 text-3xl font-black">Terms</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Last updated: 17 December 2026</p>
      <div className="mt-8 space-y-6 leading-relaxed">
        <section>
          <h2 className="text-xl font-bold">What OmniBid is</h2>
          <p className="mt-2">OmniBid helps freelancers decide whether a job looks worth applying to. It gives an Apply, Maybe or Skip suggestion with reasons, and can draft a proposal. It is advice, not a guarantee: results can be wrong, and you make the final decision.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Sample results</h2>
          <p className="mt-2">Without an account, the job checker shows a labelled sample result. It is not a check of the job you pasted. Sign in for a real check against your own profile.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Paid plans</h2>
          <p className="mt-2">Paid plans shown on the home page are planned pricing and are not for sale yet. Joining the waitlist does not charge you and does not reserve a price unless we confirm it by email.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Fair use</h2>
          <p className="mt-2">Only paste job posts you are allowed to share. Do not use OmniBid to send spam, mislead clients, or break another platform&apos;s rules. Always read and edit a proposal draft before sending it.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Contact</h2>
          <p className="mt-2">Questions about these terms: <a className="underline" href="mailto:ghulammustafa.mf@gmail.com">ghulammustafa.mf@gmail.com</a></p>
        </section>
      </div>
    </main><LandingFooter /></>
  );
}
