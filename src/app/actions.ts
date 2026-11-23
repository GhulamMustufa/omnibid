'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getAuthUser } from '@/lib/auth';
import { z } from 'zod';
import { OpportunityPipeline } from '@/application/pipeline/OpportunityPipeline';
import { FeedbackManager, OutcomeUpdate, FeedbackUpdate } from '@/application/analytics/FeedbackManager';

const feedbackManager = new FeedbackManager();

const clientStatusSchema = z.object({
  clientId: z.string().min(1, 'Client ID is required'),
  status: z.enum(['NEUTRAL', 'FAVORITE', 'BLACKLISTED']),
  notes: z.string().max(2000, 'Notes cannot exceed 2000 characters').default(''),
});

export async function updateClientStatus(
  clientId: string,
  status: 'NEUTRAL' | 'FAVORITE' | 'BLACKLISTED',
  notes: string = ''
) {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const parsed = clientStatusSchema.safeParse({ clientId, status, notes });
  if (!parsed.success) {
    throw new Error(`Validation failed: ${parsed.error.issues.map(i => i.message).join(', ')}`);
  }

  // Tenant isolation check: client must either belong to this user directly or via an owned opportunity
  const client = await prisma.client.findFirst({
    where: {
      id: parsed.data.clientId,
      OR: [
        { userId },
        { opportunities: { some: { userId } } },
      ],
    },
  });

  if (!client) {
    throw new Error('Client not found or access denied');
  }

  await prisma.client.update({
    where: { id: parsed.data.clientId },
    data: {
      status: parsed.data.status,
      notes: parsed.data.notes,
      userId: client.userId || userId,
    },
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  return { success: true };
}

const proposalDraftSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  content: z.string().max(50000, 'Proposal content cannot exceed 50,000 characters'),
  status: z.string().max(50).default('DRAFT'),
});

const regenerateProposalSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  userGuidance: z.string().max(2000, 'Instructions cannot exceed 2000 characters').optional(),
});

const restoreRevisionSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  version: z.number().int().min(1, 'Version must be at least 1'),
});

