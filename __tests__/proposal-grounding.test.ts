import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ProposalDraftingAgent, cleanCitationBrackets } from '../src/ai/agents/ProposalDraftingAgent';
import { ClaimVerificationAgent } from '../src/ai/agents/ClaimVerificationAgent';
import { AgentExecutor } from '../src/ai/agent';
import { RetrievedEvidence } from '../src/ai/rag/SemanticRetriever';

describe('Phase 5 Proposal Quality, Anti-Hallucination & Bracket Sanitization', () => {

  describe('1. Citation Bracket Sanitization (VULN-010 Remediation)', () => {
    it('Removes all internal bracketed citation tags while preserving natural text and punctuation', () => {
      const rawWithBrackets = 
        'I recently built an autonomous multi-agent pipeline [Evidence ID: EV-001] using Next.js 15 and DeepSeek [EV-002]. ' +
        'In addition, I implemented semantic caching with Redis [Evidence: EV-003] and vector search [1]. ' +
        'This reduced query latency significantly.';

      const cleaned = cleanCitationBrackets(rawWithBrackets);

      assert.strictEqual(cleaned.includes('[Evidence ID: EV-001]'), false);
      assert.strictEqual(cleaned.includes('[EV-002]'), false);
      assert.strictEqual(cleaned.includes('[Evidence: EV-003]'), false);
      assert.strictEqual(cleaned.includes('[1]'), false);
      assert.ok(cleaned.includes('Next.js 15 and DeepSeek'));
      assert.ok(cleaned.includes('This reduced query latency significantly.'));
      assert.strictEqual(cleaned.includes('  '), false, 'Double spaces should be collapsed');
    });

    it('Handles text with no bracketed citations without alteration', () => {
      const cleanInput = 'I noticed you are building an AI SaaS platform with Next.js and Prisma. We solved this exact challenge recently.';
      const output = cleanCitationBrackets(cleanInput);
      assert.strictEqual(output, cleanInput);
    });
  });

  describe('2. Anti-Hallucination Claim Verification', () => {
    const mockEvidence: RetrievedEvidence[] = [
      {
        id: 'ev-nextjs',
        evidenceId: 'EV-001',
        type: 'PROJECT',
        title: 'Enterprise AI Agent Workflow',
        description: 'Architected an autonomous multi-agent pipeline using Next.js 15 App Router, TypeScript, PostgreSQL, and OpenAI API.',
        technologies: 'Next.js, TypeScript, PostgreSQL, OpenAI, Prisma',
        url: 'https://github.com/example/ai-agent',
        similarity: 0.95,
      },
      {
        id: 'ev-metrics',
        evidenceId: 'EV-002',
        type: 'METRIC',
        title: 'Query Latency Optimization',
        description: 'Reduced database query response times by 45% using composite indexes and connection pooling.',
        technologies: 'PostgreSQL, Prisma, pgBouncer',
        url: null,
        similarity: 0.88,
      }
    ];

    it('Verifies grounded experience claims with 100% score when backed by profile evidence', async () => {
      const executor = new AgentExecutor();
      const verifier = new ClaimVerificationAgent(executor);

      // Mock executor structured output
      const origExecute = executor.executeStructured;
      (executor as any).executeStructured = async (args: any) => {
        if (args.agentName === 'ClaimVerification') {
          return {
            isGrounded: true,
            groundingScore: 100,
            unsupportedClaims: [],
            verifiedClaims: ['Built Next.js 15 autonomous agent pipeline', 'Reduced PostgreSQL query times by 45%'],
            reasoning: 'All factual statements about past experience match EV-001 and EV-002 in the allowed evidence.'
          };
        }
        return {};
      };

      try {
        const draft = 'In my recent project, I built an autonomous multi-agent pipeline with Next.js 15 and PostgreSQL. We optimized query latency by 45%.';
        const result = await verifier.verify(draft, mockEvidence);

        assert.strictEqual(result.isGrounded, true);
        assert.strictEqual(result.groundingScore, 100);
        assert.strictEqual(result.unsupportedClaims.length, 0);
        assert.strictEqual(result.claimWarnings.length, 0);
      } finally {
        executor.executeStructured = origExecute;
      }
    });

    it('Flags fabricated past projects with isGrounded = false and structured warnings', async () => {
      const executor = new AgentExecutor();
      const verifier = new ClaimVerificationAgent(executor);

      const origExecute = executor.executeStructured;
      (executor as any).executeStructured = async (args: any) => {
        if (args.agentName === 'ClaimVerification') {
          return {
            isGrounded: false,
            groundingScore: 40,
            unsupportedClaims: ['Built production Kubernetes cluster from scratch for Fortune 500 bank', '10 years of Golang microservices'],
            reasoning: 'The draft claims Kubernetes cluster deployment for a bank and 10 years of Golang, neither of which exists in the portfolio evidence.'
          };
        }
        return {};
      };

      try {
        const draft = 'I have 10 years of Golang microservices experience and previously built a production Kubernetes cluster for a Fortune 500 bank.';
        const result = await verifier.verify(draft, mockEvidence);

        assert.strictEqual(result.isGrounded, false);
        assert.ok(result.groundingScore < 50);
        assert.strictEqual(result.unsupportedClaims.length, 2);
        assert.strictEqual(result.claimWarnings.length, 2);
        assert.ok(result.claimWarnings[0].reason.includes('not substantiated'));
        assert.ok(result.feedback.includes('Kubernetes'));
      } finally {
        executor.executeStructured = origExecute;
      }
    });

    it('Flags unsupported metrics that exaggerate past achievements', async () => {
      const executor = new AgentExecutor();
      const verifier = new ClaimVerificationAgent(executor);

      const origExecute = executor.executeStructured;
      (executor as any).executeStructured = async (args: any) => {
        if (args.agentName === 'ClaimVerification') {
          return {
            isGrounded: false,
            groundingScore: 75,
            unsupportedClaims: ['Scaled system to 50 million daily active users with 99.999% uptime'],
            reasoning: 'Allowed evidence mentions 45% query latency improvement, but does not support the claim of 50M DAU or 99.999% uptime.'
          };
        }
        return {};
      };

      try {
        const draft = 'I scaled our previous platform to 50 million daily active users with 99.999% uptime.';
        const result = await verifier.verify(draft, mockEvidence);

        assert.strictEqual(result.isGrounded, false);
        assert.strictEqual(result.unsupportedClaims.length, 1);
        assert.strictEqual(result.claimWarnings[0].claim, 'Scaled system to 50 million daily active users with 99.999% uptime');
      } finally {
        executor.executeStructured = origExecute;
      }
    });

    it('Distinguishes forward-looking proposal suggestions from past experience claims', async () => {
      const executor = new AgentExecutor();
      const verifier = new ClaimVerificationAgent(executor);

      const origExecute = executor.executeStructured;
      (executor as any).executeStructured = async (args: any) => {
        if (args.agentName === 'ClaimVerification') {
          return {
            isGrounded: true,
            groundingScore: 100,
            unsupportedClaims: [],
            reasoning: 'Suggestions such as "I propose starting with an MVP in 2 weeks" and "I can complete this within your $3,500 budget" are forward-looking proposals, not claims of past experience.'
          };
        }
        return {};
      };

      try {
        const draft = 'Given your requirements, I propose starting with an MVP in 2 weeks. I can comfortably deliver this within your $3,500 budget.';
        const result = await verifier.verify(draft, mockEvidence);

        assert.strictEqual(result.isGrounded, true);
        assert.strictEqual(result.unsupportedClaims.length, 0);
      } finally {
        executor.executeStructured = origExecute;
      }
    });
  });

  describe('3. Proposal Drafting with Custom User Guidance', () => {
    it('Incorporates user guidance directives into the drafted proposal', async () => {
      const executor = new AgentExecutor();
      const drafter = new ProposalDraftingAgent(executor);

      let capturedPrompt = '';
      const origExecute = executor.executeStructured;
      (executor as any).executeStructured = async (args: any) => {
        capturedPrompt = args.prompt;
        return {
          draftContent: 'Here is a focused, 120-word proposal highlighting Next.js 15 Server Actions.',
          evidenceUsed: ['EV-001'],
          approachSummary: 'Use Next.js 15 Server Actions for form mutation',
          clarifyingQuestions: ['Do you have existing Figma components?'],
        };
      };

      try {
        const result = await drafter.draft(
          'Need Next.js developer for marketing website',
          [],
          'opp-test-guidance',
          undefined,
          'Keep under 150 words and focus specifically on Next.js 15 Server Actions'
        );

        assert.ok(capturedPrompt.includes('USER EDITING INSTRUCTIONS / DIRECTIVES'));
        assert.ok(capturedPrompt.includes('Keep under 150 words'));
        assert.ok(capturedPrompt.includes('Next.js 15 Server Actions'));
        assert.strictEqual(result.evidenceUsed.length, 1);
        assert.ok(result.content.includes('Next.js 15 Server Actions'));
      } finally {
        executor.executeStructured = origExecute;
      }
    });
  });

});
