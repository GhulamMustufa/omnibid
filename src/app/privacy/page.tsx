import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/landing/LandingNav";
import LandingFooter from "@/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What OmniBid collects, why, and how to contact us about your data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <><LandingNav /><main className="mx-auto max-w-3xl px-4 pb-16 pt-28 sm:px-6">
      <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-[#132f52] underline decoration-amber-400 decoration-2 dark:text-white">← OmniBid home</Link>
      <h1 className="mt-6 text-3xl font-black">Privacy</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Last updated: 17 December 2026</p>
      <div className="mt-8 space-y-6 leading-relaxed">
        <section>
          <h2 className="text-xl font-bold">What we collect</h2>
          <p className="mt-2">If you create an account, our sign-in provider (Clerk) holds your account details, such as your name and email. If you sign in with Google, Google shares basic account details with Clerk so you can log in.</p>
          <p className="mt-2">When you check a job while signed in, we store the job text you paste, your profile details (skills, rates and preferences), the result, and any proposal draft, so you can see your past checks. Job text may be sent to AI model providers to produce the result.</p>
          <p className="mt-2">Without an account, the job checker only shows a sample result. Your pasted text is not sent for a real check.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">What we do not do</h2>
          <p className="mt-2">We do not sell your personal data. Please do not paste passwords, payment details, or a client&apos;s private information into a job check.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Your choices</h2>
          <p className="mt-2">To ask what we hold about you, or to ask us to delete your account data, email <a className="underline" href="mailto:ghulammustafa.mf@gmail.com">ghulammustafa.mf@gmail.com</a>. We will reply to the email address on your account.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold">Contact</h2>
          <p className="mt-2">Questions about privacy: <a className="underline" href="mailto:ghulammustafa.mf@gmail.com">ghulammustafa.mf@gmail.com</a></p>
        </section>
      </div>
    </main><LandingFooter /></>
  );
}
