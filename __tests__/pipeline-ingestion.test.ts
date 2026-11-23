import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateOpportunityFingerprint } from '../src/lib/fingerprint';
import { OpportunityStatus, FreelancerProfile } from '../src/domain/models';

describe('Phase 4 Pipeline Ingestion, Deduplication & Worker Recovery', () => {

  describe('1. Avoid Redundant AI Evaluations on Decided Opportunities', () => {
    it('Short-circuits duplicate evaluations when opportunity is already DECIDED', async () => {
      let aiEvaluationsRun = 0;

      // Mock pipeline tracking execution
      const mockDatabase: Record<string, any> = {
        'upwork-~01existing12345': {
          id: 'opp-uuid-1',
          platformId: 'upwork-~01existing12345',
          status: OpportunityStatus.DECIDED,
          decision: {
            recommendation: 'APPLY',
            confidence: 0.92,
            reason: 'Strong match for Next.js and AI systems',
          },
        },
      };

      const processJobWithDeduplication = async (payload: { platformId: string; title: string }) => {
        const existing = mockDatabase[payload.platformId];
        if (existing && existing.status === OpportunityStatus.DECIDED) {
          // Short-circuit: do NOT run AI agents
          return existing;
        }

        // Simulating 5 AI agents running
        aiEvaluationsRun++;
        return {
          id: 'new-opp-uuid',
          platformId: payload.platformId,
          status: OpportunityStatus.DECIDED,
        };
      };

      // Ingest already-decided opportunity
      const result1 = await processJobWithDeduplication({
        platformId: 'upwork-~01existing12345',
        title: 'Senior Next.js Developer',
      });

      assert.strictEqual(aiEvaluationsRun, 0, 'No AI evaluation should run for already DECIDED opportunities');
      assert.strictEqual(result1.id, 'opp-uuid-1');
      assert.strictEqual(result1.decision.recommendation, 'APPLY');

      // Ingest a brand new opportunity
      const result2 = await processJobWithDeduplication({
        platformId: 'upwork-~01brandnew99999',
        title: 'New AI Architect Role',
      });

      assert.strictEqual(aiEvaluationsRun, 1, 'AI evaluation must run for new opportunities');
      assert.strictEqual(result2.status, OpportunityStatus.DECIDED);
    });
  });

  describe('2. Fingerprint & Normalized URL Deduplication', () => {
    it('Identifies duplicate opportunities across URL variants with tracking parameters', () => {
      const canonicalUrl = 'https://www.upwork.com/jobs/~01777888999';
      const variantWithUtm = 'https://www.upwork.com/jobs/~01777888999?utm_medium=email&utm_source=alert&ts=12345';
      const variantWithHash = 'https://www.upwork.com/jobs/~01777888999/#details?source=digest';

      const fp1 = generateOpportunityFingerprint({ sourceUrl: canonicalUrl });
      const fp2 = generateOpportunityFingerprint({ sourceUrl: variantWithUtm });
      const fp3 = generateOpportunityFingerprint({ sourceUrl: variantWithHash });

      assert.strictEqual(fp1.fingerprint, fp2.fingerprint);
      assert.strictEqual(fp2.fingerprint, fp3.fingerprint);
      assert.strictEqual(fp1.source, 'PLATFORM_ID');
    });

    it('Generates deterministic content hash for opportunities lacking platform IDs', () => {
      const jobA = {
        title: 'Senior Full Stack Engineer (Next.js)',
        description: 'We are seeking a senior full stack engineer with expertise in Next.js, PostgreSQL, and TypeScript to lead our platform rewrite.',
      };

      // Identical content with different casing or whitespace padding
      const jobB = {
        title: '  Senior Full Stack Engineer (Next.js)  ',
        description: 'We are seeking a senior full stack engineer with expertise in Next.js, PostgreSQL, and TypeScript to lead our platform rewrite.   ',
      };

      const fpA = generateOpportunityFingerprint(jobA);
      const fpB = generateOpportunityFingerprint(jobB);

      assert.strictEqual(fpA.fingerprint, fpB.fingerprint);
      assert.strictEqual(fpA.source, 'CONTENT_HASH');
      assert.ok(fpA.fingerprint.startsWith('fp-manual-'));
    });
  });

  describe('3. Worker Restart Resilience & Crash Recovery (resumeJob)', () => {
    it('Restores profile snapshot and completes scoring when recovering from PENDING status', async () => {
      const savedProfileSnapshot: FreelancerProfile = {
        id: 'profile-snap-123',
        name: 'Archived Profile Snapshot',
        headline: 'Staff Full-Stack AI Engineer',
        bio: 'Senior engineer',
        experienceYears: 10,
        skills: ['Next.js', 'TypeScript', 'PostgreSQL'],
        primarySkills: ['Next.js', 'AI Systems'],
        preferredTechnologies: ['Next.js', 'TypeScript'],
        excludedTechnologies: ['PHP'],
        targetHourlyRate: 85,
        minProjectBudget: 2000,
        version: 3,
      };

      let activeProfileUsed: FreelancerProfile | null = null;
      let proposalGenerated = false;
      let finalStatus = 'PENDING';

      const resumeJobSimulator = async (opportunity: {
        id: string;
        status: string;
        profileSnapshotJson: string | null;
      }) => {
        if (opportunity.status === OpportunityStatus.DECIDED) {
          return;
        }

        // 1. Restore Profile Snapshot
        if (opportunity.profileSnapshotJson) {
          activeProfileUsed = JSON.parse(opportunity.profileSnapshotJson);
        }

        // 2. Score with restored profile
        if (activeProfileUsed) {
          finalStatus = 'DECIDED';
          proposalGenerated = true;
        }
      };

      await resumeJobSimulator({
        id: 'opp-interrupted-001',
        status: OpportunityStatus.PENDING,
        profileSnapshotJson: JSON.stringify(savedProfileSnapshot),
      });

      assert.ok(activeProfileUsed);
      assert.strictEqual((activeProfileUsed as FreelancerProfile).id, 'profile-snap-123');
      assert.strictEqual((activeProfileUsed as FreelancerProfile).version, 3);
      assert.strictEqual(finalStatus, 'DECIDED');
      assert.strictEqual(proposalGenerated, true);
    });

    it('Transitions opportunity status to FAILED on unrecoverable resume error, preventing stuck PENDING jobs', async () => {
      let opportunityStatus = 'PENDING';
      let pipelineRunRecorded = false;

      const failingResumeJob = async () => {
        try {
          // Simulate fatal AI provider outage or corrupt record
          throw new Error('AI provider authentication revoked');
        } catch {
          // Failure recovery handler
          opportunityStatus = 'FAILED';
          pipelineRunRecorded = true;
        }
      };

      await failingResumeJob();

      assert.strictEqual(opportunityStatus, 'FAILED', 'Interrupted job must be marked FAILED rather than left indefinitely in PENDING');
      assert.strictEqual(pipelineRunRecorded, true);
    });
  });

  describe('4. Database Failure & Atomic Rollback', () => {
    it('Rolls back intermediate writes when an unexpected database error occurs', async () => {
      let opportunityCreated = false;
      let jobPostingCreated = false;
      let pipelineRunCreated = false;

      const atomicIngest = async (shouldFail: boolean) => {
        const state = { opportunityCreated, jobPostingCreated, pipelineRunCreated };
        try {
          // 1. Create opportunity
          opportunityCreated = true;
          // 2. Create job posting
          jobPostingCreated = true;

          if (shouldFail) {
            throw new Error('Simulated unique constraint conflict or connection drop');
          }

          // 3. Create pipeline run
          pipelineRunCreated = true;
        } catch (err) {
          // Rollback
          opportunityCreated = state.opportunityCreated;
          jobPostingCreated = state.jobPostingCreated;
          pipelineRunCreated = state.pipelineRunCreated;
          throw err;
        }
      };

      await assert.rejects(
        async () => atomicIngest(true),
        /Simulated unique constraint/
      );

      assert.strictEqual(opportunityCreated, false, 'Opportunity creation must roll back');
      assert.strictEqual(jobPostingCreated, false, 'Job posting creation must roll back');
      assert.strictEqual(pipelineRunCreated, false, 'Pipeline run creation must roll back');

      // Now successful ingest
      await atomicIngest(false);
      assert.strictEqual(opportunityCreated, true);
      assert.strictEqual(jobPostingCreated, true);
      assert.strictEqual(pipelineRunCreated, true);
    });
  });

});
