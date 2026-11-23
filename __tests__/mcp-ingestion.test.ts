import { describe, it } from 'node:test';
import assert from 'node:assert';
import { UpworkMCPClient, mcpClientMetricsSchema } from '../src/integrations/upwork/mcpClient';

describe('Phase 4 MCP Ingestion & Subprocess Resilience', () => {

  describe('1. Unconfigured & Platform Boundary Guard', () => {
    it('Safely returns null fallback when MCP server is not configured without scraping or bypassing platform rules', async () => {
      const origCmd = process.env.UPWORK_MCP_SERVER_COMMAND;
      try {
        delete process.env.UPWORK_MCP_SERVER_COMMAND;
        const client = new UpworkMCPClient();
        const metrics = await client.getClientMetrics('~011234567890abcdef');
        assert.strictEqual(metrics, null);
      } finally {
        process.env.UPWORK_MCP_SERVER_COMMAND = origCmd;
      }
    });
  });

  describe('2. MCP Subprocess Timeout & Signal Termination', () => {
    it('Terminates timed-out subprocesses with SIGTERM/SIGKILL and returns null fallback without crashing parent', async () => {
      // Execute a real child process using node that hangs indefinitely
      const client = new UpworkMCPClient({
        command: 'node',
        args: ['-e', 'setInterval(() => {}, 10000);'], // Never exits on its own
        timeoutMs: 150, // Strict 150ms timeout
        maxRetries: 0,
      });

      const startTime = Date.now();
      const metrics = await client.getClientMetrics('~01timeout_test');
      const duration = Date.now() - startTime;

      assert.strictEqual(metrics, null);
      assert.ok(duration >= 140 && duration < 2500, `Duration ${duration}ms should be around timeout window`);
    });
  });

  describe('3. MCP Child-Process Abnormal Termination & Exit Codes', () => {
    it('Safely handles child process non-zero exit codes without throwing or crashing parent', async () => {
      // Execute a child process that exits with code 1
      const client = new UpworkMCPClient({
        command: 'node',
        args: ['-e', 'console.error("Fatal MCP connection failure"); process.exit(1);'],
        timeoutMs: 1000,
        maxRetries: 1,
      });

      const metrics = await client.getClientMetrics('~01crash_test');
      assert.strictEqual(metrics, null);
    });
  });

  describe('4. Malformed JSON Response Handling', () => {
    it('Handles unparseable or corrupted JSON output safely with error logging and null fallback', async () => {
      const client = new UpworkMCPClient({
        command: 'node',
        args: ['-e', 'console.log("<html>502 Bad Gateway</html>");'],
        timeoutMs: 1000,
        maxRetries: 0,
      });

      const metrics = await client.getClientMetrics('~01malformed_test');
      assert.strictEqual(metrics, null);
    });
  });

  describe('5. Schema Validation & Bounds Enforcement', () => {
    it('Rejects invalid or out-of-bounds metrics using Zod schema validation', async () => {
      // Feedback score > 5.0 and negative spend violate domain invariants
      const client = new UpworkMCPClient({
        command: 'node',
        args: ['-e', 'console.log(JSON.stringify({ totalSpend: -5000, feedbackScore: 9.8 }));'],
        timeoutMs: 1000,
        maxRetries: 0,
      });

      const metrics = await client.getClientMetrics('~01invalid_bounds');
      assert.strictEqual(metrics, null);
    });

    it('Directly validates mcpClientMetricsSchema enforcement', () => {
      const valid = mcpClientMetricsSchema.safeParse({
        totalSpend: 50000,
        avgHourlyRate: 75.5,
        feedbackScore: 4.95,
        hires: 12,
        location: 'United States',
      });
      assert.strictEqual(valid.success, true);

      const invalidRating = mcpClientMetricsSchema.safeParse({
        feedbackScore: 5.5, // Exceeds max 5
      });
      assert.strictEqual(invalidRating.success, false);

      const negativeSpend = mcpClientMetricsSchema.safeParse({
        totalSpend: -100,
      });
      assert.strictEqual(negativeSpend.success, false);
    });
  });

  describe('6. Successful MCP Execution & Metrics Extraction', () => {
    it('Parses and returns validated client metrics from valid subprocess execution', async () => {
      const expectedData = {
        totalSpend: 150000,
        avgHourlyRate: 85,
        feedbackScore: 4.98,
        hires: 42,
        location: 'Canada',
        paymentVerified: true,
      };

      const client = new UpworkMCPClient({
        command: 'node',
        args: ['-e', `console.log(JSON.stringify(${JSON.stringify(expectedData)}));`],
        timeoutMs: 1000,
        maxRetries: 0,
      });

      const metrics = await client.getClientMetrics('~01valid_test');
      assert.notStrictEqual(metrics, null);
      assert.strictEqual(metrics?.totalSpend, 150000);
      assert.strictEqual(metrics?.avgHourlyRate, 85);
      assert.strictEqual(metrics?.feedbackScore, 4.98);
      assert.strictEqual(metrics?.hires, 42);
      assert.strictEqual(metrics?.location, 'Canada');
      assert.strictEqual(metrics?.paymentVerified, true);
    });
  });

});
