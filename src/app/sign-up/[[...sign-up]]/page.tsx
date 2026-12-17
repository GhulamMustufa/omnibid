import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <SignUp fallbackRedirectUrl="/analyzer" signInFallbackRedirectUrl="/analyzer" />
    </div>
  );
}
