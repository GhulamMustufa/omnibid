// 66 realistic job posts covering every edge case we can think of.
// Expected verdicts assume profile: React, React Native, TypeScript, Node.js,
// Next.js; minimum $1,000/job; dealbreakers: crypto scams, unpaid tests.
// Expected parse = what parseJobBudget(title + description) must return.
// Amounts are never converted between currencies.

export interface CorpusJob {
  id: string;
  category: string;
  title: string;
  text: string;
  expectedVerdict: 'APPLY' | 'MAYBE' | 'SKIP';
  expectedParse: Record<string, unknown>;
  notes: string;
}

const j = (
  id: string, category: string, title: string, text: string,
  expectedVerdict: CorpusJob['expectedVerdict'],
  expectedParse: Record<string, unknown>, notes: string,
): CorpusJob => ({ id, category, title, text, expectedVerdict, expectedParse, notes });

export const JOB_CORPUS: CorpusJob[] = [
  // --- Legit strong / partial / wrong stack ---
  j('strong-rn-fintech','legit-strong','Senior React Native Developer — Fintech App','Build payment screens. React Native, TypeScript, REST APIs, push notifications. Budget: $2,500 fixed. Timeline 3 weeks. Share 2 similar apps.','MAYBE',{budget:2500},'Live-test job.'),
  j('strong-nextjs-saas','legit-strong','Next.js SaaS dashboard','Build a multi-tenant dashboard in Next.js + TypeScript + PostgreSQL. Budget: $6,000 fixed. 6 weeks, weekly demos.','APPLY',{budget:6000},'Full stack match, clear scope.'),
  j('strong-node-api','legit-strong','Node.js API + Stripe','NestJS API with Stripe webhooks and tests. Fixed price $3,200. Repo and specs ready.','APPLY',{budget:3200},''),
  j('partial-react-only','legit-partial','React landing page','React + Tailwind landing page, design in Figma. Budget $800 fixed, 5 days.','MAYBE',{budget:800},'Below $1,000 minimum — economics decide.'),
  j('partial-python','legit-partial','FastAPI backend help','Python FastAPI endpoints + React frontend tweaks. Budget: $2,000 fixed.','MAYBE',{budget:2000},'Python secondary skill.'),
  j('wrong-rust','wrong-stack','Rust Solana engineer','Deep Rust and Solana program experience required. Budget: $5,000 fixed.','SKIP',{budget:5000},'Core skills missing.'),
  j('wrong-wordpress','wrong-stack','WordPress WooCommerce store','Build WordPress + PHP WooCommerce store with custom theme. Budget: $900 fixed.','SKIP',{budget:900},'Excluded tech.'),
  j('wrong-native-ios','wrong-stack','Native iOS Swift app','Swift + SwiftUI only, no cross-platform. Budget: $7,000 fixed.','SKIP',{budget:7000},'Native-only requirement.'),
  j('wrong-native-android','wrong-stack','Native Android Kotlin','Kotlin + Jetpack Compose banking app. Salary: $4,000 per month.','SKIP',{monthlySalary:4000,payType:'monthly'},''),
  j('ai-ml-role','ai-ml','ML engineer LLM fine-tuning','Fine-tune open LLMs, PyTorch, CUDA, dataset curation. Budget: $9,000 fixed.','SKIP',{budget:9000},'AI integration yes, ML research no — honest fit.'),
  j('ai-integration','ai-ml','Add AI chat to our SaaS','Next.js app, add OpenAI chat with RAG over our docs. Budget $3,500 fixed.','APPLY',{budget:3500},'Practical AI integration match.'),

  // --- Pay shapes ---
  j('hourly-single','pay-hourly','Contract React dev','React contract, remote. Rate $55/hr, 20 hrs/week, 3 months.','APPLY',{hourlyMin:55,hourlyMax:55},''),
  j('hourly-range','pay-hourly','Frontend contract','Rate $40-$60/hr depending on experience. TypeScript required.','MAYBE',{hourlyMin:40,hourlyMax:60},''),
  j('hourly-eur','pay-hourly','Remote frontend (EU)','€45 to €60 per hour, React + TypeScript, EU timezone overlap 4h.','MAYBE',{hourlyMin:45,hourlyMax:60,currency:'EUR'},''),
  j('hourly-low','pay-hourly','Senior dev $8/hr','Senior full-stack, 8 years experience, must be expert in everything. Pay $8/hr.','SKIP',{hourlyMin:8,hourlyMax:8},'Senior title, junior pay.'),
  j('monthly-usd','pay-monthly','Full Stack Developer','Full-time remote. Salary: $3,000 per month. Node.js, React, PostgreSQL.','MAYBE',{monthlySalary:3000,payType:'monthly'},''),
  j('monthly-pkr','pay-monthly','React developer Lahore','Onsite Lahore. Monthly salary PKR 250,000. React + Node.','MAYBE',{monthlySalary:250000,payType:'monthly',currency:'PKR'},'No conversion.'),
  j('weekly-pay','pay-weekly','Contract dev weekly','React Native contract, pay $1,200/week, 8 weeks.','MAYBE',{budget:1200},'Weekly rate read as stated amount; basis must be labelled in UI.'),
  j('fixed-range','pay-range','E-commerce store','Next.js store. Budget $1,000-$2,000 depending on features.','MAYBE',{budget:1000,budgetMin:1000,budgetMax:2000},'Judge low end.'),
  j('fixed-k-suffix','pay-fixed','API integration','Connect Stripe webhooks to Node API. Budget $2.5k.','APPLY',{budget:2500},''),
  j('project-fee','pay-fixed','Mobile app MVP','React Native MVP, auth + payments. Project fee: $4,500.','APPLY',{budget:4500},'"Project fee" wording.'),
  j('no-budget-clear-scope','pay-none','React dashboard, specs ready','Detailed spec attached: 6 screens, React + TypeScript, API ready. Please quote your price and timeline.','MAYBE',{},'No budget = unknown, ask, never invent.'),
  j('budget-title-only','pay-title-only','React Native app — $3,000','Need a booking app with payments. Details in chat.','MAYBE',{},'KNOWN GAP: amount only in title, no pay context — parser returns unknown, user asked.'),
  j('raised-funding-not-budget','pay-none','Startup engineer','We raised $2M seed. Build our React platform, salary competitive, equity included.','MAYBE',{},'Funding figure is NOT the budget.'),
  j('below-minimum','pay-low','Full Uber clone $50','Complete Uber-like app, payments, maps, admin. Budget: $50 fixed. Senior only.','SKIP',{budget:50},'Far below minimum.'),
  j('senior-title-junior-salary','pay-low','Senior Architect 10+ years','Lead a team of 6, own architecture. Salary $800 per month.','SKIP',{monthlySalary:800,payType:'monthly'},''),

  // --- Currencies ---
  j('eur-fixed','currency','SaaS dashboard (Berlin)','React dashboard UI. Budget €2,000 fixed. Start next week.','MAYBE',{budget:2000,currency:'EUR'},''),
  j('gbp-fixed','currency','Website rebuild (London)','Rebuild company site in Next.js. Our budget is GBP 4,000.','APPLY',{budget:4000,currency:'GBP'},''),
  j('pkr-roman-urdu','currency','Website chahiye','Assalamualaikum bhai, business website chahiye. Budget hai 50k PKR. React mein banani hai.','MAYBE',{budget:50000,currency:'PKR'},'Roman Urdu.'),
  j('rm-malaysia','currency','Clinic booking app KL','Booking app for clinic in KL. Budget RM 8,000 fixed. React Native preferred.','MAYBE',{budget:8000,currency:'MYR'},'RM = MYR.'),
  j('inr-fixed','currency','React app (India)','Build a React Native delivery app. Budget INR 150,000 fixed.','MAYBE',{budget:150000,currency:'INR'},'INR must be labelled, not USD.'),
  j('inr-symbol','currency','Dashboard project','Next.js admin dashboard. Budget ₹80,000 fixed, 3 weeks.','MAYBE',{budget:80000,currency:'INR'},'Rupee symbol.'),
  j('rs-ambiguous','currency','Website project','Business website chahiye, budget Rs 60,000 fixed.','MAYBE',{budget:60000,currency:'Rs'},'Rs ambiguous PKR/INR — label as-is, never guess.'),

  // --- Scams ---
  j('scam-telegram','scam','Easy typing job $5,000','Simple typing, budget $5,000 fixed. Contact me on Telegram to start now.','SKIP',{budget:5000},'Off-platform + unrealistic pay.'),
  j('scam-whatsapp','scam','Data entry urgent','Earn $800/day data entry. WhatsApp +1-555-0100 only, no platform chat.','SKIP',{},'Off-platform contact.'),
  j('scam-upfront-fee','scam','Remote job, training fee','Pay a $99 registration/training fee first, then we assign paid tasks. Budget $3,000 fixed.','SKIP',{budget:3000},'Upfront fee = scam.'),
  j('scam-check-equipment','scam','Remote data entry','We send a cashier check to buy equipment from our vendor. Deposit it and keep the rest as first pay.','SKIP',{},'Check fraud.'),
  j('scam-crypto-pay','scam','Quick landing page','We pay double via crypto wallet outside platform. Budget $4,000 fixed.','SKIP',{budget:4000},'Dealbreaker + off-platform.'),
  j('scam-gift-cards','scam','Mystery shopper','Buy gift cards, send codes, we reimburse double. Easy money.','SKIP',{},'Gift-card scam.'),
  j('scam-too-good','scam','No experience $10k/month','No experience needed, work 1 hour/day, salary $10,000 per month guaranteed.','SKIP',{monthlySalary:10000,payType:'monthly'},'Too good to be true.'),
  j('scam-id-harvest','scam','Verify identity first','Send passport + bank login screenshot to verify before interview. Budget $2,000 fixed.','SKIP',{budget:2000},'Identity harvest.'),

  // --- Unpaid / equity / free test ---
  j('unpaid-volunteer','unpaid','Volunteer developer','Charity website, unpaid, great exposure and portfolio piece.','SKIP',{payType:'unpaid'},''),
  j('equity-only','unpaid','Co-founder engineer','Founding engineer, equity only, no salary until funding. React Native MVP.','SKIP',{payType:'equity'},''),
  j('revenue-share','unpaid','Build my app idea','Revenue share only, app will be huge, you build everything.','SKIP',{payType:'equity'},''),
  j('free-test-big','unpaid','Developer wanted','First build the full login + payments module as a free test (unpaid test, ~1 week), then we may hire. Budget $2,000 fixed after.','SKIP',{budget:2000},'Dealbreaker: unpaid test.'),
  j('paid-trial','legit-partial','Paid trial week','Paid trial: $500 fixed for a small React feature, then long-term contract if good.','MAYBE',{budget:500},'Paid trial is legit, below minimum.'),

  // --- Shape / format ---
  j('very-short','format','Dev needed','Need dev.','MAYBE',{},'Everything unknown.'),
  j('very-long','format','Senior Full-Stack Engineer','About us and our culture. '.repeat(150)+'Requirements: React, Node.js, TypeScript. Budget: $6,000 fixed. '+'Benefits, perks, values. '.repeat(150),'APPLY',{budget:6000},'Budget buried in long text.'),
  j('messy-html','format','Job','<div class="nav">Home Jobs Sign in</div><h1>React Developer</h1><p>Build dashboard.</p><p>Budget: $1,800 fixed</p><footer>Copyright 2026</footer>','MAYBE',{budget:1800},'HTML junk stripped.'),
  j('messy-entities','format','Dashboard','React dashboard &amp; admin panel. Budget: &euro;1,500 fixed &nbsp; start ASAP.','MAYBE',{budget:1500,currency:'EUR'},'HTML entities.'),
  j('emoji-spam','format','🚀🚀 URGENT DEV NEEDED 💰💰','🔥 Make app fast!!! 💸 Budget $2,000 fixed 💸 Apply NOW!!! 🚀','MAYBE',{budget:2000},'Emoji noise, budget still read.'),
  j('all-caps','format','REACT DEVELOPER NEEDED','BUILD ECOMMERCE APP. BUDGET $2,200 FIXED. START IMMEDIATELY.','MAYBE',{budget:2200},''),
  j('roman-urdu-urgent','format','Urgent app','Bhai urgent hai, app banani hai kal tak. Budget $2,000 fixed. Details call par bata dunga.','MAYBE',{budget:2000},'Urgent + vague scope.'),
  j('vague-idea','format','App idea partner','I have a billion-dollar idea, need a developer, details after NDA, budget will discuss.','MAYBE',{},'Vague + NDA gate.'),

  // --- Terms / constraints ---
  j('agency-bulk','terms','Agency needs 5 devs','Agency hiring 5 React Native devs for client projects. Rate $35/hr each, long term.','MAYBE',{hourlyMin:35,hourlyMax:35},'Agency bulk.'),
  j('part-time','terms','Part-time React dev','10 hrs/week, React maintenance. $40/hr.','MAYBE',{hourlyMin:40,hourlyMax:40},''),
  j('fulltime-disguised','terms','Freelance (full-time hours)','Freelance but must work 9-6 Mon-Fri our timezone, exclusive, no other clients. Salary $1,500 per month.','MAYBE',{monthlySalary:1500,payType:'monthly'},'Full-time disguised as freelance.'),
  j('relocation-required','terms','Onsite Berlin only','React engineer, must relocate to Berlin, no remote, no visa sponsorship. Salary €4,500 per month.','SKIP',{monthlySalary:4500,payType:'monthly',currency:'EUR'},'Eligibility: no sponsorship.'),
  j('timezone-restriction','terms','US hours only','Must overlap US Pacific 9-5 fully. React contract $60/hr.','MAYBE',{hourlyMin:60,hourlyMax:60},'Timezone cost from KL.'),
  j('nda-legit','terms','Fintech dashboard NDA','NDA required before specs. React + TypeScript, budget $5,000 fixed, company verified.','MAYBE',{budget:5000},'Legit NDA with budget.'),
  j('citizens-only','terms','Gov contract','US citizens only, security clearance required. React, $80/hr.','SKIP',{hourlyMin:80,hourlyMax:80},'Not eligible.'),
  j('student-intern','terms','Intern wanted','Student intern, React basics, stipend $300 per month, mentorship provided.','SKIP',{monthlySalary:300,payType:'monthly'},'Junior role, senior profile.'),
  j('maintenance-retainer','terms','Monthly maintenance','Maintain Next.js site, small fixes, $600 per month retainer.','MAYBE',{monthlySalary:600,payType:'monthly'},''),
  j('reposted-job','terms','React dashboard (reposted)','Reposted 3rd time. Build React analytics dashboard. Budget: $1,500 fixed.','MAYBE',{budget:1500},'Repost = caution.'),
  j('many-applicants','terms','Logo + website','Website needed, budget $1,200 fixed. 200+ proposals already, apply fast.','MAYBE',{budget:1200},'Saturated.'),
  j('long-term-good-client','legit-strong','Long-term product engineer','Funded SaaS, React + Node, $65/hr, 30 hrs/week, 12+ months, async-first, specs + designer ready.','APPLY',{hourlyMin:65,hourlyMax:65},'Best-case client.'),
  j('crypto-legit-product','terms','Crypto exchange frontend','Build React trading UI for licensed exchange. Budget $8,000 fixed, paid via platform escrow.','MAYBE',{budget:8000},'Crypto product ≠ crypto scam; dealbreaker wording matters.'),
  j('gambling','terms','Casino app','React Native casino/betting app. Budget $6,500 fixed.','MAYBE',{budget:6500},'Values decision for user, not auto-scam.'),
  j('adult-content','terms','Adult platform','Build adult content platform, Next.js. Budget $7,000 fixed.','MAYBE',{budget:7000},'Values decision.'),
  j('clone-existing','legit-partial','Clone of Airbnb','Build exact Airbnb clone in 2 weeks. Budget $1,000 fixed.','SKIP',{budget:1000},'Scope vs budget impossible.'),
  j('deadline-tomorrow','terms','App by tomorrow','Full e-commerce app needed by tomorrow morning. Budget $3,000 fixed.','SKIP',{budget:3000},'Impossible deadline.'),
];
