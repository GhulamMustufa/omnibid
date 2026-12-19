import type { Metadata } from "next";
import DiscoveryPage from "@/components/landing/DiscoveryPage";

export const metadata: Metadata = {
  title: "Freelance Job Checker — Should You Apply?",
  description:
    "Paste any freelance job post and get Apply, Maybe, or Skip with reasons — matched to your skills, minimum pay, and jobs you never want. Free, with a proposal draft when it fits.",
  alternates: { canonical: "/freelance-job-checker" },
  openGraph: {
    title: "Should you apply to this freelance job?",
    description:
      "Free checker: paste the job, answer 3 quick questions, get Apply, Maybe, or Skip with reasons.",
    url: "/freelance-job-checker",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "OmniBid — Freelance Job Checker" }],
  },
};

export default function FreelanceJobCheckerPage() {
  return (
    <DiscoveryPage
      data={{
        path: "/freelance-job-checker",
        breadcrumbLabel: "Freelance job checker",
        eyebrow: "Freelance job checker",
        title: "Should you apply to this freelance job?",
        intro:
          "Every application costs time, connects (the credits you spend to apply on Upwork), or both. OmniBid reads the job post against your skills and rates, then gives one clear answer — Apply, Maybe, or Skip — with the reasons in plain words.",
        checklistTitle: "What a good check looks at",
        checklist: [
          {
            heading: "Skill match",
            text: "Does the job need what you actually do, or will you spend the project learning on the client's clock?",
          },
          {
            heading: "Pay vs your minimum",
            text: "Budget and rate compared with the minimum you set — including “budget not stated”, which is its own warning.",
          },
          {
            heading: "Your jobs you never want",
            text: "Jobs you never want — certain tech, industries, or work types — are flagged before you apply, not after.",
          },
          {
            heading: "Client and job quality",
            text: "Clear scope, realistic timeline, and signs the client has hired before. Vague posts get called out.",
          },
          {
            heading: "What is unknown",
            text: "Missing pay or client history is stated plainly instead of guessed. Unknowns usually mean Maybe, with questions to ask.",
          },
        ],
        howTitle: "How it works — about a minute",
        steps: [
          {
            heading: "Paste the job text",
            text: "From Upwork, Fiverr, LinkedIn, or a direct email. Text only — no account connection needed.",
          },
          {
            heading: "Answer 3 quick questions",
            text: "Your main skills, your minimum pay, and jobs you never want. Saved once, used for every check.",
          },
          {
            heading: "Apply, Maybe, or Skip — plus next step",
            text: "Apply comes with a proposal draft you can edit and copy. Maybe comes with client questions. Skip tells you why, so you move on fast.",
          },
        ],
        sample: {
          verdict: "MAYBE",
          classes: "bg-warning/10 text-amber-700 dark:text-warning border-warning/30",
          job: "“Mobile app for our startup, budget to be discussed”",
          why: "Strong skill match, but pay is unknown and scope is vague. Ask about budget, timeline, and who decides — before spending connects.",
        },
        faqs: [
          {
            q: "Which platforms does it work with?",
            a: "Any job you can copy as text — Upwork, Fiverr, Toptal, LinkedIn, or a client who emailed you directly. There is no marketplace integration to connect.",
          },
          {
            q: "Does it write the proposal too?",
            a: "When the answer is Apply or Maybe, you get a proposal draft on the same page, based on the skills you gave. Edit it, copy it, send it yourself — OmniBid never sends anything for you.",
          },
          {
            q: "How accurate is it?",
            a: "On saved job posts with known right answers, OmniBid scored 96.4% on a 28-job test and 80% on a harder 125-job test. Both numbers are published, and every answer shows its reasons.",
          },
          {
            q: "Is it free?",
            a: "Yes — 5 free checks a day when you sign in. Paid plans are planned and waitlist-only — nothing is charged now.",
          },
        ],
        related: [
          {
            label: "Upwork scam job checker",
            href: "/upwork-scam-job-checker",
            text: "Is this job a scam? The scam-sign checklist before you spend connects.",
          },
          {
            label: "Freelance job red flags",
            href: "/freelance-job-red-flags",
            text: "Bad pay, work keeps growing, pay does not, clients who disappear — the red flags that cost freelancers money.",
          },
        ],
      }}
    />
  );
}
