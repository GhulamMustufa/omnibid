import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: "How OmniBid — freelance job analyzer performs on its published test cases, including where it gets decisions wrong.",
  alternates: { canonical: "/evals" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
