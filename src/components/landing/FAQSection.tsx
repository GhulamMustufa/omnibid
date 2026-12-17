"use client";

import { useState } from "react";

const faqs = [
  {
    q: "Do I need to connect Upwork or any marketplace?",
    a: "No. You paste the job text directly into OmniBid. There's no marketplace integration required. It works with opportunities from any platform — Upwork, Toptal, LinkedIn, direct inbound — or even jobs you find yourself.",
  },
  {
    q: "What if client information isn't available?",
    a: "OmniBid says so plainly instead of guessing. Missing pay or client history usually means Maybe, with the questions to ask the client.",
  },
  {
    q: "Does OmniBid write the proposal?",
    a: "Yes — when the answer is Apply or Maybe, you get a proposal draft on the same page. You can edit it and copy it. OmniBid never sends it for you.",
  },
  {
    q: "Can OmniBid invent my experience?",
    a: "It is built to stick to the skills and experience you gave it. Always read the draft before sending — you are responsible for what goes out.",
  },
];

export default function FAQSection() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="py-10 sm:py-14 bg-slate-50 dark:bg-slate-950" id="faq">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-4 mb-8">
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Questions?
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-lg">Honest answers to common questions.</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className={`bg-white dark:bg-slate-950 border rounded-xl overflow-hidden transition-all duration-200 ${
                open === i ? "border-warning/30" : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <button
                className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left group"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
              >
                <span className={`font-semibold text-sm leading-relaxed ${open === i ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white"} transition-colors`}>
                  {faq.q}
                </span>
                <span className={`shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-[10px] transition-all ${
                  open === i
                    ? "border-warning/60 text-warning bg-warning/10 rotate-45"
                    : "border-slate-300 dark:border-slate-700 text-slate-500"
                }`}>
                  +
                </span>
              </button>
              {open === i && (
                <div className="px-5 pb-5">
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-4">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
