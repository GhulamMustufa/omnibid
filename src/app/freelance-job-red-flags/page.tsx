import type { Metadata } from "next";
import DiscoveryPage from "@/components/landing/DiscoveryPage";

export const metadata: Metadata = {
  title: "Freelance Job Red Flags — Signs to Skip a Job",
  description:
    "The red flags that cost freelancers time and money: bad pay, vague scope, work keeps growing, pay does not, and scam signs. Check any job post free and get Apply, Maybe, or Skip with reasons.",
  alternates: { canonical: "/freelance-job-red-flags" },
  openGraph: {
    title: "Freelance job red flags — check before you apply",
    description:
      "Bad pay, vague scope, scam signs: the red-flag list, plus a free checker for your next job post.",
    url: "/freelance-job-red-flags",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "OmniBid — Freelance Job Checker" }],
  },
};

export default function FreelanceJobRedFlagsPage() {
  return (
    <DiscoveryPage
      data={{
        path: "/freelance-job-red-flags",
        breadcrumbLabel: "Freelance job red flags",
        eyebrow: "Freelance job red flags",
        title: "Red flags in a freelance job post",
        intro:
          "Most bad projects show signs before you apply — in the post itself. Here are the red flags worth checking, and a free way to check your next job against your own skills and rates.",
        checklistTitle: "The red-flag list",
        checklist: [
          {
            heading: "“Budget: $10” for a full product",
            text: "Pay far below the work described means the client does not value the work — or plans to expand scope for free.",
          },
          {
            heading: "“Simple job, should take an hour”",
            text: "When a client decides how long your work takes before you start, every extra hour becomes an argument.",
          },
          {
            heading: "Vague scope, fixed price",
            text: "“Build an app like Uber” with a fixed budget and no feature list is work keeps growing, pay does not waiting to happen.",
          },
          {
            heading: "Pay outside the platform",
            text: "Telegram, WhatsApp, gift cards, or “we pay after a free trial task” — no protection if they disappear.",
          },
          {
            heading: "Free work as a “test”",
            text: "A small paid trial is normal. A full design, article, or feature for free is not a test — it is the job.",
          },
          {
            heading: "Rude or rushed in the post",
            text: "“Only serious people, no time wasters, start NOW.” How a client writes the post is how they will manage you.",
          },
        ],
        howTitle: "Check a job against this list — automatically",
        steps: [
          {
            heading: "Paste the job text",
            text: "OmniBid reads the full post, not just keywords — pay, scope, tone, and scam signs together.",
          },
          {
            heading: "Matched to you",
            text: "Your skills, minimum pay, and jobs you never want decide what counts as a red flag for you. A low budget for one person is fine for another.",
          },
          {
            heading: "One answer, with reasons",
            text: "Apply, Maybe, or Skip. If it is worth applying, you also get a proposal draft to edit and copy — built only from experience you gave it.",
          },
        ],
        sample: {
          verdict: "SKIP",
          classes: "bg-danger/10 text-danger border-danger/30",
          job: "“Build full e-commerce app, $100 fixed, simple job, start today”",
          why: "Budget far below the work, scope undefined, and pressure to start now. Three red flags — this project will cost more time than it pays.",
        },
        faqs: [
          {
            q: "One red flag — should I always skip?",
            a: "Not always. A missing budget can just mean the client is new. That is why OmniBid weighs flags together against your skills and rates, and uses Maybe with client questions when the answer is unclear.",
          },
          {
            q: "Can it help with the proposal if the job is good?",
            a: "Yes. Apply and Maybe results include a proposal draft on the same page, based on the skills and experience you provided. Always read and edit it before sending — you are responsible for what goes out.",
          },
          {
            q: "Does it work for jobs outside Upwork?",
            a: "Yes — any job post you can paste as text: Fiverr, LinkedIn, agency briefs, or a direct client email.",
          },
          {
            q: "Is the check free?",
            a: "Yes — 5 free checks a day when you sign in. Paid plans are planned for later and are waitlist-only — nothing is charged now.",
          },
        ],
        related: [
          {
            label: "Upwork scam job checker",
            href: "/upwork-scam-job-checker",
            text: "Scam signs specifically: off-platform pay, fake easy jobs, money asked from you.",
          },
          {
            label: "Freelance job checker",
            href: "/freelance-job-checker",
            text: "The full check: skill match, pay, jobs you never want, and a proposal draft.",
          },
        ],
      }}
    />
  );
}
