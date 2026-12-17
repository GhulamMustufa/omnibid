import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Private OmniBid page.",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
