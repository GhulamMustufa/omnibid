# OmniBid V2 — Production Engineering Audit & Architecture Assessment

**Author:** Senior Staff Engineer, AI Systems Architect, QA Lead & Security Engineer  
**Date:** November 2026  
**System:** OmniBid Intelligence Engine (V1.1 → V2.0 Upgrade)  
**Repository:** `https://github.com/GhulamMustufa/omnibid`  
**Live Target:** `https://omnibid.ghulam-mustafa.com`  

---

## 1. Executive Summary

OmniBid is an AI-powered freelance opportunity triage and decision platform designed for senior engineers. It combines deterministic constraint gates (to immediately reject bad jobs, scams, and excluded technologies) with a multi-agent AI pipeline (extracting job requirements, analyzing client history, evaluating competition, computing economics, and generating anti-hallucination grounded proposals).

This audit conducts a thorough, end-to-end inspection of the repository across **10 architectural dimensions** to establish the foundation for the **V2 Production Readiness Upgrade**.

### Summary of Key Findings
- **Security & Multi-Tenancy**: Critical cross-tenant data leaks exist where the main dashboard overview loads opportunities from all users without filtering by `userId`. An Insecure Direct Object Reference (IDOR) exists on `/traces/[id]`. Server actions in `src/app/actions.ts` lack authentication and authorization checks. There is no rate limiting on the job analysis endpoint.
- **Reliability & State Machine**: Pipeline database operations run without ACID transaction boundaries (`prisma.$transaction`), leaving potential for orphaned, half-updated records or stuck runs. Background worker `pipelineProcessor` polls the database every 15s in an uncoordinated loop without concurrency locks.
- **AI Orchestration & Fault Tolerance**: Agent calls lack execution timeouts (`AbortSignal`) and exponential backoff retry jitter. Agent telemetry writes are unawaited ("fire-and-forget"), meaning database transient failures silently drop traces.
- **MCP & Ingestion**: The Upwork MCP client (`UpworkMCPClient`) is currently stubbed with `return null;` because the upstream `mcp-remote` subprocess aggressively invoked `process.exit(0)`. Email ingestion in `src/workers/ingestion.ts` crashes if Gmail credentials are unset and lacks support for multi-job digest emails and deduplication.
- **Evaluation & Benchmarking**: The golden evaluation benchmark is currently limited to 28 cases and requires expansion to >= 100 diverse scenarios covering realistic edge cases, subtle adversarial prompts, and complex real-world client profiles.
- **Proposal Generation**: Proposal text currently includes awkward raw bracketed citation markers (e.g. `[Evidence ID: EV-001]`) in client prose, and the application lacks proposal comparison, editing, and revision regeneration flows.

---

## 2. Architecture & Technology Stack Assessment

### 2.1 Current Stack Overview
| Layer | Technologies | Current Version | Status |
|---|---|---|---|
| **Framework** | Next.js (App Router, Turbopack) | 16.3.2 | Production-capable; deprecation warning for `middleware` convention in Next 16 |
| **UI Library** | React, Tailwind CSS, Base UI, Lucide | React 19.2.8, Tailwind 4 | Modern, responsive; dark mode supported |
| **Authentication** | Clerk (`@clerk/nextjs`) | 7.9.2 | Integrated, but missing route guards and row-level ownership checks |
| **ORM & Database** | Prisma ORM, Neon PostgreSQL (`@prisma/adapter-pg`) | Prisma 7.9.1, pg 8.23.0 | Schema is functional, but `prebuild` executes destructive `prisma db push` |
| **AI SDK & Models** | Vercel AI SDK (`ai`), OpenAI, DeepSeek | `ai` 6.0.264, `@ai-sdk/openai`, `@ai-sdk/deepseek` | Model router with primary/fallback mechanism |
| **Vector Search** | In-Memory Cosine Similarity + OpenAI embeddings | `text-embedding-3-small` + Lexical token fallback | Fast, works well for small portfolios; scalable to pgvector |
| **Background Processing** | Custom Node.js scripts (`imapflow`, `mailparser`) | Node.js v20.x, tsx | Unmanaged polling; lacks robust worker queue |

