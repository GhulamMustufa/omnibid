import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Check a freelance job",
  description: "Paste a freelance job and see a sample Apply, Maybe or Skip result. Sign in for a real check against your own profile.",
  alternates: { canonical: "/analyzer" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
