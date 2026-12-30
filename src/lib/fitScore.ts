// Deterministic guardrails around the AI skills-match score.
// AI can invent a strong match for gibberish, and can undersell an exact
// stack match. Code caps low-signal jobs and floors exact fits.
const COMMON = new Set('the and for with you your our need needs build building work job project developer engineer team please budget fixed hourly timeline weeks days experience skills required requirements dashboard app website api data users client apply proposal remote contract role looking help create design develop development software web mobile frontend backend full stack senior junior'.split(' '));

function norm(s: string): string {
  return s.toLowerCase().replace(/\.js\b/g, '').replace(/[^a-z0-9+# ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function calibrateFitScore(input: {
  aiScore: number;
  requirements?: string[];
  skills?: string[];
  missing?: string[];
  jobText?: string;
}): number {
  const ai = Math.max(0, Math.min(100, Math.round(input.aiScore || 0)));
  const reqs = (input.requirements || []).map(norm).filter(Boolean);
  const skills = (input.skills || []).map(norm).filter(Boolean);
  const text = norm(input.jobText || '');
  const words = text.split(' ').filter(Boolean);
  const commonHits = words.filter((w) => COMMON.has(w)).length;
  const skillInText = skills.some((s) => s.length > 1 && text.includes(s));
  const reqInText = reqs.some((r) => r.length > 1 && text.includes(r));

  // Gibberish / low-signal: no real job words and no skill named in text.
  if (words.length > 0 && commonHits < 3 && !skillInText && !reqInText) {
    return Math.min(ai, 20);
  }
  if (reqs.length === 0) return Math.min(ai, 40);

  const matched = reqs.filter((r) => skills.some((s) => s === r || s.includes(r) || r.includes(s)));
  const ratio = matched.length / reqs.length;
  const missing = (input.missing || []).filter(Boolean).length;

  // Exact core stack named in job and all in profile: soft items the AI
  // lists as missing (charts, accessibility) must not undersell it.
  const coreInText = skills.filter((sk) => sk.length > 1 && text.includes(sk));
  if (coreInText.length >= 3 && ratio >= 0.6) return Math.max(ai, 85);
  if (reqs.length >= 2 && ratio === 1 && missing === 0) return Math.max(ai, 85);
  if (ratio >= 0.8 && missing === 0) return Math.max(ai, 80);
  if (ratio < 0.5) return Math.min(ai, 60);
  return ai;
}
