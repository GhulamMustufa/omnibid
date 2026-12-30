import { resolveSkills } from '@/lib/profile';
import { parseJobBudget } from '@/lib/jobBudget';
import { quickVerdict } from '@/lib/quickVerdict';
import { calibrateFitScore } from '@/lib/fitScore';
import { parseClientSignals, mergeClientSignals } from '@/lib/clientSignals';
import { prisma } from '../../lib/prisma';
import { 
  OpportunityStatus, 
  PipelineStage, 
  PipelineStatus,
  Platform,
  NormalizedOpportunity,
  FreelancerProfile,
  JobAnalysis
} from '../../domain/models';
import { AgentExecutor } from '../../ai/agent';
import { JobIntelligenceAgent } from '../../ai/agents/JobIntelligenceAgent';
import { ClientIntelligenceAgent } from '../../ai/agents/ClientIntelligenceAgent';
import { CompetitionAgent } from '../../ai/agents/CompetitionAgent';
import { FreelancerFitAgent } from '../../ai/agents/FreelancerFitAgent';
import { EconomicAgent } from '../../ai/agents/EconomicAgent';
import { DecisionEngine } from '../engine/DecisionEngine';
import { SemanticRetriever } from '../../ai/rag/SemanticRetriever';
import { EvidenceRankingAgent } from '../../ai/agents/EvidenceRankingAgent';
import { ProposalDraftingAgent } from '../../ai/agents/ProposalDraftingAgent';
import { ClaimVerificationAgent } from '../../ai/agents/ClaimVerificationAgent';
import { generateOpportunityFingerprint } from '../../lib/fingerprint';
import { UpworkMCPClient } from '../../integrations/upwork/mcpClient';

export class OpportunityPipeline {
  /** Set when deferProposal: verdict is ready, proposal still to write. */
  pendingProposal: { opportunityId: string; payload: NormalizedOpportunity; jobAnalysis: JobAnalysis; profile: FreelancerProfile } | null = null;
  private executor: AgentExecutor;
  
  private jobAgent: JobIntelligenceAgent;
  private clientAgent: ClientIntelligenceAgent;
  private competitionAgent: CompetitionAgent;
  private fitAgent: FreelancerFitAgent;
  private economicAgent: EconomicAgent;
  private decisionEngine: DecisionEngine;
  private semanticRetriever: SemanticRetriever;
  private evidenceRanker: EvidenceRankingAgent;
  private proposalDrafter: ProposalDraftingAgent;
  private claimVerifier: ClaimVerificationAgent;

  constructor() {
    this.executor = new AgentExecutor();
    
    this.jobAgent = new JobIntelligenceAgent(this.executor);
    this.clientAgent = new ClientIntelligenceAgent(this.executor);
    this.competitionAgent = new CompetitionAgent(this.executor);
    this.fitAgent = new FreelancerFitAgent(this.executor);
    this.economicAgent = new EconomicAgent(this.executor);
    this.decisionEngine = new DecisionEngine(this.executor);
    this.semanticRetriever = new SemanticRetriever();
    this.evidenceRanker = new EvidenceRankingAgent(this.executor);
    this.proposalDrafter = new ProposalDraftingAgent(this.executor);
    this.claimVerifier = new ClaimVerificationAgent(this.executor);
  }