### 2.2 Component Hierarchy & Dead Code Analysis
- **Active Dashboard Pages**:
  - `/` — Public marketing landing page (`src/app/page.tsx`).
  - `/analyzer` — Manual job posting analyzer (`src/app/(dashboard)/analyzer/page.tsx`).
  - `/(dashboard)` — Command Center overview (`src/app/(dashboard)/page.tsx`).
  - `/history` — Opportunity history and archiving (`src/app/(dashboard)/history/page.tsx`).
  - `/profile` — Freelancer profile and constraint management (`src/app/(dashboard)/profile/page.tsx`).
  - `/traces/[id]` — Detailed pipeline execution trace and telemetry (`src/app/(dashboard)/traces/[id]/page.tsx`).
  - `/evals` — Golden evaluation benchmark dashboard (`src/app/(dashboard)/evals/page.tsx`).
- **Dead / Orphaned Code Identified**:
  - `src/components/Dashboard.tsx` is completely unreferenced across `src/app/`. It calls a non-existent API `/api/ai/generate-proposal` and logs obsolete debugging statements. It should be retired or refactored.
  - In `src/app/(dashboard)/history/HistoryClient.tsx` and `src/app/(dashboard)/profile/ProfileClient.tsx`, unused imports (`useEffect`, `setIsLoading`, `setError`) trigger ESLint warnings.

---

## 3. Security & Multi-Tenancy Audit

### 3.1 Critical Cross-Tenant Data Leaks
1. **Global Opportunity Exposure (`src/app/(dashboard)/page.tsx`)**:
   ```typescript
   // CURRENT VULNERABLE CODE:
   export default async function DashboardOverview() {
     const opportunities = await prisma.opportunity.findMany({
       orderBy: { createdAt: 'desc' },
       take: 50,
       ...
     });
   ```
   **Risk**: The query does NOT filter by `userId`. Every logged-in user (and any unauthenticated visitor if the route is open) can see the recent 50 opportunities analyzed by *all* other users.
   **Remediation**: Extract `const { userId } = await auth();` and strictly filter `where: { userId: userId ?? undefined, archived: false }`. If unauthenticated, redirect to `/sign-in`.

2. **Insecure Direct Object Reference (IDOR) on Traces (`src/app/(dashboard)/traces/[id]/page.tsx`)**:
   ```typescript
   // CURRENT VULNERABLE CODE:
   export default async function TraceDetailPage({ params }: { params: { id: string } }) {
     const { id } = await params;
     if (id !== 'demo') {
       await auth.protect();
     }
     ...
     opportunity = await prisma.opportunity.findUnique({
       where: { id },
       ...
     });
   ```
   **Risk**: While `auth.protect()` verifies that the user is logged into *some* account, the database lookup does not check `opportunity.userId === userId`. User B can read User A's proprietary proposals, pricing, client intelligence, and system prompts by enumerating or obtaining UUIDs.
   **Remediation**: Enforce `where: { id, userId }` or verify ownership prior to rendering; return 404/403 on mismatch.

3. **Unprotected Server Actions (`src/app/actions.ts`)**:
   - `updateClientStatus(clientId, status, notes)`: Executes `prisma.client.update` without authenticating the caller or verifying that the client belongs to the user.
   - `updateProposalDraft(jobId, content, status)`: Updates any proposal draft by `opportunityId` without checking session identity.
   - `logOpportunityFeedback(opportunityId, outcome, feedback)`: Records feedback without ownership checks.
   **Remediation**: Add `const { userId } = await auth(); if (!userId) throw new Error("Unauthorized");` and verify row ownership on all mutations.

