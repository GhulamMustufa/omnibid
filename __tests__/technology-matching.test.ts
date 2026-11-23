import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  matchesTechnologyTag, 
  matchesTechnologyText, 
  checkExcludedTechnologyViolation 
} from '../src/lib/technologyMatcher';

describe('Phase 3 Technology Matching & Boundary Protection', () => {

  describe('1. Negative Regression Tests (False Positive Prevention)', () => {
    it('Excluded C does NOT match CSS or CI/CD in discrete tags', () => {
      assert.strictEqual(matchesTechnologyTag('CSS', 'C'), false, 'CSS must not match C');
      assert.strictEqual(matchesTechnologyTag('Tailwind CSS', 'C'), false, 'Tailwind CSS must not match C');
      assert.strictEqual(matchesTechnologyTag('CI/CD', 'C'), false, 'CI/CD must not match C');
      assert.strictEqual(matchesTechnologyTag('GitHub Actions CI/CD', 'C'), false, 'GitHub Actions CI/CD must not match C');
      assert.strictEqual(matchesTechnologyTag('C++', 'C'), false, 'C++ must not match C');
      assert.strictEqual(matchesTechnologyTag('C#', 'C'), false, 'C# must not match C');
      assert.strictEqual(matchesTechnologyTag('Objective-C', 'C'), false, 'Objective-C must not match C');
    });

    it('Excluded C does NOT match CSS or CI/CD in freeform text', () => {
      const text1 = 'We need a senior frontend engineer with deep expertise in CSS, Tailwind, and CI/CD pipelines.';
      assert.strictEqual(matchesTechnologyText(text1, 'C'), false, 'Text with CSS and CI/CD must not match C');

      const text2 = 'Looking for someone to configure our CI/CD workflows and fix responsive CSS bugs.';
      assert.strictEqual(matchesTechnologyText(text2, 'C'), false, 'CI/CD text must not match C');

      const text3 = 'High performance React web app with automated CI/CD.';
      assert.strictEqual(matchesTechnologyText(text3, 'C'), false, 'React with CI/CD must not match C');
    });

    it('Excluded Go does NOT match Django, MongoDB, or Google in discrete tags', () => {
      assert.strictEqual(matchesTechnologyTag('Django', 'Go'), false, 'Django must not match Go');
      assert.strictEqual(matchesTechnologyTag('Django REST Framework', 'Go'), false, 'Django REST must not match Go');
      assert.strictEqual(matchesTechnologyTag('MongoDB', 'Go'), false, 'MongoDB must not match Go');
      assert.strictEqual(matchesTechnologyTag('Algolia', 'Go'), false, 'Algolia must not match Go');
    });

    it('Excluded Go does NOT match Django or MongoDB in freeform text', () => {
      const text = 'Full-stack application built with React on frontend, Django on backend, and MongoDB database.';
      assert.strictEqual(matchesTechnologyText(text, 'Go'), false, 'Django & MongoDB text must not match Go');

      const conversationalText = 'We want to go live next month with our new marketing website.';
      assert.strictEqual(matchesTechnologyText(conversationalText, 'Go'), false, '"go live" phrase must not match Go');
    });

    it('Excluded Java does NOT match JavaScript or TypeScript', () => {
      assert.strictEqual(matchesTechnologyTag('JavaScript', 'Java'), false, 'JavaScript tag must not match Java');
      assert.strictEqual(matchesTechnologyTag('TypeScript', 'Java'), false, 'TypeScript tag must not match Java');
      
      const text = 'Modern full-stack JavaScript and TypeScript application with Node.js.';
      assert.strictEqual(matchesTechnologyText(text, 'Java'), false, 'JavaScript text must not match Java');
    });

    it('Excluded Ruby does NOT match Rust or React', () => {
      assert.strictEqual(matchesTechnologyTag('Rust', 'Ruby'), false, 'Rust tag must not match Ruby');
      assert.strictEqual(matchesTechnologyTag('React', 'Ruby'), false, 'React tag must not match Ruby');

      const text = 'Building high-performance microservices in Rust with a React frontend.';
      assert.strictEqual(matchesTechnologyText(text, 'Ruby'), false, 'Rust & React text must not match Ruby');
    });

    it('Excluded Rust does NOT match trust or crust in text', () => {
      const text = 'We need a developer to join our Trust & Safety engineering team.';
      assert.strictEqual(matchesTechnologyText(text, 'Rust'), false, '"Trust" must not match Rust');
    });
  });

  describe('2. Positive Regression Tests (Genuine Technology Detection)', () => {
    it('Excluded C correctly matches pure C, ANSI C, and Embedded C', () => {
      assert.strictEqual(matchesTechnologyTag('C', 'C'), true);
      assert.strictEqual(matchesTechnologyTag('ANSI C', 'C'), true);
      assert.strictEqual(matchesTechnologyTag('Embedded C', 'C'), true);
      assert.strictEqual(matchesTechnologyTag('C Programming', 'C'), true);

      const text = 'Developing custom firmware in Embedded C for IoT microcontrollers.';
      assert.strictEqual(matchesTechnologyText(text, 'C'), true);
    });

    it('Excluded Go correctly matches Go and Golang', () => {
      assert.strictEqual(matchesTechnologyTag('Go', 'Go'), true);
      assert.strictEqual(matchesTechnologyTag('Golang', 'Go'), true);

      const text = 'Looking for a Go backend engineer to build gRPC microservices in Golang.';
      assert.strictEqual(matchesTechnologyText(text, 'Go'), true);
    });

    it('Excluded PHP correctly matches PHP, Laravel, WordPress, and WooCommerce', () => {
      assert.strictEqual(matchesTechnologyTag('PHP', 'PHP'), true);
      assert.strictEqual(matchesTechnologyTag('Laravel', 'PHP'), true);
      assert.strictEqual(matchesTechnologyTag('WordPress', 'PHP'), true);
      assert.strictEqual(matchesTechnologyTag('WooCommerce', 'PHP'), true);

      const text = 'Maintain legacy Laravel backend and update WordPress plugins.';
      assert.strictEqual(matchesTechnologyText(text, 'PHP'), true);
    });

    it('Excluded Web3 correctly matches Web3, Solana, Solidity, and Smart Contracts', () => {
      assert.strictEqual(matchesTechnologyTag('Web3', 'Web3'), true);
      assert.strictEqual(matchesTechnologyTag('Solana', 'Web3'), true);
      assert.strictEqual(matchesTechnologyTag('Solidity', 'Web3'), true);
      assert.strictEqual(matchesTechnologyTag('Smart Contracts', 'Web3'), true);

      const text = 'Minting NFT tokens using Solana smart contracts and Web3 wallet adapters.';
      assert.strictEqual(matchesTechnologyText(text, 'Web3'), true);
    });
  });

  describe('3. Comprehensive Job Violation Check', () => {
    it('Passes clean job posting with CSS and CI/CD when C is excluded', () => {
      const result = checkExcludedTechnologyViolation(
        ['Next.js', 'React', 'TypeScript', 'CSS', 'CI/CD'],
        'Build responsive dashboard with CSS modules and setup GitHub Actions CI/CD.',
        undefined,
        ['C', 'PHP', 'Ruby', 'Web3']
      );

      assert.strictEqual(result, null, 'Clean job must have no violations');
    });

    it('Catches job when genuine excluded technology is required', () => {
      const result = checkExcludedTechnologyViolation(
        ['Next.js', 'WordPress', 'TypeScript'],
        'Headless Next.js site powered by WordPress backend.',
        undefined,
        ['WordPress', 'PHP']
      );

      assert.ok(result !== null);
      assert.strictEqual(result?.violated, true);
      assert.strictEqual(result?.technology, 'WordPress');
    });
  });

});
