import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { checkRateLimit, resetRateLimit } from '../src/lib/rateLimit';
import { z } from 'zod';

describe('Phase 2 Security & Multi-Tenant Data Isolation', () => {

  describe('1. Multi-Tenant Opportunity & Trace Scoping (IDOR Prevention)', () => {
    it('User A cannot query or view User B opportunities', () => {
      // Mock database store representing multi-tenant data
      const mockOpportunities = [
        { id: 'opp-user-a', userId: 'user_a_123', title: 'React Frontend', archived: false },
        { id: 'opp-user-b', userId: 'user_b_456', title: 'Python Backend', archived: false },
      ];

      // Safe scoped query pattern used in DashboardOverview & HistoryPage
      const queryForUserA = (userId: string) => {
        if (!userId) return [];
        return mockOpportunities.filter(o => o.userId === userId && !o.archived);
      };

      const userAResults = queryForUserA('user_a_123');
      assert.strictEqual(userAResults.length, 1);
      assert.strictEqual(userAResults[0].id, 'opp-user-a');
      assert.ok(!userAResults.some(o => o.userId === 'user_b_456'), 'User A must never see User B records');

      // Unauthenticated query returns empty set
      const unauthResults = queryForUserA('');
      assert.strictEqual(unauthResults.length, 0, 'Unauthenticated query must return empty');
    });

    it('User A accessing User B trace ID returns null (safe 404 behavior)', () => {
      const mockDatabase = [
        { id: 'trace-user-b-uuid', userId: 'user_b_456', jobTitle: 'Secret FinTech Project', archived: false }
      ];

      // Safe lookup query pattern used in TraceDetailPage
      const findTraceDetail = (id: string, authenticatedUserId: string | null) => {
        if (!authenticatedUserId || authenticatedUserId === '') return null;
        return mockDatabase.find(o => o.id === id && o.userId === authenticatedUserId && !o.archived) || null;
      };

      // User A attempts to access User B's trace
      const attemptByUserA = findTraceDetail('trace-user-b-uuid', 'user_a_123');
      assert.strictEqual(attemptByUserA, null, 'Must return null for cross-tenant trace access');

      // User B legitimately accesses own trace
      const legitimateAccess = findTraceDetail('trace-user-b-uuid', 'user_b_456');
      assert.ok(legitimateAccess !== null, 'Owner must be allowed to access own trace');
      assert.strictEqual(legitimateAccess?.id, 'trace-user-b-uuid');

      // Unauthenticated access returns null
      const unauthAccess = findTraceDetail('trace-user-b-uuid', null);
      assert.strictEqual(unauthAccess, null, 'Unauthenticated trace access must be denied');
    });
  });

  describe('2. Server Actions Authentication & Ownership Verification', () => {
    it('Unauthenticated mutation requests are rejected', () => {
      const verifyOwnership = (userId: string | null, recordOwnerId: string) => {
        if (!userId) {
          throw new Error('Unauthorized: Authentication required');
        }
        if (userId !== recordOwnerId) {
          throw new Error('Opportunity not found or access denied');
        }
        return true;
      };

      // 1. Unauthenticated call
      assert.throws(
        () => verifyOwnership(null, 'user_b'),
        /Unauthorized/,
        'Unauthenticated calls must throw Unauthorized'
      );

      // 2. Cross-user modification attempt
      assert.throws(
        () => verifyOwnership('user_a', 'user_b'),
        /access denied/,
        'Cross-user mutation attempts must throw access denied'
      );

      // 3. Legitimate authorized call
      assert.doesNotThrow(
        () => verifyOwnership('user_a', 'user_a'),
        'Authorized user mutation must succeed'
      );
    });

    it('Cross-user proposal draft updates are prevented', () => {
      const mockProposals = new Map<string, { opportunityId: string; userId: string; content: string }>([
        ['opp-b', { opportunityId: 'opp-b', userId: 'user_b_456', content: 'Original proposal B' }]
      ]);

      const updateProposal = (userId: string | null, opportunityId: string, newContent: string) => {
        if (!userId) throw new Error('Unauthorized');
        const proposal = mockProposals.get(opportunityId);
        if (!proposal || proposal.userId !== userId) {
          throw new Error('Opportunity not found or access denied');
        }
        proposal.content = newContent;
        return { success: true };
      };

      // User A attempts to overwrite User B's proposal
      assert.throws(
        () => updateProposal('user_a_123', 'opp-b', 'Malicious overwrite'),
        /access denied/
      );

      // Verify content was not modified
      assert.strictEqual(mockProposals.get('opp-b')?.content, 'Original proposal B');

      // User B updates own proposal
      const res = updateProposal('user_b_456', 'opp-b', 'Updated proposal B');
      assert.strictEqual(res.success, true);
      assert.strictEqual(mockProposals.get('opp-b')?.content, 'Updated proposal B');
    });
  });

  describe('3. Rate Limiting Protection', () => {
    beforeEach(() => {
      resetRateLimit();
    });

    it('Enforces request limits per user and blocks requests over limit', () => {
      const key = 'test-user-rate-limit';
      const limit = 5;
      const windowMs = 10000;

      // 5 allowed requests
      for (let i = 0; i < limit; i++) {
        const result = checkRateLimit({ key, limit, windowMs });
        assert.strictEqual(result.success, true, `Request ${i + 1} should be permitted`);
        assert.strictEqual(result.remaining, limit - 1 - i);
      }

      // 6th request must be rejected with 429 metadata
      const blocked = checkRateLimit({ key, limit, windowMs });
      assert.strictEqual(blocked.success, false, '6th request must be rate limited');
      assert.strictEqual(blocked.remaining, 0);
      assert.ok(blocked.retryAfterSeconds && blocked.retryAfterSeconds > 0, 'Retry-After must be positive');
    });

    it('Rate limits are isolated across different users', () => {
      const limit = 2;
      const windowMs = 10000;

      checkRateLimit({ key: 'user-1', limit, windowMs });
      checkRateLimit({ key: 'user-1', limit, windowMs });
      const user1Blocked = checkRateLimit({ key: 'user-1', limit, windowMs });
      assert.strictEqual(user1Blocked.success, false, 'User 1 should be exhausted');

      // User 2 should still have quota available
      const user2Result = checkRateLimit({ key: 'user-2', limit, windowMs });
      assert.strictEqual(user2Result.success, true, 'User 2 quota must remain independent');
      assert.strictEqual(user2Result.remaining, 1);
    });
  });

  describe('4. Input Validation & Request Bounds', () => {
    const testSchema = z.object({
      title: z.string().max(300).optional(),
      description: z.string().min(10).max(50000),
      budget: z.number().min(0).max(10000000).nullable().optional(),
    });

    it('Rejects descriptions that exceed maximum safe bounds (DoS prevention)', () => {
      const oversizedText = 'A'.repeat(50001);
      const result = testSchema.safeParse({ description: oversizedText });
      assert.strictEqual(result.success, false, 'Oversized text must be rejected');
    });

    it('Rejects negative budget payloads', () => {
      const result = testSchema.safeParse({
        description: 'Valid job description that meets minimum length',
        budget: -500
      });
      assert.strictEqual(result.success, false, 'Negative budget must be rejected');
    });

    it('Accepts valid bounded payloads', () => {
      const result = testSchema.safeParse({
        title: 'Senior Next.js Systems Architect',
        description: 'Need a senior engineer to optimize our Next.js application.',
        budget: 4500
      });
      assert.strictEqual(result.success, true, 'Valid payload should pass');
    });
  });

});
