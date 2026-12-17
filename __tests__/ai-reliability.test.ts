import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  classifyAIError, 
  AIErrorKind, 
  calculateBackoffDelay 
} from '../src/ai/agent';

describe('Phase 2 AI & Database Reliability', () => {

  describe('1. AI Error Classification & Discriminative Handling', () => {
    it('Correctly classifies 429 and rate limit errors as retryable', () => {
      const err429 = { status: 429, message: 'Too Many Requests' };
      const classified = classifyAIError(err429);
      assert.strictEqual(classified.kind, AIErrorKind.RATE_LIMIT);
      assert.strictEqual(classified.retryable, true);
      assert.strictEqual(classified.statusCode, 429);

      const errRate = new Error('rate_limit_exceeded');
      const classifiedRate = classifyAIError(errRate);
      assert.strictEqual(classifiedRate.kind, AIErrorKind.RATE_LIMIT);
      assert.strictEqual(classifiedRate.retryable, true);

      // insufficient_quota = billing credits exhausted (live failure 17 Dec
      // 2026). Retrying the same provider cannot help; executor must fall
      // back to another provider immediately.
      const errQuota = new Error('insufficient_quota');
      const classifiedQuota = classifyAIError(errQuota);
      assert.strictEqual(classifiedQuota.kind, AIErrorKind.FATAL_CLIENT);
      assert.strictEqual(classifiedQuota.retryable, false);
    });

    it('Correctly classifies 5xx and network timeouts as transient server errors', () => {
      const err503 = { status: 503, message: 'Service Unavailable' };
      const classified503 = classifyAIError(err503);
      assert.strictEqual(classified503.kind, AIErrorKind.TRANSIENT_SERVER);
      assert.strictEqual(classified503.retryable, true);

      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';
      const classifiedAbort = classifyAIError(abortError);
      assert.strictEqual(classifiedAbort.kind, AIErrorKind.TRANSIENT_SERVER);
      assert.strictEqual(classifiedAbort.retryable, true);
      assert.ok(classifiedAbort.message.includes('timed out'));

      const connReset = new Error('read ECONNRESET');
      const classifiedConn = classifyAIError(connReset);
      assert.strictEqual(classifiedConn.kind, AIErrorKind.TRANSIENT_SERVER);
      assert.strictEqual(classifiedConn.retryable, true);
    });

    it('Correctly classifies 400 and 401 as fatal non-retryable client errors', () => {
      const err401 = { status: 401, message: 'Invalid API Key' };
      const classified401 = classifyAIError(err401);
      assert.strictEqual(classified401.kind, AIErrorKind.FATAL_CLIENT);
      assert.strictEqual(classified401.retryable, false, '401 must not be retried with the same config');

      const err403 = { status: 403, message: 'Forbidden' };
      const classified403 = classifyAIError(err403);
      assert.strictEqual(classified403.kind, AIErrorKind.FATAL_CLIENT);
      assert.strictEqual(classified403.retryable, false);
    });

    it('Correctly classifies Zod schema validation errors as malformed output', () => {
      const schemaErr = new Error('TypeValidationError: Failed to validate structured output with Zod schema');
      const classified = classifyAIError(schemaErr);
      assert.strictEqual(classified.kind, AIErrorKind.MALFORMED_OUTPUT);
      assert.strictEqual(classified.retryable, true, 'Schema parse failure should allow model fallback');
    });
  });

  describe('2. Bounded Exponential Backoff with Jitter', () => {
    it('Calculates bounded exponential delays', () => {
      const baseMs = 500;
      const maxMs = 5000;

      const delay0 = calculateBackoffDelay(0, AIErrorKind.TRANSIENT_SERVER, baseMs, maxMs);
      assert.ok(delay0 >= 500 && delay0 <= 800, `Delay 0 (${delay0}) should be near base 500 + jitter`);

      const delay1 = calculateBackoffDelay(1, AIErrorKind.TRANSIENT_SERVER, baseMs, maxMs);
      assert.ok(delay1 >= 750 && delay1 <= 1050, `Delay 1 (${delay1}) should be near 750 + jitter`);

      const delayHigh = calculateBackoffDelay(10, AIErrorKind.TRANSIENT_SERVER, baseMs, maxMs);
      assert.ok(delayHigh <= maxMs + 300, `Delay must not exceed maxMs + max jitter (${delayHigh})`);
    });

    it('Rate limits use a steeper backoff multiplier than transient errors', () => {
      const baseMs = 500;
      const maxMs = 10000;

      // At attempt 2: RATE_LIMIT (multiplier 2.0 -> 500 * 4 = 2000), TRANSIENT (multiplier 1.5 -> 500 * 2.25 = 1125)
      const rateLimitDelay = calculateBackoffDelay(2, AIErrorKind.RATE_LIMIT, baseMs, maxMs);
      const transientDelay = calculateBackoffDelay(2, AIErrorKind.TRANSIENT_SERVER, baseMs, maxMs);

      assert.ok(rateLimitDelay > transientDelay, 'Rate limit backoff must be steeper than transient server backoff');
    });
  });

  describe('3. Database Transaction Atomicity & Failure Rollback', () => {
    it('Simulates transaction rollback when an intermediate database operation fails', async () => {
      // Mock transactional database state
      let opportunityStatus = 'PENDING';
      let scoreSaved = false;
      let decisionSaved = false;

      const executeScoringTransaction = async (shouldFailMidway: boolean) => {
        // Snapshot for rollback simulation
        const snapshot = { opportunityStatus, scoreSaved, decisionSaved };

        try {
          // 1. Save score
          scoreSaved = true;

          // 2. Intermediate failure occurs (e.g. decision constraint or connection error)
          if (shouldFailMidway) {
            throw new Error('Database write constraint violation on OpportunityDecision');
          }

          // 3. Save decision
          decisionSaved = true;
          opportunityStatus = 'DECIDED';
        } catch (err) {
          // Transaction rollback restores snapshot and marks opportunity as FAILED
          opportunityStatus = 'FAILED';
          scoreSaved = snapshot.scoreSaved;
          decisionSaved = snapshot.decisionSaved;
          throw err;
        }
      };

      // Execute transaction with simulated failure
      await assert.rejects(
        async () => executeScoringTransaction(true),
        /constraint violation/
      );

      // Verify that partial writes were rolled back and opportunity was marked FAILED
      assert.strictEqual(scoreSaved, false, 'Score write must be rolled back on transaction abort');
      assert.strictEqual(decisionSaved, false, 'Decision must not be saved');
      assert.strictEqual(opportunityStatus, 'FAILED', 'Opportunity must be marked FAILED rather than stuck in PENDING');

      // Now execute successful transaction
      await executeScoringTransaction(false);
      assert.strictEqual(scoreSaved, true);
      assert.strictEqual(decisionSaved, true);
      assert.strictEqual(opportunityStatus, 'DECIDED');
    });
  });

});
