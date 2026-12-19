import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 p-4">
      <div className="text-center space-y-2">
        <p className="text-2xl font-black tracking-tight"><span className="text-amber-700 dark:text-warning">OB</span> OmniBid</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">Check a freelance job before you apply. 5 free checks a day.</p>
      </div>
      <SignIn fallbackRedirectUrl="/analyzer" signUpFallbackRedirectUrl="/analyzer" />
      <p className="text-xs text-slate-500">Your checks stay private. <a className="underline" href="/privacy">Privacy</a></p>
    </div>
  );
}