4. **Unauthenticated Job Analysis API (`src/app/api/opportunities/analyze/route.ts`)**:
   - The route currently permits calls where `userId` is `null` / unauthenticated, running expensive multi-agent LLM reasoning pipeline cycles (OpenAI GPT-4o / DeepSeek).
   - Anyone can programmatically send automated requests to this endpoint, exhausting API credits.
   **Remediation**: Require authentication for live analysis, or apply a strict IP-based and token-bucket rate limiter for unauthenticated guest demo requests.

5. **Clerk Middleware Protection Gap (`src/middleware.ts`)**:
   - `clerkMiddleware()` is invoked with default config without route matching guards:
     ```typescript
     export default clerkMiddleware();
     ```
   - Protected dashboard routes (`/analyzer`, `/history`, `/profile`, `/traces`) rely solely on per-page component checks.
   **Remediation**: Define `createRouteMatcher(['/analyzer(.*)', '/history(.*)', '/profile(.*)', '/traces(.*)', '/api/opportunities(.*)', '/api/profile(.*)'])` and invoke `auth.protect()`.

---

## 4. AI Agents & Multi-Agent Orchestration Audit

### 4.1 Orchestration Workflow
The current pipeline decomposes job evaluation into 5 specialized agents plus the Decision Engine:
```
           ┌──────────────────────┐
           │ Normalized Job Input │
           └──────────┬───────────┘
                      │
     ┌────────────────┼────────────────┐
     ▼                ▼                ▼
┌─────────┐      ┌─────────┐      ┌─────────┐
│   Job   │      │ Client  │      │ Compete │
│ Agent   │      │ Agent   │      │ Agent   │
└────┬────┘      └────┬────┘      └────┬────┘
     │                │                │
     ├────────────────┴────────┐       │
     ▼                         ▼       ▼
┌─────────┐               ┌─────────┐
│ Freelanc│               │ Economic│
│ Fit     │               │ Risk    │
└────┬────┘               └────┬────┘
     │                         │
     └────────────┬────────────┘
                  ▼
         ┌─────────────────┐
         │ Decision Engine │
         │ (Deterministic  │
         │  Gates + LLM)   │
         └────────┬────────┘
                  │
        [APPLY / Forced]
                  │
                  ▼
         ┌─────────────────┐
         │ RAG & Evidence  │
         │ Ranking Agent   │
         └────────┬────────┘
                  │
                  ▼
         ┌─────────────────┐
    ┌───►│ Proposal Draft  │
    │    │ Agent           │
    │    └────────┬────────┘
    │             │
Feedback          ▼
    │    ┌─────────────────┐
    └────┤ Claim Verifier  │ (Max 3 iterations)
         └────────┬────────┘
                  ▼
          [Final Proposal]
```

### 4.2 Deficiencies in AI Reliability & Failure Recovery
1. **No Timeout Controls**:
   - `AIProvider.generateStructuredData` uses `generateObject` from the AI SDK without an `abortSignal` or timeout configuration. If upstream OpenAI or DeepSeek experience severe API latency or hanging HTTP sockets, the worker or Next.js server thread hangs indefinitely until gateway timeout.
   - **Remediation**: Implement a strict `timeoutMs` (e.g. 25,000ms) with `AbortController` in `AgentExecutor`.

2. **Uncalibrated Error Handling & Retry Logic**:
   - `AgentExecutor.ts` tries configs in a loop (`configsToTry`), but catches *all* errors identically. It does not differentiate between fatal schema validation errors, transient 429 rate limits, 503 service outages, or context-length exceptions.
   - There is no exponential backoff or jitter between retries.
   - **Remediation**: Implement categorized retry logic with exponential backoff (`Math.pow(2, attempt) * 1000 + jitter`) for transient 429/5xx errors, while failing fast on non-recoverable input errors.

