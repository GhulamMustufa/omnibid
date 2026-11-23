import { z } from 'zod';
import { spawn } from 'child_process';

/**
 * Validated schema for client metrics returned by MCP or external integrations.
 */
export const mcpClientMetricsSchema = z.object({
  totalSpend: z.number().min(0).max(100000000).optional(),
  avgHourlyRate: z.number().min(0).max(10000).optional(),
  feedbackScore: z.number().min(0).max(5).optional(),
  hires: z.number().min(0).max(100000).optional(),
  location: z.string().max(200).optional(),
  name: z.string().max(200).optional(),
  paymentVerified: z.boolean().optional(),
});

export type MCPClientMetrics = z.infer<typeof mcpClientMetricsSchema>;

export interface UpworkMCPClientOptions {
  timeoutMs?: number;
  maxRetries?: number;
  command?: string;
  args?: string[];
  customExecutor?: (jobId: string) => Promise<string>;
}

/**
 * Robust Upwork MCP client executing in an isolated child process.
 * Guarantees that child process termination, timeouts, or unexpected process.exit()
 * within MCP SDKs cannot crash or corrupt the parent application or worker.
 */
export class UpworkMCPClient {
  private timeoutMs: number;
  private maxRetries: number;
  private command?: string;
  private args?: string[];
  private customExecutor?: (jobId: string) => Promise<string>;

  constructor(options: UpworkMCPClientOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? parseInt(process.env.MCP_TIMEOUT_MS || '5000', 10);
    this.maxRetries = options.maxRetries ?? 2;
    this.command = options.command;
    this.args = options.args;
    this.customExecutor = options.customExecutor;
  }

  /**
   * Retrieves enriched client metrics for a given job.
   * Catches all timeouts, crashes, and malformed responses, returning null safely.
   */
  async getClientMetrics(jobId: string): Promise<MCPClientMetrics | null> {
    // If neither customExecutor nor command is set and no env command configured,
    // gracefully return null without unauthorized scraping or bypassing platform controls.
    if (!this.customExecutor && !this.command && !process.env.UPWORK_MCP_SERVER_COMMAND) {
      return null;
    }

    let attempt = 0;
    while (attempt <= this.maxRetries) {
      attempt++;
      try {
        const rawOutput = await this.executeSubprocess(jobId);
        
        // Attempt parsing JSON
        let parsedJson: any;
        try {
          parsedJson = JSON.parse(rawOutput);
        } catch (jsonErr: any) {
          throw new Error(`Malformed JSON response from MCP: ${jsonErr.message}`);
        }

        // Schema validation
        const validation = mcpClientMetricsSchema.safeParse(parsedJson);
        if (!validation.success) {
          console.warn(`[UpworkMCP] Schema validation rejected data for ${jobId}:`, validation.error.issues);
          return null;
        }

        return validation.data;
      } catch (err: any) {
        const isLastAttempt = attempt > this.maxRetries;
        console.warn(`[UpworkMCP] Attempt ${attempt}/${this.maxRetries + 1} failed for ${jobId}: ${err.message}`);

        if (isLastAttempt) {
          console.error(`[UpworkMCP] All attempts exhausted for ${jobId}. Falling back safely.`);
          return null;
        }

        // Bounded exponential backoff with jitter
        const jitter = Math.floor(Math.random() * 200);
        const backoff = Math.min(400 * Math.pow(2, attempt - 1) + jitter, 3000);
        await new Promise(r => setTimeout(r, backoff));
      }
    }

    return null;
  }

  /**
   * Executes the subprocess with a strict wall-clock timeout and process signal management.
   */
  private executeSubprocess(jobId: string): Promise<string> {
    if (this.customExecutor) {
      return this.customExecutor(jobId);
    }

    const cmd = this.command || process.env.UPWORK_MCP_SERVER_COMMAND || 'npx';
    const args = this.args || ['@modelcontextprotocol/server-upwork', 'get_job_details', '--jobId', jobId];

    return new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      let isSettled = false;

      const child = spawn(/*turbopackIgnore: true*/ cmd, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, UPWORK_JOB_ID: jobId },
      });

      const timer = setTimeout(() => {
        if (!isSettled) {
          isSettled = true;
          console.warn(`[UpworkMCP] Subprocess timed out after ${this.timeoutMs}ms. Sending SIGTERM...`);
          child.kill('SIGTERM');

          setTimeout(() => {
            try {
              child.kill('SIGKILL');
            } catch {}
          }, 500);

          reject(new Error(`MCP subprocess timed out after ${this.timeoutMs}ms`));
        }
      }, this.timeoutMs);

      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString();
      });

      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });

      child.on('error', (err) => {
        if (!isSettled) {
          isSettled = true;
          clearTimeout(timer);
          reject(new Error(`MCP child process error: ${err.message}`));
        }
      });

      child.on('close', (code, signal) => {
        if (!isSettled) {
          isSettled = true;
          clearTimeout(timer);

          if (code !== 0) {
            reject(new Error(`MCP process exited with code ${code} (signal: ${signal}). Stderr: ${stderr.trim()}`));
          } else {
            resolve(stdout.trim());
          }
        }
      });
    });
  }
}
