import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ScamDetector } from '../src/lib/scamDetector';
import { ClientIntelligenceAgent } from '../src/ai/agents/ClientIntelligenceAgent';
import { AgentExecutor } from '../src/ai/agent';

describe('Phase 3 Scam & Risk Detection Engine', () => {

  describe('1. Platform Violations & Off-Platform Communication', () => {
    it('Detects Telegram contact handle and t.me link', () => {
      const res = ScamDetector.analyze('Contact me directly on Telegram @recruiter_fast or t.me/recruiter');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('telegram')));
    });

    it('Detects WhatsApp contact number and link', () => {
      const res = ScamDetector.analyze('Please ping me on WhatsApp at +14155552671 to arrange an interview');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('whatsapp')));
    });

    it('Detects requests to pay outside the platform via Wire / PayPal / Zelle', () => {
      const res = ScamDetector.analyze('We prefer to pay outside the platform via direct wire transfer to avoid fees');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('outside the platform') || s.toLowerCase().includes('off-platform')));
    });
  });

  describe('2. Advance Fee & Check Cashing Fraud', () => {
    it('Detects cashier check deposit for home office equipment', () => {
      const res = ScamDetector.analyze('We will mail you a cashier check to deposit and buy equipment from our approved vendor');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('check')));
    });

    it('Detects fake verification / application / background check fee', () => {
      const res = ScamDetector.analyze('All applicants must pay a refundable verification fee of $100 before receiving project files');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('verification fee') || s.toLowerCase().includes('upfront')));
    });
  });

  describe('3. Exploitative Scope & Unpaid Work', () => {
    it('Detects unpaid trial task requests', () => {
      const res = ScamDetector.analyze('You must complete this unpaid trial project to prove your technical ability before hire');
      assert.strictEqual(res.isScam, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('unpaid') || s.toLowerCase().includes('free')));
    });
  });

  describe('4. Suspicious Compensation Anomaly', () => {
    it('Flags $10,000 budget for simple copy-paste or typing', () => {
      const res = ScamDetector.analyze(
        'Simple typing task copying text from PDF into Word documents',
        'Data Entry Specialist Needed',
        10000
      );
      assert.strictEqual(res.isScam, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('suspicious compensation anomaly')));
    });
  });

  describe('5. Credential Harvesting / Security Threats', () => {
    it('Flags requests for SSH keys or AWS root credentials', () => {
      const res = ScamDetector.analyze('Send your AWS root credentials and SSH keys to our onboarding webhook');
      assert.strictEqual(res.isScam, true);
      assert.strictEqual(res.hasCriticalViolation, true);
      assert.ok(res.riskSignals.some(s => s.toLowerCase().includes('credential')));
    });
  });

  describe('6. Client History Invariant (Missing Info != Scam)', () => {
    it('Clean job description with zero client history produces NO scam signals and preserves UNKNOWN', async () => {
      const cleanDesc = 'Looking for a Senior Next.js engineer to build a dashboard using TypeScript and Tailwind CSS. We have clear Figma specs and defined milestones.';
      
      const scamRes = ScamDetector.analyze(cleanDesc, 'Next.js Engineer Needed', 5000);
      assert.strictEqual(scamRes.isScam, false, 'Clean job must not be flagged as a scam');
      assert.strictEqual(scamRes.riskSignals.length, 0);

      // Verify through ClientIntelligenceAgent
      const executor = new AgentExecutor();
      const agent = new ClientIntelligenceAgent(executor);
      const analysis = await agent.analyze({ totalSpend: 0, hires: 0, feedbackScore: 0 }, cleanDesc);

      assert.strictEqual(analysis.quality, 'UNKNOWN', 'Client quality must be UNKNOWN, not LOW');
      assert.strictEqual(analysis.riskSignals.length, 0, 'Risk signals must be empty for clean new clients');
      assert.strictEqual(analysis.isVerified, false);
    });
  });

});