3. **Fire-and-Forget Telemetry**:
   - Line 81 of `src/ai/agent.ts`: `prisma.agentRun.create({...}).catch(console.error);`.
   - If the database is under load or connection pool runs dry, trace logs are permanently lost without notice.
   - **Remediation**: Await trace logging or enqueue to a resilient in-memory trace buffer with retry capability.

4. **Prompt Injection Boundaries**:
   - Agents wrap untrusted input in `<untrusted_job_posting>` and `<untrusted_client_data>`. This is an effective defense, verified by the 4 adversarial tests in the eval suite.
   - However, `CompetitionAgent` and `EconomicAgent` do not wrap their financial/metric string interpolations inside explicit security tags, which leaves potential room for indirect injection if numeric/string fields contain malicious strings.
   - **Remediation**: Apply consistent XML boundary isolation across all 5 agents.

---

## 5. Decision Engine & Deterministic Gates Audit

### 5.1 Deterministic Precedence
The philosophy "LLMs reason; deterministic code enforces constraints" is strictly observed in `DecisionEngine.ts`:
- **Gate A (Excluded Technologies)**: Excluded stack items trigger immediate `SKIP` with `confidence: 1.0`.
- **Gate B (Confirmed Scam)**: Off-platform contact signals (`Telegram`, `WhatsApp`, paper check) trigger immediate `SKIP` with `confidence: 0.98`.
- **Gate C (Severe Budget Deficit)**: Stated budget `< (profile.minProjectBudget * 0.3)` triggers immediate `SKIP` with `confidence: 0.95`.

### 5.2 Identified Flaws & Gaps
1. **Substring False Positives in Excluded Technologies**:
   - In `FreelancerFitAgent.ts`:
     ```typescript
     const inTech = jobAnalysis.technicalRequirements.some(t => t.toLowerCase().includes(clean));
     const inProblem = jobAnalysis.actualProblem.toLowerCase().includes(clean);
     ```
   - If a freelancer excludes `C`, any mention of `CSS`, `CI/CD`, or `Cloud` could trigger a false positive match.
   - If a freelancer excludes `Go`, any word like `Django` or `MongoDB` containing "go" could trigger false match if raw substring matching is evaluated against text.
   - **Remediation**: Use regex word-boundary matching `new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i')` or exact token matching.

2. **Scam Keyword Coverage Limitations**:
   - `ClientIntelligenceAgent.ts` only checks for `telegram`, `whatsapp`, `contact me outside`, `cashier check`, `crypto payment upfront`, `pay fee`, `free trial`, `unpaid sample`.
   - Misses prevalent scam vectors: Google Hangouts, Discord, Signal, Skype interview, "wire transfer", buying equipment/laptops through fake vendor links, "pay to get verified".
   - **Remediation**: Expand regex and scam taxonomy with comprehensive heuristic rules.

3. **$0 / Unstated / Low Budget Nuances**:
   - Gate C tests `if (budget !== undefined && budget > 0 && profile?.minProjectBudget && budget < (profile.minProjectBudget * 0.3))`.
   - If an exploitative job explicitly specifies a fixed budget of `$0` or `$5`, `budget > 0` condition is bypassed if `budget === 0`.
   - **Remediation**: Explicitly treat `$0` fixed budget as an immediate Gate C or scam violation.

---

## 6. Real-World Ingestion & Parsing Audit

### 6.1 Email Ingestion Worker (`src/workers/ingestion.ts`)
1. **Fatal Startup Crash**:
   - Lines 13-16:
     ```typescript
     if (!GMAIL_USER || !GMAIL_PASS) {
       console.error("❌ Missing GMAIL_USER or GMAIL_PASS in .env");
       process.exit(1);
     }
     ```
   - Running `npm run dev:all` immediately crashes all workers if the user has not configured Gmail IMAP app passwords.
   - **Remediation**: Gracefully degrade when email credentials are absent; log a notice and keep the worker alive or idle rather than terminating the entire process.

