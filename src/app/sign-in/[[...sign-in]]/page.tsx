import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 p-4">
      <div className="text-center space-y-2">
        <p className="flex items-center justify-center gap-2.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white"><Logo size={36} /> OmniBid</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">Check a freelance job before you apply. 5 free checks a day.</p>
      </div>
      <SignIn fallbackRedirectUrl="/analyzer" signUpFallbackRedirectUrl="/analyzer" />
      <p className="max-w-sm text-center text-sm text-slate-600 dark:text-slate-400">
        <span className="font-bold text-slate-900 dark:text-slate-100">Forgot password?</span>{' '}
        Type your email, tap Continue, then tap Forgot password on the password step. We email you a reset code.
      </p>
      <p className="text-sm text-slate-600 dark:text-slate-400">Your checks stay private. <a className="underline" href="/privacy">Privacy</a></p>
    </div>
  );
}
