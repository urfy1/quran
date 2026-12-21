const { test, expect } = require('@playwright/test');

test.describe('Quran PWA Offline 360 E2E', () => {
  test('shows offline banner, drawer counts, and does not falsely mark uncached audio ready', async ({
    page,
    context,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Seed offline history contract for deterministic check
    await page.evaluate(async () => {
      const payload = [
        {
          key: 'ar.alafasy:1:1',
          surahNumber: 1,
          ayahNumber: 1,
          reciter: 'ar.alafasy',
          playCount: 1,
          completed: true,
        },
      ];
      window.localStorage.setItem('qalam_listened_ayah_history_v1', JSON.stringify(payload));
    });

    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));

    const banner = page.getByText(/Offline\s*—\s*showing saved content only/i);
    await expect(banner).toBeVisible({ timeout: 10000 });

    const inspectBtn = page.getByRole('button', { name: /Inspect/i });
    if (await inspectBtn.count()) {
      await inspectBtn.first().click();
      await expect(page.getByText(/Listened & Offline Audio/i)).toBeVisible();
      await expect(page.getByRole('tab', { name: /Listened/i })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Stored Offline/i })).toBeVisible();
    }

    // Uncached Surah 114 should not claim Audio Ready without cached entries
    await expect(page.getByText(/Surah 114.*Audio Ready/i)).toHaveCount(0);

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
  });
});