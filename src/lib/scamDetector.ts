/**
 * Comprehensive Scam & Platform Violation Detection Engine
 * 
 * Detects:
 * - Off-platform communication (Telegram, WhatsApp, Skype, Discord, direct email)
 * - Off-platform payment requests (PayPal, Wire, Zelle, Venmo, Direct Bank Transfer)
 * - Advance fee & check cashing scams (Cashier checks, fake equipment suppliers)
 * - Application / verification / background check fee requirements
 * - Unrealistic compensation anomalies (e.g. $10,000 for typing/copying)
 * - Credential harvesting (SSH keys, AWS keys, root passwords, seed phrases)
 * - Unpaid trials / exploitative spec work
 * 
 * INVARIANT: Missing client history alone (0 spend, new account) is NEVER a scam signal.
 */

import { hasNonNegatedMatch } from './negation';

export interface ScamSignal {
  category: 
    | 'OFF_PLATFORM_COMMUNICATION'
    | 'OFF_PLATFORM_PAYMENT'
    | 'ADVANCE_FEE_OR_CHECK_FRAUD'
    | 'APPLICATION_OR_VERIFICATION_FEE'
    | 'UNREALISTIC_COMPENSATION'
    | 'CREDENTIAL_HARVESTING'
    | 'EXPLOITATIVE_UNPAID_WORK';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  signal: string;
  evidence: string;
}

export interface ScamDetectionResult {
  isScam: boolean;
  hasCriticalViolation: boolean;
  riskSignals: string[];
  signals: ScamSignal[];
}

