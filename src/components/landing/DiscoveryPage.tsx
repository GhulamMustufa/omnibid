"use client";

import { useState } from "react";
import Link from "next/link";
import Navigation from "@/components/Navigation";
import LandingFooter from "@/components/landing/LandingFooter";

export type DiscoveryPageData = {
  path: string;
  breadcrumbLabel: string;
  eyebrow: string;
  title: string;
  intro: string;
  checklistTitle: string;
  checklist: { heading: string; text: string }[];
  howTitle: string;
  steps: { heading: string; text: string }[];
  sample: { verdict: string; classes: string; job: string; why: string };
  faqs: { q: string; a: string }[];
  related: { label: string; href: string; text: string }[];
};

const BASE_URL = "https://omnibid.ghulam-mustafa.com";

function CheckCta({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col sm:flex-row items-center gap-2 ${className}`}>
      <Link
        href="/sign-in"
        className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-warning text-slate-950 font-black text-sm hover:opacity-90 transition-opacity"
      >
        Sign in — 5 free checks a day
      </Link>
      <Link
        href="/analyzer"
        className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors"
      >
        See a sample
      </Link>
    </span>
  );
}

export default function DiscoveryPage({ data }: { data: DiscoveryPageData }) {
  const [open, setOpen] = useState<number | null>(null);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "OmniBid", item: BASE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: data.breadcrumbLabel,
            item: `${BASE_URL}${data.path}`,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: data.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen pb-20 sm:pb-0 bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navigation />

      <main>
        {/* Hero */}
        <section className="py-10 sm:py-14">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-4">
            <p className="text-xs font-black uppercase tracking-widest text-amber-700 dark:text-warning">
              {data.eyebrow}
            </p>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{data.title}</h1>
            <p className="text-slate-600 dark:text-slate-400 text-base sm:text-lg leading-relaxed">
              {data.intro}
            </p>
            <div className="pt-2">
              <CheckCta />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Free. Paste the job text — no marketplace connection needed.
              </p>
            </div>
          </div>
        </section>

        {/* Checklist */}
        <section className="py-10 bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-black tracking-tight">{data.checklistTitle}</h2>
            <div className="mt-6 space-y-3">
              {data.checklist.map((item) => (
                <div
                  key={item.heading}
                  className="flex gap-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
                >
                  <span
                    aria-hidden="true"
                    className="shrink-0 w-6 h-6 rounded-full bg-danger/10 text-danger border border-danger/30 flex items-center justify-center text-xs font-black"
                  >
                    !
                  </span>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    <span className="font-bold text-slate-900 dark:text-white">{item.heading}. </span>
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How OmniBid checks + sample */}
        <section className="py-10 sm:py-12">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-black tracking-tight">{data.howTitle}</h2>
            <ol className="mt-6 space-y-3">
              {data.steps.map((step, i) => (
                <li
                  key={step.heading}
                  className="flex gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
                >
                  <span
                    aria-hidden="true"
                    className="shrink-0 w-6 h-6 rounded-full bg-warning/15 text-amber-700 dark:text-warning border border-warning/30 flex items-center justify-center text-xs font-black"
                  >
                    {i + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    <span className="font-bold text-slate-900 dark:text-white">{step.heading}. </span>
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black tracking-wide border ${data.sample.classes}`}
                >
                  {data.sample.verdict}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Sample result — not a real check
                </span>
              </div>
              <p className="font-bold text-sm">{data.sample.job}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {data.sample.why}
              </p>
            </div>

            <p className="mt-6 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Honest test numbers: OmniBid scored <strong className="text-slate-900 dark:text-white">96.4%</strong> on
              a 28-job test and <strong className="text-slate-900 dark:text-white">80%</strong> on a harder 125-job
              test. No tool is perfect — every answer shows its reasons, and you make the final call.{" "}
              <Link href="/evals" className="font-semibold text-amber-700 dark:text-warning hover:underline">
                See the test results
              </Link>
            </p>

            <div className="mt-6 text-center">
              <CheckCta />
            </div>
          </div>
        </section>

        {/* FAQ — exclusive accordion */}
        <section className="py-10 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-black tracking-tight">Questions?</h2>
            <div className="mt-6 space-y-3">
              {data.faqs.map((faq, i) => (
                <div
                  key={faq.q}
                  className={`bg-slate-50 dark:bg-slate-950 border rounded-xl overflow-hidden ${
                    open === i ? "border-warning/40" : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <button
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left min-h-[48px]"
                    onClick={() => setOpen(open === i ? null : i)}
                    aria-expanded={open === i}
                  >
                    <span className="font-semibold text-sm leading-relaxed">{faq.q}</span>
                    <span
                      aria-hidden="true"
                      className={`shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-[10px] transition-transform ${
                        open === i
                          ? "border-warning/60 text-amber-700 dark:text-warning bg-warning/10 rotate-45"
                          : "border-slate-300 dark:border-slate-700 text-slate-500"
                      }`}
                    >
                      +
                    </span>
                  </button>
                  {open === i && (
                    <div className="px-5 pb-5">
                      <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-4">
                        {faq.a}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Related pages */}
            <div className="mt-8 grid sm:grid-cols-2 gap-3">
              {data.related.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="block bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-warning/40 transition-colors"
                >
                  <span className="font-bold text-sm">{link.label} →</span>
                  <span className="block mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {link.text}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 p-3 pb-[env(safe-area-inset-bottom)]">
        <Link href="/sign-in" className="flex items-center justify-center min-h-[48px] rounded-xl bg-warning text-slate-950 font-black text-sm">Sign in — 5 free checks a day</Link>
      </div>
    </div>
  );
}
