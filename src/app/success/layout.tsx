import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payment status",
  description: "Private OmniBid page.",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