2. **Single-Job Regex Assumption**:
   - `body.match(/~[0-9a-zA-Z]+/)` matches only the *first* Upwork job ID found in the email.
   - Upwork email alerts routinely contain digests of 5 to 15 matching jobs. All jobs after the first are silently ignored.
   - **Remediation**: Use global regex `body.matchAll(/~([0-9a-zA-Z]+)/g)` and ingest all distinct job postings found in the message.

3. **Lack of Email Message Deduplication**:
   - The worker marks emails as `\Seen`, but if the IMAP connection drops and reconnects, unread flags can be out of sync, reprocessing the same emails repeatedly.
   - **Remediation**: Store processed email `Message-ID` or hash in the database to prevent duplicate ingestion cycles.

### 6.2 Upwork MCP Client (`src/integrations/upwork/mcpClient.ts`)
- The file contains:
  ```typescript
  export class UpworkMCPClient {
    private ORG_UID = "853342360878370817";

    async getClientMetrics(jobId: string): Promise<any> {
      console.log(`[UpworkMCP] Connecting to fetch deep metrics for ${jobId}`);
      // By returning null here, we bypass the npx mcp-remote execution...
      return null;
    }
  }
  ```
- **Architectural Risk**: MCP integration is completely inoperable in its current state. The pipeline relies solely on client data provided in the payload.
- **Remediation**: Provide an isolated, robust MCP invocation client with stdio sandbox protection and timeouts that do not terminate the parent process.

---

## 7. Proposal Generation & Claim Verification Audit

### 7.1 Hallucination Prevention Pipeline
1. `ProposalDraftingAgent` is instructed to only use provided `RetrievedEvidence` items and cite their `[Evidence ID: EV-xxx]`.
2. `ClaimVerificationAgent` acts as an independent judge assessing whether any past experience, metric, or past project is fabricated.
3. If ungrounded claims are found, the verification feedback is returned to `ProposalDraftingAgent` to revise the proposal (up to 3 iterations).

### 7.2 Deficiencies in Proposal Quality & UX
1. **Awkward In-Text Citations**:
   - The agent frequently inserts literal citation markers like `"[Evidence ID: EV-001]"` into sentences intended for clients (e.g. *"I built a distributed pipeline using Next.js [Evidence ID: EV-001]."*).
   - Upwork clients find this robotic and confusing.
   - **Remediation**: Enforce clean client-facing prose; citations should be tracked in structured metadata (`evidenceUsed: string[]`) rather than polluting the client text.

2. **Missing UI Edit & Regeneration Controls**:
   - Once a proposal is drafted, the user cannot click "Regenerate" with specific instructions (e.g. "make it more concise", "focus on Next.js performance", "highlight fintech compliance").
   - There is no side-by-side proposal revision history or comparison view.
   - **Remediation**: Add a proposal regeneration and versioning API (`/api/proposals/regenerate`), allow editing with auto-save, and support side-by-side comparison of revisions.

---

## 8. Database & Transaction Safety Audit

### 8.1 Lack of Transaction Boundaries
In `OpportunityPipeline.ts`:
- Step 2 (`ingest`): Creates `Opportunity` and `JobPosting`.
- Step 3 (`enrich`): Upserts `Client` and `ClientProfile`, then updates `Opportunity`.
- Step 4 (`analyzeAndScore`): Upserts `OpportunityScore`, upserts `OpportunityDecision`, updates `Opportunity` status to `DECIDED`.
- Step 5 (`generateProposal`): Upserts `Proposal`.

**Failure Vulnerability**:
None of these steps run in an atomic transaction (`prisma.$transaction`). If a worker or pod crashes during Step 4 after scoring but before decision persistence:
- An `OpportunityScore` exists without an `OpportunityDecision`.
- The `Opportunity.status` remains in `PENDING` or `PROCESSING`.
- The record is orphaned and inconsistent.

