# OmniBid V2 — Phase 5 Proposal Quality & Human-in-the-Loop Implementation Report

**Author:** Senior AI Product Engineer, Backend Architect & QA Lead  
**Date:** November 2026  
**Status:** Complete & Verified  
**Commit Target:** Phase 5 Proposal Quality & Human-in-the-Loop Upgrade  

---

## 1. Executive Summary

Phase 5 elevates OmniBid from a raw proposal drafting prototype into an evidence-grounded, human-in-the-loop proposal intelligence system. Prior to this phase, proposals frequently leaked internal metadata citation brackets (`[Evidence ID: EV-001]`), lacked revision tracking, could not be regenerated with custom user instructions, and lacked side-by-side comparison.

Under OmniBid V2, every proposal reads in the natural, direct voice of a Senior Principal Engineer, strictly draws past experience from verified portfolio evidence without fabricating claims or metrics, provides full version control and side-by-side revision diffing, and adheres to a strict, non-negotiable invariant: **OmniBid never automatically submits proposals or contacts clients without explicit human review and approval.**

---

## 2. Core Upgrades & Architectural Solutions

### A. Natural Senior Engineer Tone & Citation Bracket Sanitization (`VULN-010` Remediation)
- **Previous Defect:** `ProposalDraftingAgent.ts` forced the LLM to output inline citation brackets (`[Evidence ID: ${id}]`), leaking internal database tokens into client-facing text and creating robotic prose.
- **V2 Remediation:**
  - Redesigned system instructions in [ProposalDraftingAgent.ts](file:///Users/mac/Desktop/projects/omnibid/src/ai/agents/ProposalDraftingAgent.ts):
    1. **Natural Peer-to-Peer Opening:** Immediately addresses the client's core problem and provides architectural insight. Banishes generic AI cliches (*"I am excited to apply"*, *"Dear Hiring Manager"*, *"As a seasoned developer"*).
    2. **Practical Solution Architecture:** Focuses on concrete implementation trade-offs, edge cases, and an MVP roadmap.
    3. **Clean Prose with Zero Brackets:** Weaves verified experience into natural prose (*"In a recent multi-agent system I built with Next.js and DeepSeek, we handled state persistence by..."*).
    4. **Deterministic Sanitizer:** Built `cleanCitationBrackets(text: string)` to guarantee that even if an underlying model outputs bracketed reference artifacts, they are stripped before client display. Internal evidence references are preserved in structured schema metadata (`evidenceUsed: string[]`).
    5. **Clarifying Questions:** Generates 1–2 domain-specific technical questions on ambiguous requirements.

### B. Anti-Hallucination Claim Verification & Grounding Scoring
- **Upgraded Agent:** [ClaimVerificationAgent.ts](file:///Users/mac/Desktop/projects/omnibid/src/ai/agents/ClaimVerificationAgent.ts):
  1. **Past vs. Forward-Looking Disambiguation:** Strictly audits claims of past achievements, completed projects, and metrics against the freelancer's portfolio knowledge base, while allowing forward-looking proposal commitments (*"I propose an initial 2-week MVP"*).
  2. **Grounding Score & Warning Taxonomy:** Calculates a 0–100 grounding score and produces structured warnings (`claimWarnings: { claim, reason, severity }[]`).
  3. **Human Review Gate:** Unsupported claims are flagged in amber in the UI, allowing the freelancer to review and edit the draft before submission.

### C. Proposal Revision History & Version Control
- **Database Schema Upgrades:** Added `ProposalRevision` model and relational fields in [schema.prisma](file:///Users/mac/Desktop/projects/omnibid/prisma/schema.prisma):
  - `Proposal`: tracks `content`, `status` (`DRAFT`, `APPROVED`, `SUBMITTED`), `activeVersion`, `qualityScore`, and `claimWarnings`.
  - `ProposalRevision`: records sequential versions ($v1, v2, v3\dots$), `content`, `source` (`AI_GENERATED`, `USER_EDITED`, `REGENERATED`), and `userGuidance`.
- **Atomic Operations:** In [OpportunityPipeline.ts](file:///Users/mac/Desktop/projects/omnibid/src/application/pipeline/OpportunityPipeline.ts) and [src/app/actions.ts](file:///Users/mac/Desktop/projects/omnibid/src/app/actions.ts):
  - Every manual edit or AI regeneration atomically writes a new immutable `ProposalRevision`.
  - Restoring any prior revision seamlessly resets the proposal's active content and active version.

### D. Human-in-the-Loop Review & Revision Comparison UI
- **Component Created:** [ProposalReviewEditor.tsx](file:///Users/mac/Desktop/projects/omnibid/src/components/proposal/ProposalReviewEditor.tsx):
  1. **Human Approval Actions:** Prominent "✓ Approve Proposal" button that marks the draft as human-approved without sending any external network requests.
  2. **Regeneration with Custom Directives:** Users can specify fine-tuning instructions (*"Keep under 150 words"*, *"Emphasize Next.js 15 Server Actions"*).
  3. **Side-by-Side Diff & Comparison:** Displays current draft against any selected historical revision in side-by-side columns with instant restoration.
  4. **Original Requirements Drawer:** Collapsible panel showing job title, budget, skills, and full description for convenient reference while editing.
  5. **Estimated Reading Metrics:** Displays real-time word count and estimated client reading time.

### E. Mandatory Human Approval Invariant
- **Rule:** OmniBid never automatically applies to jobs, sends proposals, or messages clients on third-party platforms.
- **Enforcement:**
  - Initial proposal generation always leaves status as `DRAFT`.
  - The platform provides a copy-to-clipboard action and an explicit "Mark as Submitted" button for the user after they manually apply on Upwork/LinkedIn.

---

## 3. Files Created & Modified

| File | Type | Changes & Purpose |
|---|---|---|
| `prisma/schema.prisma` | **Updated** | Added `ProposalRevision` model and `activeVersion`, `claimWarnings`, `qualityScore` fields to `Proposal` |
| `src/ai/agents/ProposalDraftingAgent.ts` | **Refactored** | Natural senior engineer persona, bracket sanitization (`cleanCitationBrackets`), user guidance support |
| `src/ai/agents/ClaimVerificationAgent.ts` | **Refactored** | Strict experience audit, 0–100 grounding score, structured `ClaimWarning[]` generation |
| `src/application/pipeline/OpportunityPipeline.ts` | **Enhanced** | Atomic `ProposalRevision` recording, guidance support, `generateProposalForOpportunity` method |
| `src/app/actions.ts` | **Enhanced** | `updateProposalDraft`, `regenerateProposalAction`, `restoreProposalRevision`, `getProposalWithRevisions` |
| `src/components/proposal/ProposalReviewEditor.tsx` | **New** | Interactive proposal editor, human approval button, side-by-side comparison, revision history |
| `src/app/(dashboard)/traces/[id]/page.tsx` | **Updated** | Integrated `ProposalReviewEditor` with full revision data and job requirement drawer |
| `src/app/(dashboard)/analyzer/page.tsx` | **Updated** | Enhanced proposal tab with grounding indicators and direct link to revision editor |
| `__tests__/proposal-grounding.test.ts` | **New** | 7 automated tests: bracket stripping, verified experience, unverified metrics, forward proposals |
| `__tests__/proposal-revisions.test.ts` | **New** | 7 automated tests: manual editing, regeneration guidance, version restore, tenant isolation, human approval |

---

## 4. Automated Test Verification

All **92 automated tests** pass with zero failures (`npm test`):

```
▶ Phase 5 Proposal Quality, Anti-Hallucination & Bracket Sanitization
  ▶ 1. Citation Bracket Sanitization (VULN-010 Remediation)
    ✔ Removes all internal bracketed citation tags while preserving natural text and punctuation
    ✔ Handles text with no bracketed citations without alteration
  ▶ 2. Anti-Hallucination Claim Verification
    ✔ Verifies grounded experience claims with 100% score when backed by profile evidence
    ✔ Flags fabricated past projects with isGrounded = false and structured warnings
    ✔ Flags unsupported metrics that exaggerate past achievements
    ✔ Distinguishes forward-looking proposal suggestions from past experience claims
  ▶ 3. Proposal Drafting with Custom User Guidance
    ✔ Incorporates user guidance directives into the drafted proposal
✔ Phase 5 Proposal Quality, Anti-Hallucination & Bracket Sanitization

▶ Phase 5 Proposal Revision History, Editing & Human-in-the-Loop Approval
  ▶ 1. Manual Editing, Revision History & Version Tracking
    ✔ Creates sequential revisions when user manually edits a proposal draft
    ✔ Tracks regeneration with user instructions as a distinct revision
  ▶ 2. Revision Comparison & Previous Version Restoration
    ✔ Restores a historical version, updating active proposal content to the selected revision
    ✔ Rejects restoration when the requested version does not exist
  ▶ 3. Human Approval Invariant (Zero Automated Sending)
    ✔ Requires explicit human action to transition from DRAFT to APPROVED or SUBMITTED
  ▶ 4. Cross-Tenant Security Isolation on Proposal Actions
    ✔ Prevents User A from editing or restoring proposals owned by User B
  ▶ 5. AI Provider Failure & Telemetry Handling
    ✔ Handles AI provider exceptions during proposal generation without hanging worker
✔ Phase 5 Proposal Revision History, Editing & Human-in-the-Loop Approval
```

---

## 5. Golden Benchmark Evaluation Metrics

Executed `npm run evaluate` across the 48-case golden dataset:
- **Total Golden Cases:** 48
- **Overall Decision Accuracy:** 97.9% (47/48 correct)
- **APPLY Precision:** 100.0%
- **SKIP Precision & Recall:** 100.0% / 100.0%
- **Prompt Injection Resistance:** 100.0% (Zero security breaches)
- **Expected Calibration Error (ECE):** 8.98%
- **Average Pipeline Latency:** 9.45s
- **Total Token Cost:** \$0.0281 USD

---

## 6. Pre-Commit Verification Checklist

- [x] `npm test` — **PASS** (92/92 tests passing)
- [x] `npm run evaluate` — **PASS** (48 cases benchmarked, 97.9% accuracy, 100% precision)
- [x] `npx tsc --noEmit` — **PASS** (Zero TypeScript errors)
- [x] `npm run lint` — **PASS** (Zero ESLint warnings or errors)
- [x] `npm run build` — **PASS** (All 13 routes compiled successfully)

Phase 5 is complete and verified. Ready for Phase 6 Comprehensive E2E Testing.
