# Evidence-Grounded Proposal Knowledge System

This document explains how OmniBid guarantees that generated proposals **never invent fake experience, imaginary clients, or exaggerated metrics**.

---

## 1. In Plain English: How It Works

Most AI proposal tools make up whatever sounds impressive. A freelancer who knows basic JavaScript might find the AI claiming they have "7 years of distributed Kubernetes experience." Smart clients spot these lies immediately.

**OmniBid prevents this with a strict rule:**
> *"The AI can only talk about past projects and skills you have actually proven in your profile."*

1. When drafting a proposal, the AI is given your real past projects and verified skills.
2. An independent **Claim Verifier** reads the generated proposal sentence by sentence.
3. If the draft contains any skill or accomplishment not present in your profile, the draft is flagged.
4. Internal evidence tags are kept in the database for your audit records, but cleaned from the proposal text so it reads naturally and professionally.

---

## 2. In-Memory Cosine Matching vs. Heavy Vector Databases

For a single freelancer or small agency, your entire portfolio consists of 15 to 100 projects and case studies. 

Instead of requiring expensive cloud vector databases (like Pinecone or Weaviate):
- OmniBid stores skill and project embeddings directly in system memory.
- It performs instant cosine similarity comparisons in JavaScript.
- This provides sub-millisecond retrieval speed with zero extra database costs or infrastructure complexity.

---

## 3. The 5-Step Grounded Proposal Pipeline

```
1. Problem Extraction ──► 2. Evidence Retrieval ──► 3. Natural Proposal ──► 4. Claim Verifier ──► 5. Human Approval
 (Finds client needs)     (Pulls matching proof)    (Senior tone & flow)    (Flags fake claims)    (Review, edit, send)
```

1. **Problem Extraction:** `JobIntelligenceAgent` identifies the client's actual pain points from the job description.
2. **Evidence Retrieval:** The system retrieves your most relevant past projects, case studies, and achievements.
3. **Natural Drafting:** `ProposalGeneratorAgent` writes a conversational, senior proposal that begins by solving the client's problem — without robotic AI cliches.
4. **Claim Verification:** `ClaimVerifier` audits every factual claim. If an unsupported skill is detected, it is flagged for your review.
5. **Human Approval:** You review the proposal, make any desired edits, inspect revision history diffs, and copy the final version with one click.

---

## 4. Full Traceability and Provenance

When a proposal is approved:
- The exact portfolio items that backed each claim are saved in the database under `Proposal.evidenceUsed`.
- Internal citation brackets (like `[EVID-1]`) are automatically cleaned from the text so the client only sees clean, professional writing.
- You have complete proof of why every claim was made.
