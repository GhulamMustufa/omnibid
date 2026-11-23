'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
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
  const { userId } = await auth();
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
  status: z.string().max(50),
});

export async function updateProposalDraft(jobId: string, content: string, status: string) {
  const { userId } = await auth();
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
  });

  if (!opportunity) {
    throw new Error('Opportunity not found or access denied');
  }

  const normalizedStatus = parsed.data.status.toUpperCase() === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT';

  await prisma.proposal.upsert({
    where: { opportunityId: parsed.data.jobId },
    update: {
      content: parsed.data.content,
      status: normalizedStatus,
    },
    create: {
      opportunityId: parsed.data.jobId,
      content: parsed.data.content,
      status: normalizedStatus,
    },
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/history');
  return { success: true };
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
  const { userId } = await auth();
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
