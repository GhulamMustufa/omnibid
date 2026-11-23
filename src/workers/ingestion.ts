import { ImapFlow } from 'imapflow';
import { simpleParser, ParsedMail } from 'mailparser';
import * as dotenv from 'dotenv';
import path from 'path';
import { OpportunityPipeline } from '../application/pipeline/OpportunityPipeline';
import { EmailJobParser, ExtractedEmailJob } from '../integrations/email/EmailJobParser';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const pipeline = new OpportunityPipeline();

/**
 * Checks whether required Gmail IMAP credentials are configured.
 */
export function isEmailIngestionConfigured(): boolean {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_PASS;
  return Boolean(user && user.trim() && pass && pass.trim());
}

export interface ProcessEmailResult {
  processed: number;
  failed: number;
  jobs: ExtractedEmailJob[];
  errors: string[];
}

/**
 * Parses raw email source and processes all extracted opportunities through the pipeline.
 * Isolated per-job processing ensures one failed or malformed job cannot stop an entire digest.
 */
export async function processEmailSource(
  source: Buffer | string,
  envelopeMeta?: { subject?: string; from?: string; date?: Date; messageId?: string },
  pipelineInstance: OpportunityPipeline = pipeline
): Promise<ProcessEmailResult> {
  const errors: string[] = [];
  let parsed: ParsedMail;

  try {
    parsed = await simpleParser(source);
  } catch (err: any) {
    const msg = `Malformed email: SimpleParser failed to decode message - ${err.message}`;
    console.error(`[Email Ingestion] ${msg}`);
    return { processed: 0, failed: 1, jobs: [], errors: [msg] };
  }

  const parseResult = EmailJobParser.parseEmail({
    text: parsed.text,
    html: typeof parsed.html === 'string' ? parsed.html : undefined,
    subject: envelopeMeta?.subject || parsed.subject,
    from: envelopeMeta?.from || (parsed.from?.value?.[0]?.address || ''),
    date: envelopeMeta?.date || parsed.date,
    messageId: envelopeMeta?.messageId || parsed.messageId,
  });

  if (!parseResult.success || parseResult.jobs.length === 0) {
    console.log(`[Email Ingestion] No valid jobs extracted from email: "${parseResult.subject || 'Unknown'}"`);
    return { processed: 0, failed: 0, jobs: [], errors: parseResult.errors };
  }

  console.log(`[Email Ingestion] Extracted ${parseResult.jobs.length} jobs from email ("${parseResult.subject || 'Digest'}"). Processing...`);

  let processed = 0;
  let failed = 0;

  for (let i = 0; i < parseResult.jobs.length; i++) {
    const job = parseResult.jobs[i];
    try {
      console.log(`[Email Ingestion] Processing job ${i + 1}/${parseResult.jobs.length}: "${job.title}" (${job.platformId})`);
      await pipelineInstance.processJob(job);
      processed++;
    } catch (err: any) {
      failed++;
      const errMsg = `Job #${i + 1} ("${job.title}") failed in pipeline: ${err.message}`;
      console.error(`[Email Ingestion] ${errMsg}`);
      errors.push(errMsg);
      // NOTE: Continues processing remaining jobs in digest.
    }
  }

  return {
    processed,
    failed,
    jobs: parseResult.jobs,
    errors,
  };
}

/**
 * Graceful idle standby loop when credentials are not configured.
 * Keeps worker alive without crashing or calling process.exit(1).
 */
async function runIdleStandby(checkIntervalMs: number = 30000): Promise<void> {
  console.warn("⚠️ [Email Ingestion] GMAIL_USER or GMAIL_PASS not configured in environment.");
  console.log("ℹ️ [Email Ingestion] Worker running in idle standby mode. Set credentials in .env to activate IMAP listener.");

  while (!isEmailIngestionConfigured()) {
    await new Promise(resolve => setTimeout(resolve, checkIntervalMs));
  }

  console.log("🔑 [Email Ingestion] Gmail credentials detected! Activating IMAP listener...");
}

export async function startListener(): Promise<void> {
  if (!isEmailIngestionConfigured()) {
    await runIdleStandby();
  }

  const client = new ImapFlow({
    host: process.env.GMAIL_IMAP_HOST || 'imap.gmail.com',
    port: parseInt(process.env.GMAIL_IMAP_PORT || '993', 10),
    secure: true,
    auth: {
      user: process.env.GMAIL_USER!,
      pass: process.env.GMAIL_PASS!,
    },
    logger: false,
  });

  console.log('🔄 Connecting to Gmail IMAP (Ingestion Worker)...');
  await client.connect();
  console.log('✅ Connected. Waiting for Job Alerts...');

  const lock = await client.getMailboxLock('INBOX');

  try {
    const processMessage = async (msg: any) => {
      const fromAddress = msg.envelope?.from?.[0]?.address || '';
      const subject = msg.envelope?.subject || 'Unknown Subject';

      // Accept alerts from freelance platforms or containing job alert keywords
      const isJobEmail = 
        fromAddress.toLowerCase().includes('upwork.com') ||
        fromAddress.toLowerCase().includes('freelancer.com') ||
        subject.toLowerCase().includes('job alert') ||
        subject.toLowerCase().includes('new job') ||
        subject.toLowerCase().includes('upwork');

      if (isJobEmail) {
        console.log(`🚀 Processing Opportunity Email: "${subject}" from ${fromAddress}`);
        if (!msg.source) return;

        await processEmailSource(msg.source, {
          subject,
          from: fromAddress,
          date: msg.envelope?.date,
          messageId: msg.envelope?.messageId,
        });
      }
    };

    // 1. Fetch unread job emails
    try {
      const searchRes = await client.search({ seen: false });
      if (searchRes && searchRes.length > 0) {
        console.log(`📬 Found ${searchRes.length} unread email(s). Inspecting for job alerts...`);
        for await (const msg of client.fetch(searchRes, { source: true, envelope: true })) {
          await processMessage(msg);
          await client.messageFlagsAdd({ seq: msg.seq }, ['\\Seen']).catch(() => {});
        }
      }
    } catch (err: any) {
      console.warn('⚠️ Error searching for missed emails:', err.message);
    }

    // 2. Listen for new incoming emails in real-time
    client.on('exists', async (data) => {
      try {
        for await (const msg of client.fetch(data.count.toString(), { source: true, envelope: true })) {
          await processMessage(msg);
        }
      } catch (err: any) {
        console.error('Error fetching new message:', err.message);
      }
    });

    console.log('📡 IDLE mode active. Worker listening for new job emails...');
    const keepAlive = setInterval(() => {}, 60000);

    await new Promise((_, reject) => {
      client.on('error', (err) => { clearInterval(keepAlive); reject(err); });
      client.on('close', () => { clearInterval(keepAlive); reject(new Error('Connection closed by remote server')); });
    });

  } finally {
    lock.release();
  }
}

export async function main(): Promise<void> {
  let reconnectAttempts = 0;

  while (true) {
    if (!isEmailIngestionConfigured()) {
      await runIdleStandby();
    }

    try {
      reconnectAttempts = 0;
      await startListener();
    } catch (err: any) {
      reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, Math.min(reconnectAttempts, 5)), 60000);
      console.error(`❌ [Email Ingestion] IMAP error (${err.message}). Reconnecting in ${delay / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error("Fatal error in Email Ingestion Worker:", err);
  });
}
