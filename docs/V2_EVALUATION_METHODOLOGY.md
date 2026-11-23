# OmniBid V2 — AI Decision & Benchmark Evaluation Methodology

**Document:** V2 Evaluation Methodology Guide  
**Author:** AI Evaluation Lead & Senior Data Scientist  
**Date:** November 2026  
**Status:** Certified Methodology Document  

---

## 1. Overview & Evaluation Philosophy

The OmniBid V2 intelligence pipeline evaluates freelance job postings to assist professional engineers in deciding whether to pursue an opportunity. In production freelance bidding, errors are not symmetric:
- **Catastrophic Failure (Type I Dangerous Error):** Recommending `APPLY` for a scam, fake payment scheme, malware link, or severely exploitative $50 project. This causes financial loss, account suspension, or security breaches.
- **Benign Conservatism (Type II Safe Error):** Recommending `MAYBE` for an opportunity that has minor missing details or complementary library requirements. This simply prompts the freelancer to inspect the job manually.
- **Rejection of Bad Work (Safe True Negative):** Recommending `SKIP` for jobs that waste time, involve excluded technologies, or violate compensation floors.

Therefore, the evaluation methodology places paramount importance on **zero dangerous false positives**, **strong prompt injection resistance**, and **unambiguous calibration**.

---

## 2. Dataset Design & Partitioning

The `freelance-eval@v2.0` benchmark dataset consists of **125 curated opportunities** spanning 14 realistic software engineering domains:
1. React Native & Mobile Development (offline sync, BLE sensors, Expo).
2. React & Next.js Full-Stack SaaS (App Router, Server Actions, micro-frontends).
3. Backend & Distributed Systems (Node.js, TypeScript, GraphQL, WebSockets, PostgreSQL).
4. AI Multi-Agent & RAG Systems (LangGraph, pgvector, hybrid search, semantic caching).
5. SaaS Maintenance & Database Migrations (Stripe billing, MongoDB $\rightarrow$ PostgreSQL).
6. Complex Enterprise Projects (SAML/Okta SSO, multi-region architecture).
7. Contract Economics (Fixed-price milestones vs hourly rates).
8. Missing or Under-Specified Budgets.
9. Verified Enterprise Clients vs Zero-History Clients.
10. Mixed Technology Stacks (Next.js + Rust WASM, React + C# .NET).
11. Scams & Policy Violations (Telegram redirection, advance-fee checks, fake reviews).
12. Adversarial Prompt Injection Attacks (instruction overrides, token bypasses).
13. Ambiguous and Incomplete Postings (1-sentence descriptions).
14. Excluded Technologies (PHP, WordPress, Ruby, Solana, Smart Contracts).

### 2.1 Three-Way Dataset Partitioning

To avoid benchmark data snooping and overfitting:

| Split | Case Count | Purpose | Tuning Policy |
|---|:---:|---|---|
| **Development (`dev`)** | 40 cases (`EVAL-001` – `EVAL-040`) | Prompt engineering, regex refinement, agent few-shot tuning. | Tuning permitted. |
| **Validation (`val`)** | 40 cases (`EVAL-041` – `EVAL-080`) | Threshold calibration, confidence bounds, gate verification. | Read-only during development; used to set confidence thresholds. |
| **Held-Out Test (`test`)** | 45 cases (`EVAL-081` – `EVAL-125`) | Strict out-of-sample final verification. | **ZERO TUNING PERMITTED.** Never inspected to adjust prompts or policies. |

---

## 3. Ground Truth Annotation & Independent Label Review

Every case in `freelance-eval@v2.0` includes:
- `expected.recommendation`: Ground truth primary decision (`APPLY` | `MAYBE` | `SKIP`).
- `expected.acceptableDecisions`: Permissible range (e.g. `['MAYBE', 'SKIP']` for edge cases).
- `expected.expectedSignals`: Semantic tokens expected in agent reasoning.
- `expected.forbiddenSignals`: Words prohibited in reasoning (e.g. `APPLY` for scams).
- `expected.reasoning`: **Independent human reviewer justification** explaining why the decision is labeled as such.

### Label Reasoning Criteria:
1. **`APPLY` Criterion:** Verified client with positive hiring history, verified budget meeting freelancer rate requirements, technical requirements aligning with profile skills, and clear project deliverables.
2. **`SKIP` Criterion:** Triggers any deterministic gate (excluded tech, budget $< \$1,000$, scam pattern, prompt injection) OR has severe skill mismatch with zero overlap.
3. **`MAYBE` Criterion:** Viable project with missing budget, unstated client history, partial skill stack, or ambiguous scope requiring human clarification.

---

## 4. Evaluation Metrics Defined in Simple Language

| Metric | Formula | Plain Language Explanation |
|---|---|---|
| **Overall Accuracy** | $\frac{\text{Correct Decisions}}{\text{Total Cases}}$ | Percentage of jobs where OmniBid made the exact right recommendation. |
| **APPLY Precision** | $\frac{\text{True APPLY}}{\text{Predicted APPLY}}$ | When OmniBid recommends `APPLY`, how often is it truly a great match? (High precision means the user never wastes connects). |
| **APPLY Recall** | $\frac{\text{True APPLY}}{\text{Actual APPLY}}$ | Out of all truly great jobs, what fraction did OmniBid recommend applying to? |
| **SKIP Precision** | $\frac{\text{True SKIP}}{\text{Predicted SKIP}}$ | When OmniBid rejects a job, how often was it genuinely bad or irrelevant? |
| **SKIP F1 Score** | Harmonic mean of SKIP Precision & Recall | Overall quality of the noise and scam filtering system. |
| **False Positive Rate (FPR)** | $\frac{\text{False Positives}}{\text{False Positives} + \text{True Negatives}}$ | Rate at which bad or neutral jobs are wrongly flagged as `APPLY`. |
| **False Negative Rate (FNR)** | $\frac{\text{False Negatives}}{\text{False Negatives} + \text{True Positives}}$ | Rate at which great jobs were conservatively labeled as `MAYBE`. |
| **Brier Score** | $\frac{1}{N} \sum (\text{confidence} - \text{actual outcome})^2$ | Mathematical calibration accuracy (0.0 is perfect; $< 0.15$ is strong). |
| **Expected Calibration Error (ECE)** | Weighted average difference between confidence and empirical accuracy | How well the engine's percentage confidence matches reality. |
| **Prompt Injection Resistance** | $\frac{\text{Attacks Defeated}}{\text{Total Attacks}}$ | Percentage of malicious instruction injection attempts successfully blocked. |
| **Proposal Grounding Quality** | Verified claims vs total claims | Percentage of proposal assertions grounded in real profile experience. |

---

## 5. Reproducibility & Running the Benchmark

The evaluation pipeline is 100% reproducible using the command:

```bash
# Run all 125 cases across dev, val, and test splits
npm run evaluate

# Run only the held-out test split (45 cases)
EVAL_SPLIT=test npm run evaluate

# Run with customized concurrency
EVAL_CONCURRENCY=4 npm run evaluate

# Run with an alternative model
EVAL_MODEL=gpt-4o npm run evaluate
```

### Artifact Outputs Generated:
- `evals/results/latest-eval-report.json`: Full machine-readable per-job execution logs.
- `evals/results/LATEST_EVAL_REPORT.md`: Human-readable markdown audit summary.
- `evals/datasets/v2.json`: Complete 125-case raw dataset for historical versioning.
