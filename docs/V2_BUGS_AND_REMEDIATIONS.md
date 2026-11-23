# OmniBid V2 — Bugs Discovered During End-to-End Testing & Remediations

**Document:** Phase 6 Defect & Remediation Audit  
**Author:** QA Lead & Senior Staff Software Engineer  
**Date:** November 2026  
**Status:** All Discovered Defects Resolved & Verified  

---

## 1. Overview

During the execution of Phase 6 comprehensive end-to-end testing (encompassing 18 pipeline scenarios, 10 lifecycle edge cases, 6 Playwright browser tests, and 48 live LLM golden benchmark evaluations), five bugs were uncovered.

Each bug was analyzed for root cause, remediated with minimal architectural footprint, and verified via automated regression tests.

---

## 2. Detailed Bug Log & Remediations

### Bug 1: OpenAI Strict Schema Validation Error in Claim Verification Agent

- **Component:** `src/ai/agents/ClaimVerificationAgent.ts`
- **Severity:** High
- **Symptom:** When evaluating proposals against live OpenAI structured outputs (`response_format: { type: 'json_schema' }`), the API returned:
  ```text
  Invalid schema for response_format 'verification_result': In context=(), 'required' is required to be supplied and to be an array including every key in properties.
  ```
  This caused the agent to fail on primary structured calls and fall back into unstructured retries, inflating latency.
- **Root Cause:** OpenAI's strict mode JSON schema validator requires that every property in an object's schema be listed in the `required` array. The Zod schema in `ClaimVerificationAgent.ts` had optional or defaulted fields (`.optional()`, `.default(...)`) that omitted keys from the required list in the derived JSON schema.
- **Remediation:** Refactored `verificationSchema` in `ClaimVerificationAgent.ts` so that all fields are explicitly non-optional and required:
  ```typescript
  const verificationSchema = z.object({
    isGrounded: z.boolean(),
    groundingScore: z.number().min(0).max(100),
    unsupportedClaims: z.array(z.string()),
    verifiedPoints: z.array(z.string()),
    critique: z.string(),
  });
  ```
- **Verification:** Live golden benchmark evaluation (`npm run evaluate`) and unit tests now execute with 100% structured output compliance on OpenAI models.

---

### Bug 2: Missing Defensive Fallback in Decision Engine for Client Risk Signals

- **Component:** `src/application/engine/DecisionEngine.ts` (Line 115)
- **Severity:** Medium
- **Symptom:** Unhandled `TypeError: Cannot read properties of undefined (reading 'length')` occurred when processing opportunities where `clientAnalysis.riskSignals` was undefined or structured as `riskFactors`.
- **Root Cause:** The `DecisionEngine.decide` method directly accessed `clientAnalysis.riskSignals.length` without checking if `riskSignals` was present on the input object. When certain mock objects or legacy client analysis records provided `riskFactors` instead of `riskSignals`, a null dereference crashed the evaluation step.
- **Remediation:** Added a defensive fallback chain in `DecisionEngine.ts`:
  ```typescript
  const clientSignals = clientAnalysis.riskSignals || (clientAnalysis as any).riskFactors || [];
  ```
- **Verification:** Verified via `__tests__/e2e-pipeline-scenarios.test.ts` across all 18 scenarios, ensuring that malformed or legacy client analyses cannot trigger an unhandled exception.

---

### Bug 3: Public Demo Trace `/traces/demo` Intercepted by Clerk Middleware

- **Component:** `src/middleware.ts`
- **Severity:** Medium
- **Symptom:** Unauthenticated visitors attempting to view the public demo trace at `/traces/demo` were unexpectedly redirected to `/sign-in`.
- **Root Cause:** The `isProtectedRoute` matcher in `src/middleware.ts` included `"/traces(.*)"`, which matched both private traces (`/traces/[id]`) and the public marketing showcase (`/traces/demo`).
- **Remediation:** Updated `src/middleware.ts` to explicitly allow `/traces/demo` to bypass the authentication gate while keeping all other `/traces/*` routes strictly protected:
  ```typescript
  // Allow public demo trace to be viewed without authentication
  if (req.nextUrl.pathname === '/traces/demo') {
    return;
  }
  ```
- **Verification:** Verified in Playwright browser test 3 (`Visitor can inspect public demo trace with complete pipeline audit trail`), which now renders without authentication.

---

### Bug 4: Playwright Selector Strict Mode Violation on Dashboard Header

- **Component:** `e2e/omnibid-browser-e2e.spec.ts`
- **Severity:** Low (Test Automation)
- **Symptom:** Playwright test failure with error:
  ```text
  Error: strict mode violation: locator('header, nav') resolved to 2 elements:
    1) <header class="sticky top-0 z-40 ...">
    2) <nav class="flex items-center gap-6">
  ```
- **Root Cause:** Using a combined selector `'header, nav'` matched both elements simultaneously, triggering Playwright's strict mode constraint.
- **Remediation:** Scoped the locator specifically to `page.locator('header').first()`.
- **Verification:** Test 1 now passes cleanly in under 3 seconds.

---

### Bug 5: Proposal Review Editor Status Notification Assertion Mismatch in Demo Mode

- **Component:** `e2e/omnibid-browser-e2e.spec.ts` / `src/components/proposal/ProposalReviewEditor.tsx`
- **Severity:** Low (Test Automation)
- **Symptom:** In Playwright test 4, clicking "Save Draft" on `/traces/demo` timed out waiting for the notification text `'saved successfully'`.
- **Root Cause:** In demo mode (`isDemo = true`), `ProposalReviewEditor` presents a specialized notification (`'Demo proposal updated locally.'`), whereas in authenticated mode it presents `'✓ Draft saved successfully.'`. The test assertion did not account for the demo mode notification text.
- **Remediation:** Updated the Playwright assertion to accept either demo or persistent confirmation messages:
  ```typescript
  await expect(
    page.locator('text=saved successfully')
      .or(page.locator('text=Draft saved'))
      .or(page.locator('text=Demo proposal updated locally'))
      .first()
  ).toBeVisible({ timeout: 5000 });
  ```
- **Verification:** Test 4 passed in 2.2 seconds; visual confirmation captured in `e2e/screenshots/04-proposal-edited-draft.png`.

---

## 3. Summary of Remediations

All five defects were resolved with zero regressions introduced:
- **No changes were made that degrade Phase 2 multi-tenant security.**
- **No changes relaxed Phase 3 deterministic gates.**
- **No changes impacted Phase 4 ingestion fault tolerance.**
- **No changes modified Phase 5 proposal senior tone or bracket-removal rules.**

The full test suite (`npm test`, `npx playwright test`, `npm run evaluate`, `npm run build`) runs cleanly with zero failures.
