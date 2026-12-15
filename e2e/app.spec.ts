import { expect, test, type Page } from '@playwright/test';

async function ready(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('.loading[hidden]').waitFor({ state: 'attached', timeout: 45_000 });
}

test.describe('Pianoforte', () => {
  test('loads the grand action and shows live readings', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await ready(page);
    await expect(page.locator('.sidebar h2').first()).toContainText(/Steinway/);
    await expect(page.locator('.hud dd').nth(1)).toContainText(/4[6-9][.,]\d\d mm/);
    expect(errors).toEqual([]);
  });

  test('playing a key produces a strike', async ({ page }) => {
    await ready(page);
    await page.locator('.keyboard .white').nth(2).click();
    await expect(page.locator('.hud .strike')).toBeVisible({ timeout: 10_000 });
  });

  test('selecting a part opens its card with regulation controls', async ({ page }) => {
    await ready(page);
    await page.getByRole('button', { name: /Let-off button|Bouton d’échappement/ }).first().click();
    await expect(page.locator('.sidebar h2')).toContainText(/Let-off button|Bouton d’échappement/);
    // The card carries a side-view drawing with the part picked out.
    await expect(page.locator('.part-drawing svg .pd-on').first()).toBeVisible();
    // Values are shown as the adjustment from factory regulation (let-off factory: -2.055 mm).
    await expect(page.locator('.reg-value').first()).toContainText(/^0[.,]00 mm$/);
    await page.locator('.reg input[type=range]').first().fill('-1.55');
    await expect(page.locator('.reg-value').first()).toContainText(/\+0[.,]5\d mm/);
  });

  test('switches to the upright action', async ({ page }) => {
    await ready(page);
    await page.locator('.topbar .seg.big button').nth(1).click();
    await expect(page.locator('.sidebar h2').first()).toContainText(/Yamaha U1/);
    await page.locator('.loading[hidden]').waitFor({ state: 'attached', timeout: 45_000 });
  });

  test('opens a guided lesson and steps through it', async ({ page }) => {
    await ready(page);
    await page.locator('.topbar .seg').nth(1).locator('button').nth(1).click();
    await page.locator('.lesson-list button').first().click();
    await expect(page.locator('.sidebar .eyebrow')).toContainText(/1 \/ 6/);
    await page.getByRole('button', { name: /Next|Suivant/ }).click();
    await expect(page.locator('.sidebar .eyebrow')).toContainText(/2 \/ 6/);
  });

  test('shows the whole opened piano and an enlarged view', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await ready(page);
    await page.getByRole('button', { name: /Whole piano|Piano entier/ }).click();
    await page.getByRole('button', { name: /Enlarge view|Agrandir la vue/ }).click();
    await expect(page.locator('.sidebar')).toBeHidden();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/screens/whole-piano.png' });
    expect(errors).toEqual([]);
  });

  for (const width of [1024, 1440, 1920]) {
    test(`screenshot at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: Math.round(width * 0.62) });
      await ready(page);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `test-results/screens/app-${width}.png` });
    });
  }
});
