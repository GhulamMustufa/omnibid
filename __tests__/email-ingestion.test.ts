import { describe, it } from 'node:test';
import assert from 'node:assert';
import { EmailJobParser } from '../src/integrations/email/EmailJobParser';
import { extractUpworkJobId, normalizeJobUrl, generateOpportunityFingerprint } from '../src/lib/fingerprint';
import { isEmailIngestionConfigured, processEmailSource } from '../src/workers/ingestion';
import { Platform } from '../src/domain/models';

describe('Phase 4 Email Ingestion & Multi-Job Digest Processing', () => {

  describe('1. Credentials & Configuration Guard', () => {
    it('Gracefully reports missing Gmail credentials without throwing or terminating process', () => {
      const origUser = process.env.GMAIL_USER;
      const origPass = process.env.GMAIL_PASS;

      try {
        delete process.env.GMAIL_USER;
        delete process.env.GMAIL_PASS;
        assert.strictEqual(isEmailIngestionConfigured(), false);

        process.env.GMAIL_USER = '   ';
        process.env.GMAIL_PASS = '   ';
        assert.strictEqual(isEmailIngestionConfigured(), false);

        process.env.GMAIL_USER = 'test@gmail.com';
        process.env.GMAIL_PASS = 'secretpass123';
        assert.strictEqual(isEmailIngestionConfigured(), true);
      } finally {
        process.env.GMAIL_USER = origUser;
        process.env.GMAIL_PASS = origPass;
      }
    });
  });

  describe('2. Single Job Alert Ingestion', () => {
    it('Correctly extracts a single job opportunity with full metadata', () => {
      const htmlEmail = `
        <html>
          <body>
            <h2>Upwork Job Notification</h2>
            <p>New job matching your saved search:</p>
            <p>
              <a href="https://www.upwork.com/jobs/~01abc123def45678?source=email_alert">
                Senior Full-Stack Next.js & AI Systems Engineer
              </a>
            </p>
            <p>Budget: $4,500 | Posted: Just now</p>
            <p>Skills: Next.js, TypeScript, PostgreSQL, AI Systems, DeepSeek</p>
            <p>We need a senior engineer to architect and build an autonomous agent pipeline with multi-model routing and RAG verification.</p>
            <p>Client in United States | Total Spent: $85k+ | Rating: 4.95</p>
            <a href="https://www.upwork.com/jobs/~01abc123def45678">View job ›</a>
          </body>
        </html>
      `;

      const result = EmailJobParser.parseEmail({
        html: htmlEmail,
        subject: 'New Job: Senior Full-Stack Next.js & AI Systems Engineer',
        from: 'donotreply@upwork.com',
        messageId: 'msg-single-001',
      });

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.totalExtracted, 1);
      const job = result.jobs[0];
      assert.strictEqual(job.title, 'Senior Full-Stack Next.js & AI Systems Engineer');
      assert.strictEqual(job.budget, 4500);
      assert.strictEqual(job.platform, Platform.UPWORK);
      assert.ok(job.platformId && job.platformId.includes('01abc123def45678'));
      assert.strictEqual(job.sourceUrl, 'https://www.upwork.com/jobs/~01abc123def45678');
      assert.ok(job.skills.includes('Next.js'));
      assert.strictEqual(job.client?.location, 'United States');
      assert.strictEqual(job.client?.totalSpend, 85000);
      assert.strictEqual(job.client?.feedbackScore, 4.95);
      assert.strictEqual(job.sourceMetadata.messageId, 'msg-single-001');
      assert.strictEqual(job.sourceMetadata.digestIndex, 1);
      assert.strictEqual(job.sourceMetadata.totalInDigest, 1);
    });
  });

  describe('3. Multi-Job Email Digest Ingestion (5 Jobs in One Digest)', () => {
    it('Extracts all 5 distinct jobs from a single email alert digest without truncation', () => {
      const digestHtml = `
        <html>
          <body>
            <h1>Your Upwork Daily Job Digest</h1>
            <div class="job-card">
              <a href="https://www.upwork.com/jobs/~0111111111111111">Job 1: AI Agent Architecture Lead</a>
              <p>Budget: $6,000</p>
              <p>Skills: Python, TypeScript, LangChain, Multi-Agent</p>
              <p>Need a staff level architect to design multi-agent workflows with state persistence.</p>
              <p>Spent $120k+ | Rating: 4.98 | Location: United States</p>
            </div>
            <div class="job-card">
              <a href="https://www.upwork.com/jobs/~0122222222222222">Job 2: Next.js SaaS Frontend Revamp</a>
              <p>Hourly: $65 - $90/hr</p>
              <p>Skills: Next.js, React, Tailwind CSS, TypeScript</p>
              <p>Looking for a frontend specialist to rebuild our enterprise analytics dashboard using Tailwind and Next.js 15.</p>
              <p>Spent $45k+ | Location: United Kingdom</p>
            </div>
            <div class="job-card">
              <a href="https://www.upwork.com/jobs/~0133333333333333">Job 3: PostgreSQL Database Optimization</a>
              <p>Fixed-price: $2,500</p>
              <p>Skills: PostgreSQL, Prisma, SQL, Performance Tuning</p>
              <p>Our database queries are experiencing high latency during peak traffic. Need index and schema optimization.</p>
              <p>Spent $10k+ | Location: Germany</p>
            </div>
            <div class="job-card">
              <a href="https://www.upwork.com/jobs/~0144444444444444">Job 4: Stripe & Webhook Billing Integration</a>
              <p>Budget: $1,800</p>
              <p>Skills: Stripe, Node.js, Webhooks, TypeScript</p>
              <p>Implement resilient subscription billing with automatic retry handling and invoice generation.</p>
              <p>Spent $30k+ | Rating: 4.85 | Location: Canada</p>
            </div>
            <div class="job-card">
              <a href="https://www.upwork.com/jobs/~0155555555555555">Job 5: RAG Pipeline with DeepSeek & Vector Search</a>
              <p>Hourly: $80 - $110/hr</p>
              <p>Skills: RAG, Vector Search, DeepSeek, Embeddings</p>
              <p>Build an enterprise knowledge retrieval system with semantic search and hallucination mitigation.</p>
              <p>Spent $250k+ | Rating: 5.00 | Location: Australia</p>
            </div>
          </body>
        </html>
      `;

      const result = EmailJobParser.parseEmail({
        html: digestHtml,
        subject: 'Upwork Daily Digest: 5 new jobs for your profile',
        from: 'alerts@upwork.com',
        messageId: 'digest-005',
      });

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.totalExtracted, 5);

      const jobIds = result.jobs.map(j => extractUpworkJobId(j.sourceUrl));
      assert.deepStrictEqual(jobIds, [
        '~0111111111111111',
        '~0122222222222222',
        '~0133333333333333',
        '~0144444444444444',
        '~0155555555555555',
      ]);

      // Verify individual job details
      assert.strictEqual(result.jobs[0].title, 'Job 1: AI Agent Architecture Lead');
      assert.strictEqual(result.jobs[0].budget, 6000);
      assert.strictEqual(result.jobs[0].sourceMetadata.digestIndex, 1);
      assert.strictEqual(result.jobs[0].sourceMetadata.totalInDigest, 5);

      assert.strictEqual(result.jobs[1].title, 'Job 2: Next.js SaaS Frontend Revamp');
      assert.strictEqual(result.jobs[1].hourlyMin, 65);
      assert.strictEqual(result.jobs[1].hourlyMax, 90);
      assert.strictEqual(result.jobs[1].sourceMetadata.digestIndex, 2);

      assert.strictEqual(result.jobs[2].title, 'Job 3: PostgreSQL Database Optimization');
      assert.strictEqual(result.jobs[2].budget, 2500);

      assert.strictEqual(result.jobs[3].title, 'Job 4: Stripe & Webhook Billing Integration');
      assert.strictEqual(result.jobs[3].budget, 1800);

      assert.strictEqual(result.jobs[4].title, 'Job 5: RAG Pipeline with DeepSeek & Vector Search');
      assert.strictEqual(result.jobs[4].hourlyMin, 80);
      assert.strictEqual(result.jobs[4].hourlyMax, 110);
      assert.strictEqual(result.jobs[4].client?.totalSpend, 250000);
    });
  });

  describe('4. Deduplication & Stable Identifiers', () => {
    it('Duplicate emails generate identical stable fingerprints for each extracted job', () => {
      const emailContent = `
        <a href="https://www.upwork.com/jobs/~01abcdef12345678">Senior Next.js Developer</a>
        <p>Budget: $3,000</p>
        <p>Looking for a Next.js engineer to build a high performance marketing site.</p>
      `;

      const result1 = EmailJobParser.parseEmail({ html: emailContent, subject: 'Job Alert' });
      const result2 = EmailJobParser.parseEmail({ html: emailContent, subject: 'Job Alert (Repeat)' });

      assert.strictEqual(result1.jobs[0].platformId, result2.jobs[0].platformId);
    });

    it('Duplicate job URLs with varying query parameters normalize to identical canonical IDs', () => {
      const url1 = 'https://www.upwork.com/jobs/~01abcdef12345678?referrer_url_path=email&utm_source=alert';
      const url2 = 'https://www.upwork.com/jobs/~01abcdef12345678#comments?fbclid=123';
      const url3 = 'https://www.upwork.com/jobs/~01abcdef12345678/';

      assert.strictEqual(normalizeJobUrl(url1), 'https://www.upwork.com/jobs/~01abcdef12345678');
      assert.strictEqual(normalizeJobUrl(url2), 'https://www.upwork.com/jobs/~01abcdef12345678');
      assert.strictEqual(normalizeJobUrl(url3), 'https://www.upwork.com/jobs/~01abcdef12345678');

      const fp1 = generateOpportunityFingerprint({ sourceUrl: url1 });
      const fp2 = generateOpportunityFingerprint({ sourceUrl: url2 });
      const fp3 = generateOpportunityFingerprint({ sourceUrl: url3 });

      assert.strictEqual(fp1.fingerprint, fp2.fingerprint);
      assert.strictEqual(fp2.fingerprint, fp3.fingerprint);
      assert.strictEqual(fp1.source, 'PLATFORM_ID');
    });
  });

  describe('5. Malformed Email Handling & Error Isolation', () => {
    it('Handles completely empty email bodies without crashing the worker', () => {
      const result = EmailJobParser.parseEmail({ text: '', html: '', subject: 'Empty Email' });
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.totalExtracted, 0);
      assert.ok(result.errors.length > 0);
      assert.ok(result.errors[0].includes('Malformed email'));
    });

    it('Filters out jobs with missing or truncated descriptions while retaining valid jobs', () => {
      const mixedHtml = `
        <div class="job">
          <a href="https://www.upwork.com/jobs/~01valid1111111111">Valid Opportunity with Full Details</a>
          <p>Budget: $2,000</p>
          <p>This is a complete job description with plenty of details explaining what needs to be built.</p>
        </div>
        <div class="job">
          <a href="https://www.upwork.com/jobs/~01empty2222222222">Job With No Description</a>
          <!-- Description missing completely -->
        </div>
      `;

      const result = EmailJobParser.parseEmail({ html: mixedHtml });
      assert.strictEqual(result.totalExtracted, 1);
      assert.strictEqual(result.jobs[0].title, 'Valid Opportunity with Full Details');
      assert.ok(result.errors.some(e => e.includes('Description is missing or too short')));
    });

    it('Partial digest failure: one failing job in pipeline does not halt remaining digest jobs', async () => {
      const emailContent = `
        <div class="job">
          <a href="https://www.upwork.com/jobs/~01job11111111111">Job 1: Microservice Developer</a>
          <p>Budget: $1,000</p>
          <p>Build Node.js microservice for payment processing.</p>
        </div>
        <div class="job">
          <a href="https://www.upwork.com/jobs/~01job22222222222">Job 2: Broken Opportunity That Fails</a>
          <p>Budget: $2,000</p>
          <p>This job will trigger an unexpected exception in the pipeline.</p>
        </div>
        <div class="job">
          <a href="https://www.upwork.com/jobs/~01job33333333333">Job 3: Final Clean Opportunity</a>
          <p>Budget: $3,000</p>
          <p>Architect data ingestion pipeline using PostgreSQL.</p>
        </div>
      `;

      // Mock pipeline where job 2 throws an error
      const processedTitles: string[] = [];
      const mockPipeline: any = {
        processJob: async (job: any) => {
          if (job.title.includes('Broken Opportunity')) {
            throw new Error('Simulated database write timeout on job 2');
          }
          processedTitles.push(job.title);
          return { id: 'mock-id' };
        }
      };

      const emailSource = `From: alerts@upwork.com\r\nSubject: Multi-Job Alert\r\nContent-Type: text/html\r\n\r\n${emailContent}`;

      const processResult = await processEmailSource(emailSource, {
        subject: 'Multi-Job Alert',
        from: 'alerts@upwork.com'
      }, mockPipeline);

      assert.strictEqual(processResult.processed, 2);
      assert.strictEqual(processResult.failed, 1);
      assert.strictEqual(processResult.jobs.length, 3);
      assert.strictEqual(processedTitles.length, 2);
      assert.ok(processedTitles.includes('Job 1: Microservice Developer'));
      assert.ok(processedTitles.includes('Job 3: Final Clean Opportunity'));
      assert.ok(processResult.errors.some(e => e.includes('Simulated database write timeout on job 2')));
    });
  });

});