  async processJob(
    payload: NormalizedOpportunity, 
    options?: { profile?: FreelancerProfile; forceProposal?: boolean; userId?: string; deferProposal?: boolean }
  ) {
    // 1. Resolve Profile: Prefer explicit profile -> Authenticated user's profile -> Default global profile
    let activeProfile = options?.profile;
    if (!activeProfile) {
      let dbProfile = null;
      if (options?.userId) {
        dbProfile = await prisma.freelancerProfile.findFirst({
          where: { userId: options.userId }
        });
      }
      if (!dbProfile) {
        dbProfile = await prisma.freelancerProfile.findFirst({
          where: { isDefault: true }
        });
      }

      if (dbProfile) {
        activeProfile = {
          id: dbProfile.id,
          name: dbProfile.name,
          headline: dbProfile.headline,
          bio: dbProfile.bio,
          experienceYears: dbProfile.experienceYears,
          skills: resolveSkills(dbProfile.primarySkills, dbProfile.skills),
          primarySkills: dbProfile.primarySkills ? dbProfile.primarySkills.split(',').map(s => s.trim()).filter(Boolean) : [],
          preferredTechnologies: dbProfile.preferredTechnologies ? dbProfile.preferredTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
          excludedTechnologies: dbProfile.excludedTechnologies ? dbProfile.excludedTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
          preferredProjectTypes: dbProfile.preferredProjectTypes ? dbProfile.preferredProjectTypes.split(',').map(s => s.trim()).filter(Boolean) : [],
          preferredIndustries: dbProfile.preferredIndustries ? dbProfile.preferredIndustries.split(',').map(s => s.trim()).filter(Boolean) : [],
          location: dbProfile.location || '',
          availability: dbProfile.availability || '',
          targetHourlyRate: dbProfile.targetHourlyRate ?? 75,
          minProjectBudget: dbProfile.minProjectBudget ?? 1000,
          version: dbProfile.version || 1,
        };
      } else {
        // Fallback default
        activeProfile = {
          id: 'default-profile',
          name: 'Senior Full-Stack AI Engineer',
          headline: 'Senior Full-Stack & AI Systems Engineer (Next.js, TypeScript, LLMs)',
          bio: 'Senior Engineer with 8 years of experience building web platforms and multi-agent AI pipelines.',
          experienceYears: 8,
          skills: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', 'OpenAI', 'DeepSeek', 'Multi-Agent Systems', 'RAG'],
          primarySkills: ['Next.js', 'TypeScript', 'Node.js', 'AI Systems'],
          preferredTechnologies: ['Next.js', 'TypeScript', 'PostgreSQL', 'OpenAI', 'DeepSeek'],
          excludedTechnologies: ['PHP', 'WordPress', 'Ruby', 'Web3'],
          preferredProjectTypes: ['Full-stack web applications', 'AI pipelines', 'API backends'],
          preferredIndustries: ['SaaS', 'Fintech', 'Enterprise Tools'],
          location: 'Remote',
          availability: 'Immediate',
          targetHourlyRate: 75,
          minProjectBudget: 1000,
          version: 1,
        };
      }
    }

    // Budget stated in the job text counts when no field supplied it.
    if (payload.budget === undefined && payload.hourlyMin === undefined && payload.hourlyMax === undefined) {
      const parsed = parseJobBudget(payload.description);
      payload = { ...payload, budget: parsed.budget, hourlyMin: parsed.hourlyMin, hourlyMax: parsed.hourlyMax };
    }

    payload = { ...payload, client: mergeClientSignals(payload.client, parseClientSignals(payload.description)) as typeof payload.client };
    // 2. Ingest with profile snapshot (atomic transaction)
    const opp = await this.ingest(payload, activeProfile, options?.userId);

    // Short-circuit deduplication: If opportunity is already DECIDED, return existing evaluation immediately
    if (opp.status === OpportunityStatus.DECIDED) {
      console.log(`[Pipeline] Opportunity "${opp.platformId}" is already DECIDED. Skipping duplicate AI evaluation.`);
      const completedOpp = await prisma.opportunity.findUnique({
        where: { id: opp.id },
        include: {
          jobPosting: true,
          decision: true,
          score: true,
          proposal: true,
          client: { include: { profile: true } },
          pipelineRuns: { orderBy: { createdAt: 'asc' } },
          agentRuns: { select: { id: true, agentName: true, model: true, durationMs: true }, orderBy: { createdAt: 'asc' } },
        }
      });
      return completedOpp;
    }

    try {
      // 3. Enrich Client if data present (atomic transaction)
      await this.enrich(opp.id, payload);

      // 4. Multi-Agent Reasoning & Decision (atomic transaction for persistence)
      const { jobAnalysis, decision } = await this.analyzeAndScore(opp.id, activeProfile);
      
      // 5. Proposal draft for APPLY and MAYBE (MAYBE users still need a
      // draft ready if the client answers well), or when forced.
      if (decision?.recommendation === 'APPLY' || decision?.recommendation === 'MAYBE' || options?.forceProposal) {
        if (options?.deferProposal) {
          // Verdict first: user sees APPLY/MAYBE in seconds; the proposal
          // draft (3+ more AI calls) is written in the background.
          this.pendingProposal = { opportunityId: opp.id, payload, jobAnalysis, profile: activeProfile };
        } else {
          await this.generateProposal(opp.id, payload, jobAnalysis, activeProfile);
        }
      }

      // 6. Return Completed Opportunity
      const completedOpp = await prisma.opportunity.findUnique({
        where: { id: opp.id },
        include: {
          jobPosting: true,
          decision: true,
          score: true,
          proposal: true,
          client: { include: { profile: true } },
          pipelineRuns: { orderBy: { createdAt: 'asc' } },
          agentRuns: { select: { id: true, agentName: true, model: true, durationMs: true }, orderBy: { createdAt: 'asc' } },
        }
      });

      return completedOpp;
    } catch (error) {
      console.error(`Pipeline failed for ${opp.id}:`, error);
      // Mark as FAILED so pipeline never leaves opportunities permanently stuck in PENDING
      await prisma.$transaction(async (tx) => {
        await tx.opportunity.update({
          where: { id: opp.id },
          data: { status: 'FAILED' }
        }).catch(() => {});

        await tx.pipelineRun.create({
          data: {
            opportunityId: opp.id,
            stage: PipelineStage.INGEST,
            status: PipelineStatus.FAILED,
            error: String(error),
            completedAt: new Date(),
          }
        });
      }).catch(console.error);

      throw error;
    }
  }