**Remediation**: Wrap multi-entity persistence steps inside `prisma.$transaction(async (tx) => { ... })`.

### 8.2 Database Concurrency & Polling
`src/workers/pipelineProcessor.ts` runs:
```typescript
while (true) {
  const pendingOpportunities = await prisma.opportunity.findMany({
    where: { status: OpportunityStatus.PENDING },
    include: { jobPosting: true }
  });
  ...
  await sleep(15000);
}
```
If multiple instances of `pipelineProcessor` run (e.g. in horizontal container scaling), both workers will pick up the same pending opportunities simultaneously, triggering duplicate API calls to OpenAI and creating race conditions.

**Remediation**: Use atomic state transitions (e.g., `UPDATE "Opportunity" SET status = 'PROCESSING' WHERE id = ... AND status = 'PENDING' RETURNING *`), or adopt a proper distributed job queue.

---

## 9. CI/CD & Deployment Configuration Audit

### 9.1 GitHub Actions Workflow (`.github/workflows/ci.yml`)
- **Current Jobs**:
  1. `typecheck` (`npx tsc --noEmit`)
  2. `lint` (`npm run lint`)
  3. `build` (`npm run build` with PostgreSQL 15 service container)
- **Omissions**:
  - `npm test` is **NOT executed in CI**! Regressions in unit tests or deterministic gates will pass CI unnoticed.
  - No automated golden evaluation benchmark test or regression gate in CI.
  - No E2E tests run in CI.

### 9.2 Build Script Safety (`package.json`)
- `"prebuild": "npx prisma db push && npx prisma generate"`
- **Critical Deployment Risk**: `prisma db push` is designed for development prototyping, not production CI/CD. Running `db push` against production databases risks unintended schema alterations, data loss, and race conditions during blue-green deployments.
- **Remediation**: Decouple `prisma db push` from production builds; use `prisma generate` for builds and explicit migration deployment commands for production releases.

---

## 10. Vulnerability & Risk Matrix

| Risk ID | Severity | Category | Description | Impact |
|---|---|---|---|---|
| **VULN-001** | **CRITICAL** | Data Isolation | `DashboardOverview` fetches 50 opportunities without `userId` scoping | Any logged-in user can view opportunities and jobs analyzed by other users |
| **VULN-002** | **CRITICAL** | Security (IDOR) | `/traces/[id]` fetches opportunities by ID without checking `userId` ownership | Direct Object Reference leak of private client metrics, proposals, and AI traces |
| **VULN-003** | **HIGH** | Security / Auth | Server actions in `src/app/actions.ts` lack authentication and authorization | Anyone can modify proposal drafts and client ratings without an account |
| **VULN-004** | **HIGH** | API Security | `/api/opportunities/analyze` has no rate limiting or token bucket | Resource exhaustion and external LLM cost inflation via automated spam |
| **VULN-005** | **HIGH** | Reliability | Absence of database transactions (`prisma.$transaction`) in pipeline | Partial writes and database corruption upon runtime interruptions |
| **VULN-006** | **HIGH** | Fault Tolerance | `AgentExecutor` lacks request timeouts and exponential backoff retry jitter | Workers hang indefinitely during upstream AI API outages |
| **VULN-007** | **MEDIUM** | Ingestion | IMAP email listener exits on missing credentials and misses multi-job digests | Worker crashes; only 1 job parsed per alert email |
| **VULN-008** | **MEDIUM** | Decision Logic | Substring matching in `FreelancerFitAgent` causes false positive excluded tech matches | Words like "CSS" or "Django" can falsely trigger exclusions like "C" or "Go" |
| **VULN-009** | **MEDIUM** | Quality / UX | Inline bracketed citation tags (`[Evidence ID: ...]`) appear in client proposals | Unprofessional proposal tone confusing Upwork clients |
| **VULN-010** | **LOW** | Code Hygiene | Dead legacy `Dashboard.tsx` references broken `/api/ai/generate-proposal` | Code clutter and developer confusion |
| **VULN-011** | **LOW** | CI/CD | `npm test` omitted from `.github/workflows/ci.yml` | Unit test regressions could merge to main without detection |

