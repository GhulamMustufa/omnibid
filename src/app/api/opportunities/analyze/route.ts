import { NextRequest, NextResponse, after } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { OpportunityPipeline } from '@/application/pipeline/OpportunityPipeline';
import { Platform, NormalizedOpportunity, FreelancerProfile } from '@/domain/models';
import { checkRateLimit } from '@/lib/rateLimit';
import { resolveSkills } from '@/lib/profile';
import { parseJobBudget } from '@/lib/jobBudget';
import { parseClientSignals, mergeClientSignals } from '@/lib/clientSignals';
import { prisma } from '@/lib/prisma';
import { getUserLimitInfo } from '@/lib/appSettings';
import { BLOCKED_MESSAGE } from '@/lib/admin';
import {
  startOfLocalDay,
  validateTimeZone,
  freeChecksState,
  freeChecksLabel,
  limitReachedMessage,
  tryStartCheck,
  finishCheck,
  WAITLIST_HREF,
} from '@/lib/freeLimit';

/** Finished checks today (UTC). Failed checks never count. */
async function usedFreeChecksToday(userId: string, timeZone: string): Promise<number> {
  return prisma.opportunity.count({
    where: { userId, status: 'DECIDED', createdAt: { gte: startOfLocalDay(new Date(), timeZone) } },
  });
}
function requestTimeZone(req: NextRequest): string {
  return validateTimeZone(req.headers.get('x-omnibid-timezone'));
}

/** How many free checks are left today — for the counter in the UI. */
export async function GET(req: NextRequest) {
  const timeZone = requestTimeZone(req);
  const { userId } = await getAuthUser();
  if (!userId) {
    return NextResponse.json({ success: false, error: 'Sign in for a real check.' }, { status: 401 });
  }
  const { limit } = await getUserLimitInfo(userId, timeZone);
  const freeChecks = freeChecksState(await usedFreeChecksToday(userId, timeZone), new Date(), limit, timeZone);
  return NextResponse.json({
    success: true,
    freeChecks,
    freeChecksLabel: freeChecksLabel(freeChecks.remaining),
  });
}