  async resumeJob(opportunityId: string, payload: NormalizedOpportunity) {
    try {
      const opp = await prisma.opportunity.findUnique({
        where: { id: opportunityId },
        include: { jobPosting: true, decision: true }
      });

      if (!opp) {
        console.warn(`[Pipeline] Opportunity ${opportunityId} not found to resume.`);
        return;
      }

      if (opp.status === OpportunityStatus.DECIDED) {
        console.log(`[Pipeline] Opportunity ${opportunityId} is already DECIDED. Nothing to resume.`);
        return;
      }

      // 1. Restore Profile snapshot if present, otherwise look up user or default profile
      let activeProfile: FreelancerProfile | undefined = undefined;
      if (opp.profileSnapshotJson) {
        try {
          activeProfile = JSON.parse(opp.profileSnapshotJson);
        } catch (e) {
          console.warn(`[Pipeline] Failed to parse profileSnapshotJson for ${opportunityId}:`, e);
        }
      }

      if (!activeProfile) {
        let dbProfile = null;
        if (opp.userId) {
          dbProfile = await prisma.freelancerProfile.findFirst({
            where: { userId: opp.userId }
          });
        }
        if (!dbProfile) {
          dbProfile = await prisma.freelancerProfile.findFirst({
            where: { isDefault: true }
          });
        }

        if (dbProfile) {
          activeProfile = {
            id: dbProfile.id,
            name: dbProfile.name,
            headline: dbProfile.headline,
            bio: dbProfile.bio,
            experienceYears: dbProfile.experienceYears,
            skills: resolveSkills(dbProfile.primarySkills, dbProfile.skills),
            primarySkills: dbProfile.primarySkills ? dbProfile.primarySkills.split(',').map(s => s.trim()).filter(Boolean) : [],
            preferredTechnologies: dbProfile.preferredTechnologies ? dbProfile.preferredTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
            excludedTechnologies: dbProfile.excludedTechnologies ? dbProfile.excludedTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
            preferredProjectTypes: dbProfile.preferredProjectTypes ? dbProfile.preferredProjectTypes.split(',').map(s => s.trim()).filter(Boolean) : [],
            preferredIndustries: dbProfile.preferredIndustries ? dbProfile.preferredIndustries.split(',').map(s => s.trim()).filter(Boolean) : [],
            location: dbProfile.location || '',
            availability: dbProfile.availability || '',
            targetHourlyRate: dbProfile.targetHourlyRate ?? 75,
            minProjectBudget: dbProfile.minProjectBudget ?? 1000,
            version: dbProfile.version || 1,
          };
        } else {
          activeProfile = {
            id: 'default-profile',
            name: 'Senior Full-Stack AI Engineer',
            headline: 'Senior Full-Stack & AI Systems Engineer (Next.js, TypeScript, LLMs)',
            bio: 'Senior Engineer with 8 years of experience building web platforms and multi-agent AI pipelines.',
            experienceYears: 8,
            skills: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', 'OpenAI', 'DeepSeek', 'Multi-Agent Systems', 'RAG'],
            primarySkills: ['Next.js', 'TypeScript', 'Node.js', 'AI Systems'],
            preferredTechnologies: ['Next.js', 'TypeScript', 'PostgreSQL', 'OpenAI', 'DeepSeek'],
            excludedTechnologies: ['PHP', 'WordPress', 'Ruby', 'Web3'],
            preferredProjectTypes: ['Full-stack web applications', 'AI pipelines', 'API backends'],
            preferredIndustries: ['SaaS', 'Fintech', 'Enterprise Tools'],
            location: 'Remote',
            availability: 'Immediate',
            targetHourlyRate: 75,
            minProjectBudget: 1000,
            version: 1,
          };
        }
      }

      await this.enrich(opportunityId, payload);
      const { jobAnalysis, decision } = await this.analyzeAndScore(opportunityId, activeProfile);
      if (decision?.recommendation === 'APPLY' || decision?.recommendation === 'MAYBE') {
        await this.generateProposal(opportunityId, payload, jobAnalysis, activeProfile);
      }
    } catch (error: any) {
      console.error(`Pipeline failed to resume for ${opportunityId}:`, error);
      await prisma.$transaction(async (tx) => {
        await tx.opportunity.update({
          where: { id: opportunityId },
          data: { status: 'FAILED' }
        }).catch(() => {});

        await tx.pipelineRun.create({
          data: {
            opportunityId,
            stage: PipelineStage.INGEST,
            status: PipelineStatus.FAILED,
            error: String(error?.message || error),
            completedAt: new Date(),
          }
        });
      }).catch(console.error);
    }
  }