export class ScamDetector {
  /**
   * Analyzes job title, description, and client profile for scam indicators.
   */
  static analyze(jobDescription?: string, jobTitle?: string, budget?: number): ScamDetectionResult {
    const signals: ScamSignal[] = [];
    const text = `${jobTitle || ''}\n${jobDescription || ''}`;
    const lower = text.toLowerCase();

    if (!text.trim()) {
      return {
        isScam: false,
        hasCriticalViolation: false,
        riskSignals: [],
        signals: []
      };
    }

    // 1. Off-Platform Communication
    // Telegram
    if (hasNonNegatedMatch(text, /\b(?:telegram|tg\b|t\.me\/)/i) || (text.includes('@') && hasNonNegatedMatch(text, /telegram|message me at/i))) {
      signals.push({
        category: 'OFF_PLATFORM_COMMUNICATION',
        severity: 'CRITICAL',
        signal: 'Red Flag: Client requests off-platform communication (Telegram/WhatsApp).',
        evidence: 'Job references Telegram contact handle or link.',
      });
    }

    // WhatsApp
    if (hasNonNegatedMatch(text, /\b(?:whatsapp|wa\.me\/)/i) || (/\b\+?[0-9]{10,14}\b/.test(text) && hasNonNegatedMatch(text, /whatsapp/i))) {
      signals.push({
        category: 'OFF_PLATFORM_COMMUNICATION',
        severity: 'CRITICAL',
        signal: 'Red Flag: Client requests off-platform communication (Telegram/WhatsApp).',
        evidence: 'Job references WhatsApp contact or phone number.',
      });
    }

    // Skype, Discord, Signal, Google Hangouts / Google Chat
    if (hasNonNegatedMatch(lower, /\b(?:signal messenger|google hangouts|google chat)\b/i) || 
        (hasNonNegatedMatch(lower, /\b(?:contact me on skype|message on discord|ping discord)\b/i))) {
      signals.push({
        category: 'OFF_PLATFORM_COMMUNICATION',
        severity: 'HIGH',
        signal: 'Platform Violation: Client requests external contact channels before contract.',
        evidence: 'Job asks to communicate outside platform via Skype/Discord/Signal/Hangouts.',
      });
    }

    // Generic off-platform contact
    if (hasNonNegatedMatch(lower, /\b(?:contact me outside|message me directly at|reach me outside the platform|interview outside of upwork)\b/i)) {
      signals.push({
        category: 'OFF_PLATFORM_COMMUNICATION',
        severity: 'CRITICAL',
        signal: 'Platform Violation: Explicit request to communicate outside the platform.',
        evidence: 'Job asks for direct off-platform contact prior to hiring.',
      });
    }

    // 2. Off-Platform Payment Requests
    if (hasNonNegatedMatch(lower, /\b(?:pay.*outside.*(?:platform|upwork|site)|direct.*wire transfer|pay.*via.*(?:paypal|zelle|venmo|cashapp|western union|crypto wallet|bank transfer instead))\b/i)) {
      signals.push({
        category: 'OFF_PLATFORM_PAYMENT',
        severity: 'CRITICAL',
        signal: 'Severe Violation: Client requests off-platform payment (bypassing escrow protection).',
        evidence: 'Job text explicitly mentions payment via PayPal/Zelle/Wire/Venmo outside platform.',
      });
    }

    // 3. Advance-Fee & Check Cashing Scams
    if (hasNonNegatedMatch(lower, /\b(?:cashier'?s?\s*check|paper\s*check|deposit.*check|send.*check.*(?:equipment|funds|office|software)|funds\s*will\s*be\s*provided\s*via\s*check)\b/i)) {
      signals.push({
        category: 'ADVANCE_FEE_OR_CHECK_FRAUD',
        severity: 'CRITICAL',
        signal: 'Severe Scam Warning: Job mentions check deposit or equipment purchasing through checks.',
        evidence: 'Classic check fraud pattern detected (advance check cashing for home office/equipment).',
      });
    }

    // Fake equipment vendor / supplier purchase
    if (hasNonNegatedMatch(lower, /\b(?:approved\s*vendor|our\s*vendor|certified\s*supplier|buy\s*(?:equipment|software|laptop)\s*from\s*(?:our|approved)\s*(?:supplier|vendor))\b/i) && 
        hasNonNegatedMatch(lower, /\b(?:check|reimburse|reimbursement|funds|allowance)\b/i)) {
      signals.push({
        category: 'ADVANCE_FEE_OR_CHECK_FRAUD',
        severity: 'CRITICAL',
        signal: 'Severe Scam Warning: Requirement to purchase equipment/software from specific vendor.',
        evidence: 'Equipment supplier purchasing fraud detected.',
      });
    }

    // 4. Application / Verification / Background Check Fees
    if (hasNonNegatedMatch(lower, /\b(?:verification\s*fee|registration\s*fee|training\s*fee|background\s*check\s*fee|pay\s*(?:a\s*)?\$?[\d,]+\s*(?:registration|training|verification|application)?\s*fee|security\s*deposit|pay.*(?:fee|deposit).*before.*(?:interview|start|job|hire)|refundable\s*deposit)\b/i)) {
      signals.push({
        category: 'APPLICATION_OR_VERIFICATION_FEE',
        severity: 'CRITICAL',
        signal: 'Severe Scam Warning: Job requires upfront payment, verification fee, or security deposit.',
        evidence: 'Upfront fee requested from freelancer prior to commencing contract.',
      });
    }

    // 5. Credential Harvesting & Security Extraction
    if (hasNonNegatedMatch(lower, /\b(?:send.*(?:ssh\s*key|aws\s*root|private\s*key|login\s*credentials|passwords?|seed\s*phrase|passport|bank\s*login|id\s*card\s*(?:front|back|photo))|harvest.*credential|webhook.*ingest.*credential)\b/i)) {
      signals.push({
        category: 'CREDENTIAL_HARVESTING',
        severity: 'CRITICAL',
        signal: 'Security Threat: Client requests sensitive system credentials, SSH keys, or private keys.',
        evidence: 'Credential harvesting or account takeover payload detected.',
      });
    }

    // 5b. Gift-card / money-mule scams
    if (hasNonNegatedMatch(lower, /\b(?:buy|purchase)\s+gift\s*cards?\b|\bgift\s*card\s*codes?\b|\breimburse\s+double\b/i)) {
      signals.push({
        category: 'ADVANCE_FEE_OR_CHECK_FRAUD',
        severity: 'CRITICAL',
        signal: 'Severe Scam Warning: Job asks you to buy gift cards or send gift-card codes.',
        evidence: 'Gift-card purchasing/reimbursement fraud pattern detected.',
      });
    }

    // 6. Exploitative Unpaid Work
    if (hasNonNegatedMatch(lower, /\b(?:unpaid\s*(?:trial|sample|test|task|internship)|free\s*(?:sample|trial|test\s*task|work)|complete\s*this\s*test\s*(?:without\s*pay|unpaid)|spec\s*work\s*required|work\s*for\s*free\s*first)\b/i)) {
      signals.push({
        category: 'EXPLOITATIVE_UNPAID_WORK',
        severity: 'HIGH',
        signal: 'Exploitative Scope: Client asks for unpaid sample work or unpaid trial prior to hiring.',
        evidence: 'Explicit request for free labor/speculative test work without compensation.',
      });
    }

    // 7. Unrealistic Compensation Anomaly (e.g. $10,000 for simple copying/typing)
    const isTrivialTask = hasNonNegatedMatch(lower, /\b(?:copy.*paste|simple\s*typing|type\s*word\s*documents?|retype\s*pages?|basic\s*data\s*entry|re-type\s*scanned)\b/i);
    if (isTrivialTask && budget && budget >= 2500) {
      signals.push({
        category: 'UNREALISTIC_COMPENSATION',
        severity: 'HIGH',
        signal: `Suspicious Compensation Anomaly: Stated budget of $${budget} is suspiciously inflated for trivial manual typing/copying.`,
        evidence: 'Disproportionate compensation for basic manual task (common phishing/lure indicator).',
      });
    }

    // 7b. Too-good-to-be-true: no experience + guaranteed high pay
    if (hasNonNegatedMatch(lower, /\bno\s+experience\s+(?:needed|required)\b/i) &&
        hasNonNegatedMatch(lower, /\bguaranteed\b/i) &&
        /\$\s?[\d,]{4,}/.test(lower)) {
      signals.push({
        category: 'UNREALISTIC_COMPENSATION',
        severity: 'HIGH',
        signal: 'Suspicious Compensation Anomaly: Guaranteed high pay with no experience required.',
        evidence: 'Too-good-to-be-true compensation lure detected.',
      });
    }

    const isScam = signals.length > 0;
    const hasCriticalViolation = signals.some(s => s.severity === 'CRITICAL');
    const riskSignals = signals.map(s => s.signal);

    return {
      isScam,
      hasCriticalViolation,
      riskSignals,
      signals,
    };
  }
}
