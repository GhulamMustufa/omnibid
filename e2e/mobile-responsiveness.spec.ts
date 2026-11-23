import { test, expect } from '@playwright/test';

test.describe('Mobile Responsiveness & Viewport Audit', () => {
  // Use mobile viewport (390 x 844, standard iPhone 12/13/14)
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test('1. Landing page renders cleanly with zero horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // Verify header exists
    const header = page.locator('header').first();
    await expect(header).toBeVisible();

    // Verify no horizontal overflow
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    // Verify mobile navigation hamburger exists and opens
    const menuToggle = page.locator('button[aria-label="Toggle menu"]').first();
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();

    // Verify menu items visible in mobile drawer
    const analyzerLink = page.getByRole('link', { name: /Analyzer/i }).first();
    await expect(analyzerLink).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/mobile-01-landing-open-menu.png' });
  });

  test('2. Manual Job Analyzer is fully responsive on mobile screen', async ({ page }) => {
    await page.goto('/analyzer');
    await page.waitForLoadState('domcontentloaded');

    // Verify zero horizontal scroll
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    // Verify preset buttons exist and fit
    const preset = page.locator('button').filter({ hasText: /AI & Next.js Systems Engineer/i }).first();
    await expect(preset).toBeVisible();
    await preset.click();

    // Verify textarea populated
    const textarea = page.locator('textarea').first();
    await expect(textarea).toBeVisible();
    const val = await textarea.inputValue();
    expect(val.length).toBeGreaterThan(20);

    // Click Triage button
    const triageBtn = page.getByRole('button', { name: /Triage Opportunity/i });
    await expect(triageBtn).toBeVisible();
    await triageBtn.click();

    // Wait for demo triage decision card to render
    const decisionCard = page.locator('text=APPLY').first();
    await expect(decisionCard).toBeVisible({ timeout: 10000 });

    // Verify again that result layout causes no horizontal scroll
    const resultScroll = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(resultScroll.scrollWidth).toBeLessThanOrEqual(resultScroll.clientWidth + 1);

    await page.screenshot({ path: 'e2e/screenshots/mobile-02-analyzer-result.png', fullPage: true });
  });

  test('3. Public Demo Trace & Proposal Review Editor layout fits mobile viewport', async ({ page }) => {
    await page.goto('/traces/demo');
    await page.waitForLoadState('domcontentloaded');

    // Verify zero horizontal scroll
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    // Verify action buttons fit cleanly
    const copyButton = page.getByRole('button', { name: /Copy Text/i });
    await expect(copyButton).toBeVisible();

    const saveDraftBtn = page.getByRole('button', { name: /Save Draft/i });
    await expect(saveDraftBtn).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/mobile-03-trace-proposal-editor.png' });
  });

  test('4. AI Benchmark dashboard table and filters wrap smoothly on mobile', async ({ page }) => {
    await page.goto('/evals');
    await page.waitForLoadState('domcontentloaded');

    // Verify zero page horizontal overflow (the table container itself scrolls horizontally, page does not)
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    // Verify category filter pill is clickable
    const filterPill = page.locator('button').filter({ hasText: /All Cases/i }).first();
    await expect(filterPill).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/mobile-04-evals-dashboard.png' });
  });

  test('5. Pricing section renders with monthly/annual toggle and Polar modal', async ({ page }) => {
    await page.goto('/#pricing');
    await page.waitForLoadState('domcontentloaded');

    // Verify pricing section is visible
    const pricingHeading = page.locator('text=Invest in winning proposals').first();
    await expect(pricingHeading).toBeVisible();

    // Verify plans are visible
    await expect(page.locator('text=Freelancer Pro').first()).toBeVisible();
    await expect(page.locator('text=Agency & Studio').first()).toBeVisible();

    // Verify annual toggle works
    const annualBtn = page.locator('button').filter({ hasText: /Annual Billing/i }).first();
    await annualBtn.click();
    await expect(page.locator('text=$15').first()).toBeVisible();

    // Click Get Freelancer Pro to open Polar modal
    const getProBtn = page.locator('button').filter({ hasText: /Get Freelancer Pro/i }).first();
    await getProBtn.click();

    // Verify Polar modal is open
    const polarModal = page.locator('text=Powered by Polar.sh').first();
    await expect(polarModal).toBeVisible();

    // Verify no horizontal overflow with modal open
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    await page.screenshot({ path: 'e2e/screenshots/mobile-05-polar-pricing-modal.png' });
  });
});