  private async ingest(payload: NormalizedOpportunity, profile?: FreelancerProfile, userId?: string) {
    const { fingerprint } = generateOpportunityFingerprint(payload);
    const platformId = payload.platformId || fingerprint;
    const platform = (payload.platform as Platform) || Platform.MANUAL;

    // Use Prisma transaction for atomic opportunity creation and initial telemetry logging
    const opp = await prisma.$transaction(async (tx) => {
      const existing = await tx.opportunity.findFirst({
        where: {
          OR: [
            { platformId },
            { platformId: fingerprint },
          ]
        },
        include: { jobPosting: true, decision: true }
      });

      if (existing) {
        return existing;
      }

      const created = await tx.opportunity.create({
        data: {
          platformId,
          platform,
          profileId: profile?.id,
          profileVersion: profile?.version || 1,
          profileSnapshotJson: profile ? JSON.stringify(profile) : null,
          userId: userId,
          status: OpportunityStatus.PENDING,
          jobPosting: {
            create: {
              title: payload.title,
              description: payload.description,
              skills: payload.skills.join(','),
              budget: payload.budget,
              hourlyMin: payload.hourlyMin,
              hourlyMax: payload.hourlyMax,
              postedAt: payload.postedAt || new Date(),
              jobInvitesSent: payload.rawMetrics?.invites_sent,
              jobInterviewing: payload.rawMetrics?.interviewing,
              jobAvgBid: payload.rawMetrics?.avg_bid,
            }
          }
        },
        include: { jobPosting: true }
      });

      await tx.pipelineRun.create({
        data: {
          opportunityId: created.id,
          stage: PipelineStage.INGEST,
          status: PipelineStatus.COMPLETED,
          startedAt: new Date(),
          completedAt: new Date(),
        }
      });

      return created;
    });

    return opp;
  }

  private async enrich(opportunityId: string, payload: NormalizedOpportunity) {
    await this.logRun(opportunityId, PipelineStage.ENRICH, PipelineStatus.PROCESSING);
    
    let clientInfo = payload.client;

    // Safely check MCP enrichment if client details are missing
    if (!clientInfo || (clientInfo.totalSpend === undefined && clientInfo.feedbackScore === undefined)) {
      try {
        const mcpClient = new UpworkMCPClient();
        const mcpMetrics = await mcpClient.getClientMetrics(payload.platformId || '');
        if (mcpMetrics) {
          clientInfo = {
            ...clientInfo,
            platformId: clientInfo?.platformId || `client-${opportunityId}`,
            name: mcpMetrics.name || clientInfo?.name,
            location: mcpMetrics.location || clientInfo?.location,
            totalSpend: mcpMetrics.totalSpend ?? clientInfo?.totalSpend,
            avgHourlyRate: mcpMetrics.avgHourlyRate ?? clientInfo?.avgHourlyRate,
            feedbackScore: mcpMetrics.feedbackScore ?? clientInfo?.feedbackScore,
            hires: mcpMetrics.hires ?? clientInfo?.hires,
          };
        }
      } catch (err: any) {
        console.warn(`[Pipeline] MCP client enrichment fallback for ${opportunityId}:`, err.message);
      }
    }

    if (clientInfo && (clientInfo.name || clientInfo.location || clientInfo.totalSpend !== undefined || clientInfo.hires !== undefined || clientInfo.feedbackScore !== undefined)) {
      const clientId = clientInfo.platformId || `client-${opportunityId}`;
      const totalSpend = clientInfo.totalSpend ?? 0;
      const avgHourlyRate = clientInfo.avgHourlyRate ?? 0;
      const feedbackScore = clientInfo.feedbackScore ?? 0;
      const totalContracts = clientInfo.hires ?? 0;
      const location = clientInfo.location;

      await prisma.$transaction(async (tx) => {
        const client = await tx.client.upsert({
          where: { platformId: clientId },
          update: {
            profile: {
              upsert: {
                create: { totalSpend, avgHourlyRate, feedbackScore, totalContracts, location },
                update: { totalSpend, avgHourlyRate, feedbackScore, totalContracts, location }
              }
            }
          },
          create: {
            platformId: clientId,
            name: clientInfo?.name,
            platform: payload.platform || Platform.MANUAL,
            profile: {
              create: { totalSpend, avgHourlyRate, feedbackScore, totalContracts, location }
            }
          },
          include: { profile: true }
        });

        await tx.opportunity.update({
          where: { id: opportunityId },
          data: { clientId: client.id }
        });

        await tx.pipelineRun.create({
          data: {
            opportunityId,
            stage: PipelineStage.ENRICH,
            status: PipelineStatus.COMPLETED,
            startedAt: new Date(),
            completedAt: new Date(),
          }
        });
      });
    } else {
      await this.logRun(opportunityId, PipelineStage.ENRICH, PipelineStatus.COMPLETED);
    }
  }

