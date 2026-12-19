import type { Metadata } from "next";
import DiscoveryPage from "@/components/landing/DiscoveryPage";

export const metadata: Metadata = {
  title: "Upwork Scam Job Checker — Is This Job a Scam?",
  description:
    "Paste an Upwork job post and get a clear Apply, Maybe, or Skip answer with reasons. Free scam-sign checklist plus a job check matched to your skills and rates.",
  alternates: { canonical: "/upwork-scam-job-checker" },
  openGraph: {
    title: "Is this Upwork job a scam? Check before you apply",
    description:
      "Free checker: paste the job text, see the scam signs, and get Apply, Maybe, or Skip with reasons.",
    url: "/upwork-scam-job-checker",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "OmniBid — Freelance Job Checker" }],
  },
};

export default function UpworkScamJobCheckerPage() {
  return (
    <DiscoveryPage
      data={{
        path: "/upwork-scam-job-checker",
        breadcrumbLabel: "Upwork scam job checker",
        eyebrow: "Upwork scam job checker",
        title: "Is this Upwork job a scam?",
        intro:
          "Scam jobs waste your connects and your time — and some try to take your money or your account. Paste the job text into OmniBid and get one clear answer: Apply, Maybe, or Skip, with the reasons shown.",
        checklistTitle: "Scam signs to check first",
        checklist: [
          {
            heading: "Pay outside the platform",
            text: "“Contact me on Telegram/WhatsApp” or payment by gift card, crypto, or bank transfer means no platform protection. Walk away.",
          },
          {
            heading: "Money asked from you",
            text: "A real client never asks you to pay for equipment, training, a security deposit, or to “activate” the job.",
          },
          {
            heading: "Too good to be true",
            text: "Very high pay for very easy work — typing, data entry, “just repost this” — is the classic bait.",
          },
          {
            heading: "Vague job, urgent pressure",
            text: "No clear deliverable, but they need you to start and share personal details right now.",
          },
          {
            heading: "New client, no history",
            text: "No hires, no verified payment, and a copy-paste job post. Not always a scam — but check before spending connects.",
          },
        ],
        howTitle: "How OmniBid checks the job",
        steps: [
          {
            heading: "Paste the job text",
            text: "Copy the full post into the checker. No Upwork connection, no link fetching — just the text.",
          },
          {
            heading: "Answer 3 quick questions",
            text: "Your main skills, your minimum pay, and jobs you never want. The check is matched to you, not a sample profile.",
          },
          {
            heading: "Get Apply, Maybe, or Skip",
            text: "With plain reasons: scam signs, pay, skill match, and what is unknown. Maybe comes with questions to ask the client.",
          },
        ],
        sample: {
          verdict: "SKIP",
          classes: "bg-danger/10 text-danger border-danger/30",
          job: "“Easy typing job, $50/hour, contact on Telegram, pay outside Upwork”",
          why: "Pay outside the platform, contact moved off Upwork, and pay far above market for easy work. Three scam signs in one post — do not waste connects on it.",
        },
        faqs: [
          {
            q: "Can OmniBid guarantee a job is safe?",
            a: "No — and be careful with any tool that promises that. OmniBid flags known scam signs and shows its reasons. You make the final call, and you should still keep payment and messages on the platform.",
          },
          {
            q: "Do I need to connect my Upwork account?",
            a: "No. You paste the job text yourself. OmniBid never logs into Upwork and never sends proposals for you.",
          },
          {
            q: "Is the checker free?",
            a: "Yes — 5 free checks a day when you sign in. Paid plans are planned for later and are waitlist-only today — nothing is charged now.",
          },
          {
            q: "What if the job looks fine but pay is not stated?",
            a: "That usually means Maybe. OmniBid gives you the questions to ask the client before you spend connects.",
          },
        ],
        related: [
          {
            label: "Freelance job checker",
            href: "/freelance-job-checker",
            text: "Should you apply at all? How Apply, Maybe, and Skip works for any platform.",
          },
          {
            label: "Freelance job red flags",
            href: "/freelance-job-red-flags",
            text: "The full red-flag list — bad pay, work keeps growing, pay does not, and clients to avoid.",
          },
        ],
      }}
    />
  );
}
