import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import Logo from "@/components/Logo";
import { clerkAppearance } from "@/lib/clerkAppearance";

export const metadata: Metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 p-4">
      <div className="text-center space-y-2">
        <p className="flex items-center justify-center gap-2.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white"><Logo size={36} /> OmniBid</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">Check a freelance job before you apply. 5 free checks a day.</p>
      </div>
      <SignUp appearance={clerkAppearance} fallbackRedirectUrl="/analyzer" signInFallbackRedirectUrl="/analyzer" />
      <p className="text-sm text-slate-600 dark:text-slate-400">Your checks stay private. <a className="underline" href="/privacy">Privacy</a></p>
    </div>
  );
}