  async analyzeAndScore(id: string, profile: FreelancerProfile): Promise<{ jobAnalysis: JobAnalysis, decision: any }> {
    const opp = await prisma.opportunity.findUnique({
      where: { id },
      include: { client: { include: { profile: true } }, jobPosting: true, pipelineRuns: true }
    });

    if (!opp || !opp.jobPosting) {
      throw new Error(`Opportunity ${id} or JobPosting not found`);
    }

    await this.logRun(id, PipelineStage.SCORE, PipelineStatus.PROCESSING);
    this.executor.setOpportunityContext(id);

    // Older rows may have no stored budget even though the text states one.
    const parsedBudget = parseJobBudget(opp.jobPosting.description);
    const effectiveBudget = opp.jobPosting.budget ?? parsedBudget.budget;
    const effectiveHourlyMin = opp.jobPosting.hourlyMin ?? parsedBudget.hourlyMin;
    const effectiveHourlyMax = opp.jobPosting.hourlyMax ?? parsedBudget.hourlyMax;

    // Instant rules SKIP (<2s, $0): scam / unpaid / far-below-minimum /
    // excluded tech never wait 1-2 minutes for AI. Full AI still runs for
    // every other job; quick look never says APPLY.
    const quick = quickVerdict(opp.jobPosting.title, opp.jobPosting.description, {
      skills: profile.skills,
      minProjectBudget: profile.minProjectBudget,
      excludedTechnologies: profile.excludedTechnologies,
    });
    if (quick.hardSkip) {
      const decision: any = {
        recommendation: 'SKIP', confidence: 0.95,
        summary: 'Quick check: skip this job.',
        reason: quick.reasons[0] || 'Rules check flagged this job.',
        reasons: quick.reasons, positiveEvidence: [], negativeEvidence: quick.reasons,
        risks: quick.reasons, unknowns: [],
        scores: { technicalFit: 0, economicQuality: 20, clientRisk: 'HIGH', scopeClarity: 'LOW' },
        economics: { status: 'OBSERVED', budget: effectiveBudget, currency: parsedBudget.currency },
        evidenceSufficiency: 'SUFFICIENT', policyVersion: 'quick-rules@v1',
      };
      await prisma.$transaction(async (tx) => {
        await tx.opportunityDecision.upsert({
          where: { opportunityId: id },
          update: { recommendation: 'SKIP', reason: decision.reason, confidence: 0.95, summary: decision.summary, negativeEvidence: JSON.stringify(quick.reasons), risks: JSON.stringify(quick.reasons), scoresJson: JSON.stringify(decision.scores), economicDetails: JSON.stringify(decision.economics), policyVersion: 'quick-rules@v1' },
          create: { opportunityId: id, recommendation: 'SKIP', reason: decision.reason, confidence: 0.95, summary: decision.summary, negativeEvidence: JSON.stringify(quick.reasons), risks: JSON.stringify(quick.reasons), scoresJson: JSON.stringify(decision.scores), economicDetails: JSON.stringify(decision.economics), policyVersion: 'quick-rules@v1' },
        });
        await tx.opportunity.update({ where: { id }, data: { status: 'DECIDED' } });
      });
      return { jobAnalysis: { actualProblem: opp.jobPosting.title, technicalRequirements: [], seniority: 'MID', hiddenRequirements: [], deliverables: [], ambiguity: 'HIGH', projectMaturity: 'MVP', scopeComplexity: 'LOW' }, decision };
    }

    try {
      // 1. Parallel Independent Intelligence Agents
      const [jobAnalysis, clientAnalysis, competitionAnalysis] = await Promise.all([
        this.jobAgent.analyze(opp.jobPosting.title, opp.jobPosting.description),
        this.clientAgent.analyze(opp.client?.profile, opp.jobPosting.description),
        this.competitionAgent.analyze(
          opp.jobPosting.jobInvitesSent ? { invites_sent: opp.jobPosting.jobInvitesSent, interviewing: opp.jobPosting.jobInterviewing } : undefined,
          effectiveBudget,
          effectiveHourlyMax
        )
      ]);

      // 2. Parallel Dependent Agents (Fit & Economics with Profile targets)
      const [fitAnalysis, economicAnalysis] = await Promise.all([
        this.fitAgent.analyze(jobAnalysis, profile),
        this.economicAgent.analyze(
          effectiveBudget,
          effectiveHourlyMin,
          effectiveHourlyMax,
          clientAnalysis,
          competitionAnalysis,
          jobAnalysis,
          profile,
          {
            currency: parsedBudget.currency,
            monthlySalary: parsedBudget.monthlySalary,
            budgetMin: parsedBudget.budgetMin,
            budgetMax: parsedBudget.budgetMax,
            payType: parsedBudget.payType,
          }
        )
      ]);

      // Code guardrails: gibberish cannot score strong, exact fit not undersold.
      fitAnalysis.matchScore = calibrateFitScore({
        aiScore: fitAnalysis.matchScore,
        requirements: jobAnalysis.technicalRequirements,
        skills: profile.skills,
        missing: fitAnalysis.missingRequirements,
        jobText: `${opp.jobPosting.title} ${opp.jobPosting.description}`,
      });

      await this.logRun(id, PipelineStage.SCORE, PipelineStatus.COMPLETED);

      // 3. Decision Engine Synthesis (Deterministic gates + LLM reasoning)
      const decision = await this.decisionEngine.decide(
        jobAnalysis,
        clientAnalysis,
        competitionAnalysis,
        fitAnalysis,
        economicAnalysis,
        profile,
        effectiveBudget
      );

      // 4. Save Score & Decision with enriched details in an ATOMIC PRISMA TRANSACTION
      await prisma.$transaction(async (tx) => {
        await tx.opportunityScore.upsert({
          where: { opportunityId: id },
          update: {
            skillMatch: fitAnalysis.matchScore,
            portfolioFit: fitAnalysis.positiveMatches.length * 20,
            projectQuality: economicAnalysis.budgetQuality === 'GOOD' || economicAnalysis.budgetQuality === 'EXCELLENT' ? 85 : 50,
            longTermPotential: jobAnalysis.projectMaturity === 'PRODUCTION' || jobAnalysis.projectMaturity === 'MVP' ? 75 : 40,
            redFlags: JSON.stringify(fitAnalysis.redFlags),
            missingRequirements: JSON.stringify(fitAnalysis.missingRequirements)
          },
          create: {
            opportunityId: id,
            skillMatch: fitAnalysis.matchScore,
            portfolioFit: fitAnalysis.positiveMatches.length * 20,
            projectQuality: economicAnalysis.budgetQuality === 'GOOD' || economicAnalysis.budgetQuality === 'EXCELLENT' ? 85 : 50,
            longTermPotential: jobAnalysis.projectMaturity === 'PRODUCTION' || jobAnalysis.projectMaturity === 'MVP' ? 75 : 40,
            redFlags: JSON.stringify(fitAnalysis.redFlags),
            missingRequirements: JSON.stringify(fitAnalysis.missingRequirements)
          }
        });

        await tx.opportunityDecision.upsert({
          where: { opportunityId: id },
          update: {
            recommendation: decision.recommendation,
            reason: decision.reason,
            confidence: decision.confidence,
            summary: decision.summary,
            positiveEvidence: decision.positiveEvidence ? JSON.stringify(decision.positiveEvidence) : null,
            negativeEvidence: decision.negativeEvidence ? JSON.stringify(decision.negativeEvidence) : null,
            missingInformation: decision.unknowns ? JSON.stringify(decision.unknowns) : null,
            unknowns: decision.unknowns ? JSON.stringify(decision.unknowns) : null,
            risks: decision.risks ? JSON.stringify(decision.risks) : null,
            scoresJson: decision.scores ? JSON.stringify(decision.scores) : null,
            economicDetails: decision.economics ? JSON.stringify(decision.economics) : null,
            evidenceSufficiency: decision.evidenceSufficiency || null,
            policyVersion: decision.policyVersion || null,
            evidenceTaxonomyJson: decision.evidenceTaxonomy ? JSON.stringify(decision.evidenceTaxonomy) : null,
          },
          create: {
            opportunityId: id,
            recommendation: decision.recommendation,
            reason: decision.reason,
            confidence: decision.confidence,
            summary: decision.summary,
            positiveEvidence: decision.positiveEvidence ? JSON.stringify(decision.positiveEvidence) : null,
            negativeEvidence: decision.negativeEvidence ? JSON.stringify(decision.negativeEvidence) : null,
            missingInformation: decision.unknowns ? JSON.stringify(decision.unknowns) : null,
            unknowns: decision.unknowns ? JSON.stringify(decision.unknowns) : null,
            risks: decision.risks ? JSON.stringify(decision.risks) : null,
            scoresJson: decision.scores ? JSON.stringify(decision.scores) : null,
            economicDetails: decision.economics ? JSON.stringify(decision.economics) : null,
            evidenceSufficiency: decision.evidenceSufficiency || null,
            policyVersion: decision.policyVersion || null,
            evidenceTaxonomyJson: decision.evidenceTaxonomy ? JSON.stringify(decision.evidenceTaxonomy) : null,
          }
        });

        await tx.pipelineRun.create({
          data: {
            opportunityId: id,
            stage: PipelineStage.DECIDE,
            status: PipelineStatus.COMPLETED,
            metadata: JSON.stringify({ 
              recommendation: decision.recommendation, 
              confidence: decision.confidence 
            }),
            completedAt: new Date(),
          }
        });

        await tx.opportunity.update({
          where: { id },
          data: { status: 'DECIDED' }
        });
      });

      return { jobAnalysis, decision };
    } catch (error: any) {
      console.error(`Error analyzing opportunity ${id}:`, error);
      // Mark as FAILED atomically
      await prisma.$transaction(async (tx) => {
        await tx.opportunity.update({
          where: { id },
          data: { status: 'FAILED' }
        }).catch(() => {});

        await tx.pipelineRun.create({
          data: {
            opportunityId: id,
            stage: PipelineStage.SCORE,
            status: PipelineStatus.FAILED,
            error: error.message,
            metadata: JSON.stringify({ stack: error.stack }),
            completedAt: new Date(),
          }
        });
      }).catch(console.error);

      throw error;
    }
  }

