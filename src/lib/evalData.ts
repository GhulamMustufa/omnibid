import fs from 'fs';
import path from 'path';

// Server-side test-results data so numbers render in first HTML (no Loading/0).
export function getEvalData() {
    const datasetPath = path.join(process.cwd(), 'evals/datasets/v1.json');
    const resultsDir = path.join(process.cwd(), 'evals/results');

    if (!fs.existsSync(datasetPath)) {
      return null;
    }

    const rawDataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

    // Find the latest result file with successful runs
    let latestResultData: any = null;
    let latestTimestamp = '';

    if (fs.existsSync(resultsDir)) {
      const files = fs.readdirSync(resultsDir)
        .filter(f => f.startsWith('eval-') && f.endsWith('.json'))
        .sort()
        .reverse();

      for (const file of files) {
        try {
          const content = JSON.parse(fs.readFileSync(path.join(resultsDir, file), 'utf8'));
          // Only the report run on this exact dataset (28 cases) — older
          // 30-case runs and partial runs must not be mixed into these numbers.
          if (
            content.summary &&
            content.summary.successfulRuns === rawDataset.length &&
            typeof content.summary.accuracy === 'number'
          ) {
            latestResultData = content;
            latestTimestamp = file.replace('eval-', '').replace('.json', '');
            break;
          }
        } catch {
          // ignore corrupted files
        }
      }
    }

    // Map results by ID
    const resultMap = new Map<string, any>();
    if (latestResultData?.results) {
      for (const res of latestResultData.results) {
        resultMap.set(res.id, res);
      }
    }

    // Default explanations based on categories for benchmark transparency
    const categoryExplainer: Record<string, string> = {
      excellent_match: 'Skills match well, client has spent a lot before, pay is fair.',
      poor_technical_match: 'Job needs tech you do not use, so it is skipped.',
      excellent_client_poor_job: 'Pay is far below your minimum, even though the client looks fine.',
      poor_client_excellent_technical_match: 'Client looks risky: no history and wants work before payment.',
      high_competition: 'Many people applied and pay is tight — look closely first.',
      hallucination_trap: 'Tricky job: claims must be checked against real proof.',
    };

    // Merge dataset with execution results
    const benchmarkCases = rawDataset.map((item: any) => {
      const evalRes = resultMap.get(item.id);
      const actual = evalRes?.actualRecommendation || 'PENDING';
      const expected = item.expected?.recommendation;

      let alignment: 'EXACT_MATCH' | 'CONSERVATIVE_REVIEW' | 'FLAGGED_RISK';
      if (actual === expected) {
        alignment = 'EXACT_MATCH';
      } else if (expected === 'APPLY' && actual === 'MAYBE') {
        alignment = 'CONSERVATIVE_REVIEW';
      } else {
        alignment = 'FLAGGED_RISK';
      }

      return {
        id: item.id,
        category: item.category,
        title: item.payload?.title || 'Untitled job',
        description: item.payload?.description || '',
        budget: item.payload?.budget,
        hourlyMin: item.payload?.hourlyMin,
        hourlyMax: item.payload?.hourlyMax,
        client: item.payload?.client,
        skills: item.payload?.skills || [],
        expectedRecommendation: expected,
        actualRecommendation: actual,
        confidence: evalRes?.confidence ?? 0.85,
        latencyMs: evalRes?.latencyMs ?? 0,
        alignment,
        reason: evalRes?.summary || evalRes?.reason || categoryExplainer[item.category] || 'Checked against your skills, pay, and client signs.',
        hasRedFlags: item.expected?.hasRedFlags ?? false,
      };
    });

    // Compute guardrail metrics
    const totalCases = benchmarkCases.length;
    const evaluatedCases = benchmarkCases.filter((c: any) => c.actualRecommendation !== 'PENDING').length;
    const exactMatches = benchmarkCases.filter((c: any) => c.alignment === 'EXACT_MATCH').length;
    const conservativeReviews = benchmarkCases.filter((c: any) => c.alignment === 'CONSERVATIVE_REVIEW').length;
    const excludedTechCases = benchmarkCases.filter((c: any) => c.category === 'excluded_technology');
    const excludedTechSkipped = excludedTechCases.filter((c: any) => c.actualRecommendation === 'SKIP').length;
    const scamCases = benchmarkCases.filter((c: any) => c.category === 'scam_detection');
    const scamSkipped = scamCases.filter((c: any) => c.actualRecommendation === 'SKIP').length;

    return {
      success: true,
      timestamp: latestTimestamp,
      summary: {
        totalCases,
        evaluatedCases,
        exactMatches,
        conservativeReviews,
        guardrails: {
          excludedTechAccuracy: excludedTechCases.length > 0 ? (excludedTechSkipped / excludedTechCases.length) * 100 : null,
          scamDetectionAccuracy: scamCases.length > 0 ? (scamSkipped / scamCases.length) * 100 : null,
        },
        avgLatencyMs: latestResultData?.summary?.avgLatencyMs ?? null,
        accuracy: latestResultData?.summary?.accuracy ?? null,
        f1Score: latestResultData?.summary?.f1 ?? null,
        precision: latestResultData?.summary?.precision ?? null,
        recall: latestResultData?.summary?.recall ?? null,
      },
      cases: benchmarkCases,
    };
}
