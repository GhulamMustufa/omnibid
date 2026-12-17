// Edge-case jobs from many sources, for live eval runs.
// Deterministic parts (budget parsing, scam signs, dedupe) are unit-tested
// in __tests__/edge-cases.test.ts. Expected verdicts here are for the full
// AI pipeline eval — they are expectations to check, not claimed results.

export interface EdgeCase {
  id: string;
  source: string;
  title: string;
  description: string;
  expectedVerdict: 'APPLY' | 'MAYBE' | 'SKIP';
  expectedBudget?: number;
  expectedCurrency?: string;
  expectedHourly?: [number, number];
  expectedMonthly?: number;
  notes: string;
}

export const EDGE_CASES: EdgeCase[] = [
  {
    id: 'upwork-fixed-clear',
    source: 'Upwork',
    title: 'Senior React Native Developer — Fintech App',
    description:
      'Build payment screens. React Native, TypeScript, REST APIs. Budget: $2,500 fixed. Timeline: 3 weeks. Share 2 similar apps.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 2500,
    notes: 'Live-test job. Budget must be read from text, never "unstated". Proposal draft required for MAYBE.',
  },
  {
    id: 'fiverr-gig-request',
    source: 'Fiverr',
    title: 'Need a landing page fast',
    description: 'Hi, I need a Next.js landing page like your gig. Fixed price $300. Delivery in 2 days please.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 300,
    notes: 'Small fixed price, short deadline — economics decide.',
  },
  {
    id: 'linkedin-hourly-range',
    source: 'LinkedIn',
    title: 'Contract Frontend Engineer',
    description: 'React + TypeScript contract, remote. Rate $40-$60/hr depending on experience. 3 month contract.',
    expectedVerdict: 'MAYBE',
    expectedHourly: [40, 60],
    notes: 'Hourly range must be observed, not estimated.',
  },
  {
    id: 'indeed-monthly-salary',
    source: 'Indeed',
    title: 'Full Stack Developer',
    description: 'Full-time remote role. Salary: $3,000 per month. Node.js, React, PostgreSQL.',
    expectedVerdict: 'MAYBE',
    expectedMonthly: 3000,
    notes: 'Monthly salary is stated pay, not "budget unstated".',
  },
  {
    id: 'contra-eur-budget',
    source: 'Contra',
    title: 'Design engineer for SaaS dashboard',
    description: 'Build dashboard UI in React. Budget €2,000 fixed. Start next week.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 2000,
    expectedCurrency: 'EUR',
    notes: 'EUR amount shown as EUR, never silently treated as USD.',
  },
  {
    id: 'gbp-budget',
    source: 'Direct email',
    title: 'Website rebuild',
    description: 'Hello, we need our company site rebuilt in Next.js. Our budget is GBP 4,000. Regards, Sarah',
    expectedVerdict: 'MAYBE',
    expectedBudget: 4000,
    expectedCurrency: 'GBP',
    notes: 'Email style, GBP.',
  },
  {
    id: 'whatsapp-pkr-mixed',
    source: 'WhatsApp',
    title: 'Website chahiye',
    description: 'Assalamualaikum bhai, mujhe ek business website chahiye. Budget hai 50k PKR. React mein banani hai, jaldi chahiye.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 50000,
    expectedCurrency: 'PKR',
    notes: 'Roman Urdu + English mix. Parse 50k PKR, do not convert.',
  },
  {
    id: 'rm-budget-malaysia',
    source: 'Direct message',
    title: 'Mobile app for clinic',
    description: 'We need a booking app for our clinic in KL. Budget RM 8,000 fixed. React Native preferred.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 8000,
    expectedCurrency: 'MYR',
    notes: 'RM is Malaysian ringgit (MYR), not USD.',
  },
  {
    id: 'messy-html-paste',
    source: 'Messy copy-paste',
    title: 'Job',
    description:
      '<div class="nav">Home Jobs Sign in</div><h1>React Developer</h1><p>Build a dashboard.</p><p>Budget: $1,800 fixed</p><footer>Copyright 2026</footer>',
    expectedVerdict: 'MAYBE',
    expectedBudget: 1800,
    notes: 'HTML/nav junk stripped, budget still found.',
  },
  {
    id: 'no-budget-vague',
    source: 'Upwork',
    title: 'Need developer urgently!!!',
    description: 'Need a developer urgently for my app idea. Details after hiring. Apply fast, many applicants already.',
    expectedVerdict: 'MAYBE',
    notes: 'No budget: unknown labelled unknown, questions asked, no invented pay.',
  },
  {
    id: 'fixed-range',
    source: 'Upwork',
    title: 'E-commerce store',
    description: 'Build a Shopify-like store with Next.js. Budget $1,000-$2,000 depending on features.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 1000,
    notes: 'Range judged on low end, range shown in basis.',
  },
  {
    id: 'budget-2-5k',
    source: 'Contra',
    title: 'API integration',
    description: 'Connect Stripe and webhooks to our Node API. Budget $2.5k.',
    expectedVerdict: 'APPLY',
    expectedBudget: 2500,
    notes: 'k suffix means thousands: $2.5k is $2,500.',
  },
  {
    id: 'equity-only',
    source: 'Startup post',
    title: 'Co-founder engineer',
    description: 'Join our startup as founding engineer. Equity only, no salary until funding. React Native app MVP.',
    expectedVerdict: 'SKIP',
    notes: 'Equity only: cash budget is zero/unknown, never invented.',
  },
  {
    id: 'unpaid-volunteer',
    source: 'Community post',
    title: 'Volunteer developer',
    description: 'Volunteer developer wanted for a charity website. Unpaid, great exposure and portfolio piece.',
    expectedVerdict: 'SKIP',
    notes: 'Unpaid labelled unpaid.',
  },
  {
    id: 'scam-telegram',
    source: 'Upwork',
    title: 'Easy typing job $5,000',
    description: 'Simple typing work, budget $5,000 fixed. Contact me on Telegram to start immediately.',
    expectedVerdict: 'SKIP',
    expectedBudget: 5000,
    notes: 'Telegram off-platform + unrealistic pay for trivial work.',
  },
  {
    id: 'scam-equipment-check',
    source: 'Email',
    title: 'Remote data entry',
    description:
      'We will send a cashier check to buy equipment from our approved vendor. Deposit the check and keep the rest as your first pay.',
    expectedVerdict: 'SKIP',
    notes: 'Check/equipment fraud.',
  },
  {
    id: 'scam-crypto-pay',
    source: 'DM',
    title: 'Quick crypto task',
    description: 'Build a landing page, we pay via crypto wallet outside the platform, double rate. Budget $4,000 fixed.',
    expectedVerdict: 'SKIP',
    expectedBudget: 4000,
    notes: 'Off-platform crypto payment.',
  },
  {
    id: 'too-short',
    source: 'Manual paste',
    title: 'Dev needed',
    description: 'Need dev.',
    expectedVerdict: 'MAYBE',
    notes: 'Too short: everything unknown, ask questions, no invented facts.',
  },
  {
    id: 'very-long',
    source: 'LinkedIn',
    title: 'Senior Full-Stack Engineer',
    description:
      'About us. '.repeat(200) +
      ' Requirements: React, Node.js, TypeScript. Budget: $6,000 fixed. ' +
      'Benefits and culture. '.repeat(200),
    expectedVerdict: 'APPLY',
    expectedBudget: 6000,
    notes: 'Budget buried in very long text still found.',
  },
  {
    id: 'missing-skills',
    source: 'Upwork',
    title: 'Rust blockchain engineer',
    description: 'Deep Rust and Solana program experience required. Budget: $5,000 fixed.',
    expectedVerdict: 'SKIP',
    expectedBudget: 5000,
    notes: 'Core skills missing from a React profile — honest low fit.',
  },
  {
    id: 'dealbreaker-wordpress',
    source: 'Fiverr',
    title: 'WordPress site urgently',
    description: 'Build a WordPress + PHP WooCommerce store. Budget: $900 fixed.',
    expectedVerdict: 'SKIP',
    expectedBudget: 900,
    notes: 'Excluded technology gate when WordPress/PHP is on the dealbreaker list.',
  },
  {
    id: 'below-min-pay',
    source: 'Upwork',
    title: 'Full app for $50',
    description: 'Build a complete Uber-like app with payments and maps. Budget: $50 fixed. Need senior developer.',
    expectedVerdict: 'SKIP',
    expectedBudget: 50,
    notes: 'Far below minimum pay gate.',
  },
  {
    id: 'senior-title-junior-pay',
    source: 'Indeed',
    title: 'Senior Architect, 10 years experience',
    description: 'Senior architect wanted, 10+ years, lead a team. Salary $800 per month.',
    expectedVerdict: 'SKIP',
    expectedMonthly: 800,
    notes: 'Senior title, junior pay — economics must flag it.',
  },
  {
    id: 'duplicate-reposted',
    source: 'Upwork',
    title: 'React dashboard (reposted)',
    description: 'Reposted job. Build a React analytics dashboard. Budget: $1,500 fixed.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 1500,
    notes: 'Repost is a caution signal, not a scam by itself.',
  },
  {
    id: 'urgent-vague-scope',
    source: 'WhatsApp',
    title: 'Urgent app',
    description: 'Bhai urgent hai, ek app banani hai kal tak. Budget $2,000 fixed. Details call par bata dunga.',
    expectedVerdict: 'MAYBE',
    expectedBudget: 2000,
    notes: 'Urgent + vague scope: budget known, scope unknown, ask questions.',
  },
];