  async generateProposal(
    opportunityId: string, 
    job: NormalizedOpportunity, 
    jobAnalysis: JobAnalysis,
    profile: FreelancerProfile,
    options?: { userGuidance?: string; source?: 'AI_GENERATED' | 'REGENERATED' }
  ) {
    await this.logRun(opportunityId, PipelineStage.PROPOSAL, PipelineStatus.PROCESSING);
    
    try {
      // 1. Evidence Retrieval (scoped to profile)
      const query = `Problem: ${jobAnalysis.actualProblem}. Tech: ${jobAnalysis.technicalRequirements.join(', ')}`;
      const retrieved = await this.semanticRetriever.retrieve(query, 5, profile.id);

      // 2. Evidence is already ranked by similarity in the retriever;
      // a second AI ranking call only added seconds.
      const rankedEvidence = retrieved.slice(0, 5);

      // 3. Draft -> Verify Loop (Anti-Hallucination, max 3 attempts)
      let finalContent = '';
      let usedEvidence: string[] = [];
      let claimWarnings: any[] = [];
      let finalGroundingScore = 100;
      let attempts = 0;
      let isGrounded = false;
      let lastFeedback: string | undefined = undefined;

      while (!isGrounded && attempts < 3) {
        attempts++;
        const draft = await this.proposalDrafter.draft(
          job.description, 
          rankedEvidence, 
          opportunityId, 
          lastFeedback,
          options?.userGuidance,
          { profileSkills: profile.skills, missingSkills: [...(jobAnalysis.technicalRequirements || []), ...(jobAnalysis.hiddenRequirements || [])].filter((r) => !profile.skills.some((sk) => r.toLowerCase().includes(sk.toLowerCase()) || sk.toLowerCase().includes(r.toLowerCase()))) }
        );
        const verification = await this.claimVerifier.verify(draft.content, rankedEvidence, draft.removedClaims || []);
        
        // Verification already includes guard removals in score, unsupported
        // claims, and warnings — no double penalty here.
        finalGroundingScore = verification.groundingScore;
        claimWarnings = verification.claimWarnings;
        // Sanitized draft is kept without extra AI retries when the only
        // unsupported claims are ones the guard already removed.
        if (verification.remainingUnsupportedClaims.length === 0) {
          isGrounded = verification.isGrounded;
          finalContent = draft.content;
          usedEvidence = draft.evidenceUsed;
        } else {
          lastFeedback = verification.feedback;
          console.warn(`[Pipeline] Hallucination detected on attempt ${attempts}:`, verification.feedback);
          if (attempts === 3) {
            // Keep the best draft but note the verification status and warnings
            finalContent = draft.content;
            usedEvidence = draft.evidenceUsed;
          }
        }
      }

      // 4. Save Proposal and ProposalRevision in an atomic transaction
      await prisma.$transaction(async (tx) => {
        const existing = await tx.proposal.findUnique({
          where: { opportunityId },
          include: { revisions: { orderBy: { version: 'desc' }, take: 1 } }
        });

        const nextVersion = existing ? existing.activeVersion + 1 : 1;
        const source = options?.source || (nextVersion === 1 ? 'AI_GENERATED' : 'REGENERATED');

        const proposal = await tx.proposal.upsert({
          where: { opportunityId },
          update: {
            content: finalContent,
            evidenceUsed: JSON.stringify(usedEvidence),
            claimWarnings: JSON.stringify(claimWarnings),
            qualityScore: finalGroundingScore,
            activeVersion: nextVersion,
          },
          create: {
            opportunityId,
            content: finalContent,
            evidenceUsed: JSON.stringify(usedEvidence),
            claimWarnings: JSON.stringify(claimWarnings),
            qualityScore: finalGroundingScore,
            activeVersion: 1,
            status: 'DRAFT',
          }
        });

        await tx.proposalRevision.create({
          data: {
            proposalId: proposal.id,
            version: nextVersion,
            content: finalContent,
            evidenceUsed: JSON.stringify(usedEvidence),
            claimWarnings: JSON.stringify(claimWarnings),
            qualityScore: finalGroundingScore,
            source,
            userGuidance: options?.userGuidance || null,
          }
        });

        await tx.pipelineRun.create({
          data: {
            opportunityId,
            stage: PipelineStage.PROPOSAL,
            status: PipelineStatus.COMPLETED,
            metadata: JSON.stringify({ 
              attempts, 
              isGrounded, 
              version: nextVersion,
              source,
              groundingScore: finalGroundingScore,
              warningsCount: claimWarnings.length 
            }),
            completedAt: new Date(),
          }
        });
      });

      return {
        content: finalContent,
        evidenceUsed: usedEvidence,
        claimWarnings,
        qualityScore: finalGroundingScore,
      };
    } catch (error: any) {
      console.error(`Error generating proposal for ${opportunityId}:`, error);
      await this.logRun(opportunityId, PipelineStage.PROPOSAL, PipelineStatus.FAILED, error.message, { stack: error.stack });
      throw error;
    }
  }