---

## 11. V2 Implementation Plan (Phases 2–8)

Following the audit, the upgrade will proceed in small, verified phases with separate commits and pre-commit checks (`npx tsc --noEmit && npm run build`):

### Phase 2: Security & Reliability Hardening
1. Add strict `userId` filtering on `DashboardOverview` (`src/app/(dashboard)/page.tsx`) and ownership verification on `TraceDetailPage` (`src/app/(dashboard)/traces/[id]/page.tsx`).
2. Secure all server actions in `src/app/actions.ts` with Clerk session validation and tenant ownership checks.
3. Configure Clerk route protection in `src/middleware.ts` for dashboard and API routes.
4. Implement IP and user-based token bucket rate limiting on `/api/opportunities/analyze`.
5. Add execution timeouts (`AbortController` with 25s limit) and exponential backoff retry logic to `AgentExecutor`.
6. Enclose multi-step database writes in `OpportunityPipeline` inside atomic `prisma.$transaction`.

### Phase 3: Intelligence & Scoring Improvements
1. Fix substring matching in `FreelancerFitAgent` using word-boundary regex tokenization.
2. Expand scam and policy violation taxonomy in `ClientIntelligenceAgent` and `DecisionEngine`.
3. Improve client credibility analysis and economic estimation for unstated budgets.
4. Ensure rigorous 4-tier evidence tagging (`VERIFIED`, `INFERRED`, `UNKNOWN`, `CONTRADICTED`) across all decisions.

### Phase 4: Real-World Ingestion & Parsing
1. Refactor email ingestion worker (`src/workers/ingestion.ts`) to handle multi-job digest emails, deduplicate by message ID, and degrade gracefully if email credentials are not supplied.
2. Build a robust, sandboxed MCP client execution wrapper with timeout controls that prevents child process exit propagation.
3. Maintain manual job input on `/analyzer` as a first-class, rock-solid fallback.

### Phase 5: Proposal Quality Upgrade
1. Revise `ProposalDraftingAgent` and `ClaimVerificationAgent` prompts to produce natural, senior-engineer client prose without robotic inline bracketed tags, while strictly maintaining evidence grounding.
2. Add proposal editing, regenerating, and revision history comparison capabilities in the API and UI.
3. Ensure no proposal is ever automatically submitted.

### Phase 6: Comprehensive End-to-End Testing Suite
1. Build an extensive test suite covering the full journey: Ingestion → Normalization → Security Gates → Multi-Agent Analysis → Scoring → Decision → Proposal → Persistence → Trace.
2. Cover all 17 mandatory scenarios: verified clients, missing client info, extreme low budget, scam/off-platform, prompt injection, excluded tech, mixed stack, unrealistic scope, unstated budget, duplicate jobs, malformed input, AI provider timeout, malformed AI response, DB failure, cross-tenant isolation, profile updates, and email multi-job digests.

### Phase 7: Golden Benchmark Expansion & Evaluation
1. Expand the evaluation dataset from 28 cases to >= 100 diverse scenarios in `src/evals/dataset.ts` and `evals/datasets/v1.json`.
2. Execute actual evaluation runs and report real metrics: accuracy, APPLY/SKIP precision and recall, Brier calibration, unknown preservation, adversarial injection resistance, latency, and cost per evaluation.

### Phase 8: Final Verification & Release Reports
1. Run full verification suite: `npm test`, `npm run evaluate`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
2. Generate final documentation artifacts:
   - `docs/V2_IMPLEMENTATION_REPORT.md`
   - `docs/V2_E2E_TEST_REPORT.md`
   - `docs/V2_SECURITY_REPORT.md`
   - `docs/V2_RELEASE_READINESS.md`