const requestSchema = z.object({
  title: z.string().max(300, 'Title cannot exceed 300 characters').optional(),
  description: z.string().min(10, 'Job description must be at least 10 characters').max(50000, 'Job description cannot exceed 50,000 characters'),
  platform: z.enum(['UPWORK', 'LINKEDIN', 'MANUAL']).default('MANUAL'),
  skills: z.union([
    z.string().max(2000, 'Skills string cannot exceed 2000 characters'),
    z.array(z.string().max(100, 'Skill name cannot exceed 100 characters')).max(50, 'Cannot exceed 50 skills')
  ]).optional(),
  budget: z.number().min(0, 'Budget cannot be negative').max(10000000, 'Budget exceeds allowed limit').nullable().optional(),
  hourlyMin: z.number().min(0, 'Hourly rate cannot be negative').max(10000, 'Hourly rate exceeds allowed limit').nullable().optional(),
  hourlyMax: z.number().min(0, 'Hourly rate cannot be negative').max(10000, 'Hourly rate exceeds allowed limit').nullable().optional(),
  client: z.object({
    name: z.string().max(200).optional(),
    location: z.string().max(200).optional(),
    totalSpend: z.number().min(0).max(100000000).optional(),
    avgHourlyRate: z.number().min(0).max(10000).optional(),
    hires: z.number().min(0).max(100000).optional(),
    feedbackScore: z.number().min(0).max(5).optional(),
    paymentVerified: z.boolean().optional(),
  }).optional(),
  profile: z.object({
    id: z.string().max(100).optional(),
    name: z.string().max(150).optional(),
    headline: z.string().max(250).optional(),
    bio: z.string().max(5000).optional(),
    experienceYears: z.number().min(0).max(100).optional(),
    skills: z.array(z.string().max(100)).max(100).optional(),
    primarySkills: z.array(z.string().max(100)).max(100).optional(),
    preferredTechnologies: z.array(z.string().max(100)).max(100).optional(),
    excludedTechnologies: z.array(z.string().max(100)).max(100).optional(),
    targetHourlyRate: z.number().min(0).max(10000).nullable().optional(),
    minProjectBudget: z.number().min(0).max(10000000).nullable().optional(),
  }).optional(),
  forceProposal: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  let guardUserId: string | null = null;
  try {
    // 1. Authentication check
    const { userId } = await getAuthUser();
    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized: Authentication required to analyze opportunities.',
        },
        { status: 401 }
      );
    }

    // 2. Multi-instance safe rate limiting (10 requests per 60 seconds per user)
    const rateLimit = checkRateLimit({
      key: `analyze:${userId}`,
      limit: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '10', 10),
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    });

    if (!rateLimit.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Rate limit exceeded: Too many analysis requests. Please wait before analyzing more opportunities.',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfterSeconds || 60),
            'X-RateLimit-Limit': String(rateLimit.limit),
            'X-RateLimit-Remaining': String(rateLimit.remaining),
            'X-RateLimit-Reset': String(rateLimit.resetAt),
          },
        }
      );
    }

    // 3. Request parsing & schema validation
    const json = await req.json();
    const parsed = requestSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Validation failed', 
          details: parsed.error.flatten().fieldErrors 
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // 3b. Free plan: finished checks in browser local day.
    // Limit comes from admin setting (default 5) plus any bonus today.
    const timeZone = requestTimeZone(req);
    const [{ limit, blocked }, usedToday] = await Promise.all([getUserLimitInfo(userId, timeZone), usedFreeChecksToday(userId, timeZone)]);
    if (blocked) {
      return NextResponse.json({ success: false, error: BLOCKED_MESSAGE }, { status: 403 });
    }
    const before = freeChecksState(usedToday, new Date(), limit, timeZone);
    if (before.limitReached) {
      return NextResponse.json(
        {
          success: false,
          error: limitReachedMessage(limit, timeZone),
          freeChecks: before,
          freeChecksLabel: freeChecksLabel(0),
          waitlistHref: WAITLIST_HREF,
        },
        { status: 429 }
      );
    }

    // Double-tap guard: one running check per user.
    if (!tryStartCheck(userId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your last check is still running. Please wait for it to finish.',
          freeChecks: before,
          freeChecksLabel: freeChecksLabel(before.remaining),
        },
        { status: 409 }
      );
    }
    guardUserId = userId;

    // 4. Derive title if only description is provided
    let title = data.title?.trim();
    if (!title) {
      const firstLine = data.description.split('\n')[0].replace(/^[#*\-•\s]+/, '').trim();
      title = firstLine.length > 5 && firstLine.length < 80 
        ? firstLine 
        : `Job Opportunity (${data.platform || 'MANUAL'})`;
    }

    // 5. Parse skills safely
    let skillsList: string[] = [];
    if (Array.isArray(data.skills)) {
      skillsList = data.skills.map(s => s.trim()).filter(Boolean);
    } else if (typeof data.skills === 'string') {
      skillsList = data.skills.split(',').map(s => s.trim()).filter(Boolean);
    }

    const platformId = `man-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    // Budget stated in the job text counts, even if the optional
    // budget field was left empty. The filled field still wins.
    const parsedBudget = parseJobBudget(data.description);

    const payload: NormalizedOpportunity = {
      platform: data.platform as Platform,
      platformId,
      title,
      description: data.description,
      postedAt: new Date(),
      skills: skillsList,
      budget: data.budget ?? parsedBudget.budget,
      hourlyMin: data.hourlyMin ?? parsedBudget.hourlyMin,
      hourlyMax: data.hourlyMax ?? parsedBudget.hourlyMax,
      // Structured fields win; signals stated in job text fill gaps.
      client: (() => { const m = mergeClientSignals(data.client, parseClientSignals(data.description));
        return (m.totalSpend || m.hires || m.feedbackScore || m.paymentVerified || m.location || m.name)
          ? { platformId: `client-${platformId}`, name: m.name, location: m.location, totalSpend: m.totalSpend, avgHourlyRate: m.avgHourlyRate, hires: m.hires, feedbackScore: m.feedbackScore, paymentVerified: m.paymentVerified }
          : undefined; })(),
    };

    let customProfile: FreelancerProfile | undefined = undefined;
    if (data.profile) {
      customProfile = {
        id: data.profile.id || 'custom-profile',
        name: data.profile.name || 'Custom Profile',
        headline: data.profile.headline || 'Software Engineer',
        bio: data.profile.bio || '',
        experienceYears: data.profile.experienceYears ?? 5,
        // Skills the user typed in Profile are primarySkills; use those.
        skills: resolveSkills(data.profile.primarySkills, data.profile.skills),
        primarySkills: resolveSkills(data.profile.primarySkills, data.profile.skills),
        preferredTechnologies: data.profile.preferredTechnologies || [],
        excludedTechnologies: data.profile.excludedTechnologies || [],
        targetHourlyRate: data.profile.targetHourlyRate ?? 75,
        minProjectBudget: data.profile.minProjectBudget ?? 1000,
      };
    }

    const pipeline = new OpportunityPipeline();
    const result = await pipeline.processJob(payload, {
      profile: customProfile,
      forceProposal: data.forceProposal,
      userId: userId,
      // Verdict first; proposal draft is written after the response.
      deferProposal: true
    });

    // Background proposal: verdict already saved and returned. If this
    // fails, the check still counts once and My checks shows the verdict;
    // the user can regenerate the draft from the proposal tab.
    const pending = pipeline.pendingProposal;
    if (pending) {
      after(async () => {
        try {
          await pipeline.generateProposal(pending.opportunityId, pending.payload, pending.jobAnalysis, pending.profile);
        } catch (err) {
          console.error('[analyze] background proposal failed:', err);
        }
      });
    }

    // Parse structured JSON fields for clean client consumption
    let parsedScores = null;
    let parsedEconomics = null;
    let parsedUnknowns: string[] = [];
    let parsedRisks: string[] = [];
    let parsedPositive: string[] = [];
    let parsedNegative: string[] = [];

    if (result?.decision) {
      try { parsedScores = result.decision.scoresJson ? JSON.parse(result.decision.scoresJson) : null; } catch {}
      try { parsedEconomics = result.decision.economicDetails ? JSON.parse(result.decision.economicDetails) : null; } catch {}
      try { parsedUnknowns = result.decision.unknowns ? JSON.parse(result.decision.unknowns) : []; } catch {}
      try { parsedRisks = result.decision.risks ? JSON.parse(result.decision.risks) : []; } catch {}
      try { parsedPositive = result.decision.positiveEvidence ? JSON.parse(result.decision.positiveEvidence) : []; } catch {}
      try { parsedNegative = result.decision.negativeEvidence ? JSON.parse(result.decision.negativeEvidence) : []; } catch {}
    }

    return NextResponse.json({
      success: true,
      opportunityId: result?.id,
      recommendation: result?.decision?.recommendation,
      confidence: result?.decision?.confidence,
      summary: result?.decision?.summary || result?.decision?.reason,
      reason: result?.decision?.reason,
      scores: parsedScores,
      economics: parsedEconomics,
      unknowns: parsedUnknowns,
      risks: parsedRisks,
      positiveEvidence: parsedPositive,
      negativeEvidence: parsedNegative,
      proposal: result?.proposal,
      proposalPending: Boolean(pending) && !result?.proposal,
      opportunity: result,
      // This finished check counts; show what is left today.
      freeChecks: freeChecksState(usedToday + 1, new Date(), limit, timeZone),
      freeChecksLabel: freeChecksLabel(freeChecksState(usedToday + 1, new Date(), limit, timeZone).remaining),
    }, {
      headers: {
        'X-RateLimit-Limit': String(rateLimit.limit),
        'X-RateLimit-Remaining': String(rateLimit.remaining),
        'X-RateLimit-Reset': String(rateLimit.resetAt),
      }
    });
  } catch (error: any) {
    // Full detail in server logs only; users get a plain message, never
    // agent names, provider configs, env var names, or internal errors.
    console.error('[API /api/opportunities/analyze] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Check failed. Please try again in a minute.',
      },
      { status: 500 }
    );
  } finally {
    if (guardUserId) finishCheck(guardUserId);
  }
}