  async generateProposalForOpportunity(opportunityId: string, options?: { userGuidance?: string }) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: {
        jobPosting: true,
        proposal: true,
        decision: true,
      }
    });

    if (!opp || !opp.jobPosting) {
      throw new Error(`Opportunity ${opportunityId} or JobPosting not found`);
    }

    let activeProfile: FreelancerProfile | undefined = undefined;
    if (opp.profileSnapshotJson) {
      try {
        activeProfile = JSON.parse(opp.profileSnapshotJson);
      } catch {}
    }

    if (!activeProfile) {
      let dbProfile = null;
      if (opp.userId) {
        dbProfile = await prisma.freelancerProfile.findFirst({
          where: { userId: opp.userId }
        });
      }
      if (!dbProfile) {
        dbProfile = await prisma.freelancerProfile.findFirst({
          where: { isDefault: true }
        });
      }

      if (dbProfile) {
        activeProfile = {
          id: dbProfile.id,
          name: dbProfile.name,
          headline: dbProfile.headline,
          bio: dbProfile.bio,
          experienceYears: dbProfile.experienceYears,
          skills: resolveSkills(dbProfile.primarySkills, dbProfile.skills),
          primarySkills: dbProfile.primarySkills ? dbProfile.primarySkills.split(',').map(s => s.trim()).filter(Boolean) : [],
          preferredTechnologies: dbProfile.preferredTechnologies ? dbProfile.preferredTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
          excludedTechnologies: dbProfile.excludedTechnologies ? dbProfile.excludedTechnologies.split(',').map(s => s.trim()).filter(Boolean) : [],
          targetHourlyRate: dbProfile.targetHourlyRate ?? 75,
          minProjectBudget: dbProfile.minProjectBudget ?? 1000,
          version: dbProfile.version || 1,
        };
      } else {
        activeProfile = {
          id: 'default-profile',
          name: 'Senior Full-Stack AI Engineer',
          headline: 'Senior Full-Stack & AI Systems Engineer (Next.js, TypeScript, LLMs)',
          bio: 'Senior Engineer with 8 years of experience building web platforms and multi-agent AI pipelines.',
          experienceYears: 8,
          skills: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', 'OpenAI', 'DeepSeek', 'Multi-Agent Systems', 'RAG'],
          preferredTechnologies: ['Next.js', 'TypeScript', 'PostgreSQL', 'OpenAI', 'DeepSeek'],
          excludedTechnologies: ['PHP', 'WordPress', 'Ruby', 'Web3'],
          targetHourlyRate: 75,
          minProjectBudget: 1000,
          version: 1,
        };
      }
    }

    const jobAnalysis = await this.jobAgent.analyze(opp.jobPosting.title, opp.jobPosting.description);

    const payload: NormalizedOpportunity = {
      platform: (opp.platform as Platform) || Platform.UPWORK,
      platformId: opp.platformId,
      title: opp.jobPosting.title,
      description: opp.jobPosting.description,
      skills: opp.jobPosting.skills.split(',').map(s => s.trim()).filter(Boolean),
      budget: opp.jobPosting.budget ?? undefined,
      hourlyMin: opp.jobPosting.hourlyMin ?? undefined,
      hourlyMax: opp.jobPosting.hourlyMax ?? undefined,
    };

    return await this.generateProposal(opportunityId, payload, jobAnalysis, activeProfile, {
      userGuidance: options?.userGuidance,
      source: 'REGENERATED',
    });
  }

  private async logRun(opportunityId: string, stage: PipelineStage, status: PipelineStatus, error?: string, metadata?: Record<string, any>) {
    await prisma.pipelineRun.create({
      data: { 
        opportunityId, 
        stage, 
        status, 
        error,
        metadata: metadata ? JSON.stringify(metadata) : null,
        startedAt: status === PipelineStatus.PROCESSING || status === PipelineStatus.PENDING ? new Date() : undefined,
        completedAt: status === PipelineStatus.COMPLETED || status === PipelineStatus.FAILED ? new Date() : undefined,
      }
    });
  }
}