export async function updateProposalDraft(jobId: string, content: string, status: string = 'DRAFT') {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const parsed = proposalDraftSchema.safeParse({ jobId, content, status });
  if (!parsed.success) {
    throw new Error(`Validation failed: ${parsed.error.issues.map(i => i.message).join(', ')}`);
  }

  // Tenant isolation check: opportunity must be owned by the authenticated user
  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id: parsed.data.jobId,
      userId,
      archived: false,
    },
    include: { proposal: true },
  });

  if (!opportunity) {
    throw new Error('Opportunity not found or access denied');
  }

  const rawStatus = parsed.data.status.toUpperCase();
  const normalizedStatus = rawStatus === 'SUBMITTED' ? 'SUBMITTED' : rawStatus === 'APPROVED' ? 'APPROVED' : 'DRAFT';

  const result = await prisma.$transaction(async (tx) => {
    const existingProposal = await tx.proposal.findUnique({
      where: { opportunityId: parsed.data.jobId },
    });

    const nextVersion = (existingProposal?.activeVersion || 0) + 1;

    const proposal = await tx.proposal.upsert({
      where: { opportunityId: parsed.data.jobId },
      update: {
        content: parsed.data.content,
        status: normalizedStatus,
        activeVersion: nextVersion,
      },
      create: {
        opportunityId: parsed.data.jobId,
        content: parsed.data.content,
        status: normalizedStatus,
        activeVersion: 1,
      },
    });

    await tx.proposalRevision.create({
      data: {
        proposalId: proposal.id,
        version: nextVersion,
        content: parsed.data.content,
        source: 'USER_EDITED',
        evidenceUsed: existingProposal?.evidenceUsed || null,
        claimWarnings: existingProposal?.claimWarnings || null,
        qualityScore: existingProposal?.qualityScore || null,
      },
    });

    return { proposal, nextVersion };
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  revalidatePath(`/traces/${parsed.data.jobId}`);
  return { success: true, version: result.nextVersion, status: normalizedStatus };
}

export async function regenerateProposalAction(jobId: string, userGuidance?: string) {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const parsed = regenerateProposalSchema.safeParse({ jobId, userGuidance });
  if (!parsed.success) {
    throw new Error(`Validation failed: ${parsed.error.issues.map(i => i.message).join(', ')}`);
  }

  // Tenant isolation check
  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id: parsed.data.jobId,
      userId,
      archived: false,
    },
  });

  if (!opportunity) {
    throw new Error('Opportunity not found or access denied');
  }

  const pipeline = new OpportunityPipeline();
  const regenerated = await pipeline.generateProposalForOpportunity(parsed.data.jobId, {
    userGuidance: parsed.data.userGuidance,
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  revalidatePath(`/traces/${parsed.data.jobId}`);

  return { success: true, proposal: regenerated };
}

export async function restoreProposalRevision(jobId: string, version: number) {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const parsed = restoreRevisionSchema.safeParse({ jobId, version });
  if (!parsed.success) {
    throw new Error(`Validation failed: ${parsed.error.issues.map(i => i.message).join(', ')}`);
  }

  // Tenant isolation check
  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id: parsed.data.jobId,
      userId,
      archived: false,
    },
    include: { proposal: true },
  });

  if (!opportunity || !opportunity.proposal) {
    throw new Error('Opportunity or proposal not found or access denied');
  }

  const targetRevision = await prisma.proposalRevision.findFirst({
    where: {
      proposalId: opportunity.proposal.id,
      version: parsed.data.version,
    },
  });

  if (!targetRevision) {
    throw new Error(`Revision v${parsed.data.version} not found`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.proposal.update({
      where: { id: opportunity.proposal!.id },
      data: {
        content: targetRevision.content,
        evidenceUsed: targetRevision.evidenceUsed,
        claimWarnings: targetRevision.claimWarnings,
        qualityScore: targetRevision.qualityScore,
        activeVersion: targetRevision.version,
      },
    });
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  revalidatePath(`/traces/${parsed.data.jobId}`);

  return { success: true, activeVersion: targetRevision.version, content: targetRevision.content };
}

export async function getProposalWithRevisions(jobId: string) {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id: jobId,
      userId,
      archived: false,
    },
    include: {
      jobPosting: true,
      proposal: {
        include: {
          revisions: {
            orderBy: { version: 'desc' },
          },
        },
      },
    },
  });

  if (!opportunity) {
    throw new Error('Opportunity not found or access denied');
  }

  return {
    jobPosting: opportunity.jobPosting,
    proposal: opportunity.proposal,
  };
}

const outcomeSchema = z.object({
  applied: z.boolean().optional(),
  proposalEdited: z.boolean().optional(),
  clientViewed: z.boolean().optional(),
  responseReceived: z.boolean().optional(),
  interview: z.boolean().optional(),
  contractWon: z.boolean().optional(),
  rejected: z.boolean().optional(),
  reasonLost: z.string().max(1000).optional(),
});

const feedbackSchema = z.object({
  decisionCorrect: z.boolean(),
  proposalQuality: z.number().int().min(1).max(5).optional(),
  opportunityValuable: z.boolean(),
  notes: z.string().max(2000).optional(),
});

export async function logOpportunityFeedback(
  opportunityId: string,
  outcome: OutcomeUpdate,
  feedback: FeedbackUpdate
) {
  const { userId } = await getAuthUser();
  if (!userId) {
    throw new Error('Unauthorized: Authentication required');
  }

  const parsedOutcome = outcomeSchema.safeParse(outcome);
  const parsedFeedback = feedbackSchema.safeParse(feedback);

  if (!parsedOutcome.success || !parsedFeedback.success) {
    throw new Error('Validation failed for feedback or outcome update');
  }

  // Tenant isolation check: opportunity must be owned by the authenticated user
  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id: opportunityId,
      userId,
      archived: false,
    },
  });

  if (!opportunity) {
    throw new Error('Opportunity not found or access denied');
  }

  await feedbackManager.logOutcome(opportunityId, parsedOutcome.data);
  await feedbackManager.logFeedback(opportunityId, parsedFeedback.data);

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  return { success: true };
}
