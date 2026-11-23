import { describe, it } from 'node:test';
import assert from 'node:assert';
import { DecisionEngine } from '../src/application/engine/DecisionEngine';
import { AgentExecutor } from '../src/ai/agent';
import { 
  JobAnalysis, 
  ClientAnalysis, 
  CompetitionAnalysis, 
  FitAnalysis, 
  EconomicAnalysis, 
  FreelancerProfile 
} from '../src/domain/models';

describe('Phase 3 Decision Intelligence & Calibration Engine', () => {

  const executor = new AgentExecutor();
  const decisionEngine = new DecisionEngine(executor);

  const mockProfile: FreelancerProfile = {
    id: 'test-profile-1',
    name: 'Senior Full-Stack AI Engineer',
    headline: 'Senior Full-Stack Engineer (Next.js, TypeScript, LLMs)',
    bio: '8 years experience',
    experienceYears: 8,
    skills: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', 'OpenAI'],
    primarySkills: ['Next.js', 'TypeScript', 'Node.js'],
    preferredTechnologies: ['Next.js', 'TypeScript', 'PostgreSQL'],
    excludedTechnologies: ['PHP', 'WordPress', 'Ruby', 'Web3'],
    targetHourlyRate: 75,
    minProjectBudget: 1000,
    version: 1,
  };

  const defaultJobAnalysis: JobAnalysis = {
    actualProblem: 'Build a real-time analytics dashboard with Next.js and PostgreSQL.',
    technicalRequirements: ['Next.js', 'TypeScript', 'PostgreSQL'],
    seniority: 'SENIOR',
    hiddenRequirements: ['Database indexing', 'Connection pooling'],
    deliverables: ['Dashboard UI', 'API routes', 'Schema migration'],
    ambiguity: 'LOW',
    projectMaturity: 'MVP',
    scopeComplexity: 'MEDIUM',
  };

  const defaultCompetition: CompetitionAnalysis = {
    interviewIntensity: 'MEDIUM',
    jobAttractiveness: 'HIGH',
    likelyCompetition: 'Moderate competition (5-10 proposals)',
    biddingDifficulty: 'MODERATE',
  };

  it('1. Excluded technology deterministic gate triggers instant SKIP with 1.0 confidence', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 0,
      positiveMatches: [],
      missingRequirements: ['PHP'],
      redFlags: ['Deterministic Constraint: Job requires PHP, which is on your excluded technologies list.'],
      deterministicConstraintViolated: true,
      violationReason: 'Job requires excluded technology: PHP',
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'HIGH',
      spendingBehavior: 'Generous',
      hiringHistory: 'Consistent',
      feedbackSummary: 'Great client',
      riskSignals: [],
      isVerified: true,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'OBSERVED',
      expectedValue: 5000,
      budgetQuality: 'GOOD',
      effortRisk: 'LOW',
      opportunityCost: 'Low',
      clientRisk: 'LOW',
      rationale: 'Fair budget',
    };

    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      5000
    );

    assert.strictEqual(decision.recommendation, 'SKIP');
    assert.strictEqual(decision.confidence, 1.0);
    assert.ok(decision.reason.includes('Deterministic Constraint'));
    assert.ok(decision.reasons?.some(r => r.includes('Excluded Technology Dealbreaker')));
  });

  it('2. Scam warning deterministic gate triggers instant SKIP with 0.98 confidence', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 90,
      positiveMatches: ['Next.js', 'TypeScript'],
      missingRequirements: [],
      redFlags: [],
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'LOW',
      spendingBehavior: 'Suspicious',
      hiringHistory: 'Unverified',
      feedbackSummary: 'No reviews',
      riskSignals: ['Red Flag: Client requests off-platform communication via Telegram.'],
      isVerified: false,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'OBSERVED',
      expectedValue: 8000,
      budgetQuality: 'EXCELLENT',
      effortRisk: 'LOW',
      opportunityCost: 'Low',
      clientRisk: 'HIGH',
      rationale: 'High budget but high risk',
    };

    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      8000
    );

    assert.strictEqual(decision.recommendation, 'SKIP');
    assert.strictEqual(decision.confidence, 0.98);
    assert.ok(decision.reasons?.some(r => r.includes('Telegram')));
  });

  it('3. Budget far below floor triggers deterministic SKIP with 0.95 confidence', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 95,
      positiveMatches: ['Next.js', 'TypeScript', 'PostgreSQL'],
      missingRequirements: [],
      redFlags: [],
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'HIGH',
      spendingBehavior: 'Active',
      hiringHistory: 'Good',
      feedbackSummary: 'Good',
      riskSignals: [],
      isVerified: true,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'OBSERVED',
      expectedValue: 150,
      budgetQuality: 'LOW',
      effortRisk: 'HIGH',
      opportunityCost: 'High',
      clientRisk: 'LOW',
      rationale: 'Budget of $150 is drastically below standard',
    };

    // Stated budget of $150 against $1,000 minimum floor (< 30%)
    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      150
    );

    assert.strictEqual(decision.recommendation, 'SKIP');
    assert.strictEqual(decision.confidence, 0.95);
    assert.ok(decision.reason.includes('Budget Mismatch'));
  });

  it('4. Insufficient evidence (unknown client & missing budget) calibrates recommendation to MAYBE', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 90,
      positiveMatches: ['Next.js', 'TypeScript', 'PostgreSQL'],
      missingRequirements: [],
      redFlags: [],
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'UNKNOWN',
      spendingBehavior: 'UNKNOWN — Historical spend data not provided',
      hiringHistory: 'UNKNOWN — Hire rate unavailable',
      feedbackSummary: 'Client historical profile not provided',
      riskSignals: [],
      isVerified: false,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'UNKNOWN',
      expectedValue: 2500,
      budgetQuality: 'UNKNOWN',
      effortRisk: 'MEDIUM',
      opportunityCost: 'Medium',
      clientRisk: 'UNKNOWN',
      rationale: 'Budget unstated',
    };

    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      undefined // No budget
    );

    // Missing client (1) + missing budget (1) = 2 missing core dimensions -> INSUFFICIENT
    assert.strictEqual(decision.evidenceSufficiency, 'INSUFFICIENT');
    // Must NOT be forced to APPLY
    assert.ok(decision.recommendation === 'MAYBE' || decision.recommendation === 'SKIP');
    assert.ok((decision.confidence ?? 0) <= 0.65, 'Confidence must be capped under insufficient evidence');
  });

  it('5. Structured evidence taxonomy preserves VERIFIED, INFERRED, UNKNOWN, and CONTRADICTED', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 75,
      positiveMatches: ['Next.js Full-Stack Architecture'],
      missingRequirements: ['GraphQL Apollo Federation'],
      redFlags: [],
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'UNKNOWN',
      spendingBehavior: 'UNKNOWN',
      hiringHistory: 'UNKNOWN',
      feedbackSummary: 'UNKNOWN',
      riskSignals: [],
      isVerified: false,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'UNKNOWN',
      expectedValue: 2000,
      budgetQuality: 'UNKNOWN',
      effortRisk: 'MEDIUM',
      opportunityCost: 'Medium',
      clientRisk: 'UNKNOWN',
      rationale: 'Budget unstated',
    };

    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      undefined
    );

    const taxonomy = decision.evidenceTaxonomy;
    assert.ok(taxonomy && taxonomy.length > 0, 'Evidence taxonomy must be populated');

    const verified = taxonomy.filter(t => t.state === 'VERIFIED');
    const inferred = taxonomy.filter(t => t.state === 'INFERRED');
    const unknown = taxonomy.filter(t => t.state === 'UNKNOWN');
    const contradicted = taxonomy.filter(t => t.state === 'CONTRADICTED');

    assert.ok(verified.length > 0, 'Must contain VERIFIED items');
    assert.ok(inferred.length > 0, 'Must contain INFERRED items');
    assert.ok(unknown.length > 0, 'Must contain UNKNOWN items');
    assert.ok(contradicted.length > 0, 'Must contain CONTRADICTED items');
  });

  it('6. Decision object populates all 8 intelligence evaluation pillars', async () => {
    const fitAnalysis: FitAnalysis = {
      matchScore: 85,
      positiveMatches: ['Next.js', 'TypeScript'],
      missingRequirements: [],
      redFlags: [],
    };

    const clientAnalysis: ClientAnalysis = {
      quality: 'HIGH',
      spendingBehavior: 'Consistently spends $10k+ per contract',
      hiringHistory: '90% hire rate across 20 jobs',
      feedbackSummary: '5.0 rating across 15 reviews',
      riskSignals: [],
      isVerified: true,
    };

    const economicAnalysis: EconomicAnalysis = {
      status: 'OBSERVED',
      expectedValue: 8000,
      budgetQuality: 'GOOD',
      effortRisk: 'LOW',
      opportunityCost: 'Low',
      clientRisk: 'LOW',
      rationale: 'Fair hourly rate of $85/hr',
    };

    const decision = await decisionEngine.decide(
      defaultJobAnalysis,
      clientAnalysis,
      defaultCompetition,
      fitAnalysis,
      economicAnalysis,
      mockProfile,
      8000
    );

    assert.ok(decision.scores, 'Scores object must exist');
    assert.strictEqual(typeof decision.scores.technicalFit, 'number');
    assert.strictEqual(typeof decision.scores.economicQuality, 'number');
    assert.strictEqual(decision.scores.clientRisk, 'HIGH'); // clientAnalysis.quality is HIGH, clientRisk maps quality
    assert.strictEqual(decision.scores.clientCredibility, 'HIGH');
    assert.strictEqual(decision.scores.scopeComplexity, 'MEDIUM');
    assert.strictEqual(decision.scores.scopeClarity, 'HIGH'); // Low ambiguity -> High clarity
    assert.strictEqual(decision.scores.competitionIntensity, 'MEDIUM');
    assert.strictEqual(decision.scores.deliveryRisk, 'LOW');
    assert.strictEqual(decision.scores.evidenceQuality, 'SUFFICIENT');
  });

});
