import { test, expect } from '@playwright/test';

test.describe('OmniBid V2 Comprehensive Browser E2E Test Suite', () => {

  // --------------------------------------------------------------------------
  // 1. Landing Page & Unauthenticated Navigation
  // --------------------------------------------------------------------------
  test('1. Landing page renders with core value proposition and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/OmniBid/i);

    // Verify header branding
    const brand = page.locator('header').first();
    await expect(brand).toBeVisible();

    // Verify call to actions exist
    const cta = page.getByRole('link', { name: /Analyzer|Get Started|Analyze/i }).first();
    await expect(cta).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/01-landing-page.png', fullPage: true });
  });

  // --------------------------------------------------------------------------
  // 2. Unauthenticated Route Protection
  // --------------------------------------------------------------------------
  test('2. Unauthenticated visitor cannot view private dashboard command center', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Unauthenticated visitor must see sign-in prompt or auth required banner
    const authPrompt = page.locator('text=Authentication Required');
    const signInButton = page.locator('text=Sign In');
    
    await expect(authPrompt.or(signInButton).first()).toBeVisible();
    await page.screenshot({ path: 'e2e/screenshots/02-unauth-dashboard-gate.png' });
  });

  // --------------------------------------------------------------------------
  // 3. Public Demo Trace Inspection
  // --------------------------------------------------------------------------
  test('3. Visitor can inspect public demo trace with complete pipeline audit trail', async ({ page }) => {
    await page.goto('/traces/demo');
    await expect(page.locator('h1, h2, h3').filter({ hasText: /Trace|Senior Next.js/i }).first()).toBeVisible();

    // Verify pipeline runs audit trail is visible
    await expect(page.locator('text=JOB_INGESTION').or(page.locator('text=Parsed job description')).first()).toBeVisible();

    // Verify decision recommendation is displayed
    await expect(page.locator('text=APPLY').first()).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/03-demo-trace-overview.png' });
  });

  // --------------------------------------------------------------------------
  // 4. Proposal Review Editor & Human Approval Invariant
  // --------------------------------------------------------------------------
  test('4. Proposal Review Editor: manual editing, saving, and human approval flow', async ({ page, context }) => {
    await context.addCookies([
      { name: 'test_user_id', value: 'user_test_alpha_123', domain: 'localhost', path: '/' }
    ]);
    await page.goto('/traces/demo');
    
    // Locate the ProposalReviewEditor
    const editorHeader = page.locator('text=Client Bidding Proposal & Human Review');
    await expect(editorHeader).toBeVisible();

    // Verify initial status is Draft
    const draftBadge = page.locator('text=Draft (Review Required)');
    await expect(draftBadge).toBeVisible();

    // Locate proposal textarea
    const textarea = page.locator('textarea').first();
    await expect(textarea).toBeVisible();

    // Perform manual editing
    const customEdit = '\n\n[Human Edit Note: Adding tailored architecture specifics for Next.js 15 App Router streaming.]';
    await textarea.type(customEdit, { delay: 5 });

    // Save Draft
    const saveButton = page.getByRole('button', { name: /Save Draft/i });
    await saveButton.click();

    // Feedback message appears
    await expect(
      page.locator('text=saved successfully')
        .or(page.locator('text=Draft saved'))
        .or(page.locator('text=Demo proposal updated locally'))
        .first()
    ).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'e2e/screenshots/04-proposal-edited-draft.png' });

    // Explicit Human Approval
    const approveButton = page.getByRole('button', { name: /Approve Proposal/i });
    await expect(approveButton).toBeVisible();
    await approveButton.click();

    // Status transitions to Human Approved
    await expect(
      page.locator('text=Human Approved')
        .or(page.locator('text=✓ Human Approved'))
        .first()
    ).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'e2e/screenshots/05-proposal-human-approved.png' });

    // Mark as Submitted
    const submitButton = page.getByRole('button', { name: /Mark as Submitted/i });
    await expect(submitButton).toBeVisible();
  });

  // --------------------------------------------------------------------------
  // 5. Manual Job Analyzer Workflow
  // --------------------------------------------------------------------------
  test('5. Manual Job Analyzer allows loading presets and inspecting evaluation tabs', async ({ page }) => {
    await page.goto('/analyzer');

    // Preset cards exist
    const preset = page.locator('button, div').filter({ hasText: /AI & Next.js Systems Engineer/i }).first();
    await expect(preset).toBeVisible();
    await preset.click();

    // Verify description populated
    const descInput = page.locator('textarea').first();
    const value = await descInput.inputValue();
    expect(value.length).toBeGreaterThan(20);

    // Verify tabs exist
    const decisionTab = page.getByRole('button', { name: /Decision/i }).first();
    await expect(decisionTab).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/06-analyzer-preset-loaded.png' });
  });

  // --------------------------------------------------------------------------
  // 6. Safe 404 & Multi-Tenant IDOR Protection
  // --------------------------------------------------------------------------
  test('6. Non-existent or cross-tenant private trace returns safe 404 without leaking data', async ({ page, context }) => {
    // Authenticate as User A
    await context.addCookies([
      { name: 'test_user_id', value: 'user_test_alpha_123', domain: 'localhost', path: '/' }
    ]);

    // Attempt to access non-existent or User B trace
    await page.goto('/traces/trace-private-user-b-uuid');

    // Page must show "Trace Not Found"
    await expect(page.locator('text=Trace Not Found')).toBeVisible();
    await expect(page.locator('text=does not exist, has been archived, or you do not have permission')).toBeVisible();

    await page.screenshot({ path: 'e2e/screenshots/07-cross-tenant-404.png' });
  });
});
