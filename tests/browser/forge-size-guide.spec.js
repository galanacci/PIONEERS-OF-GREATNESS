import { test, expect } from '@playwright/test';

test('jacket guide opens in enquiry without losing size or colour, with one scroll surface', async ({ page }, info) => {
    test.setTimeout(60000);
    if (info.project.name === 'mobile') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products/forge-denim-jacket/?colourway=camo&payment-test=forge');
    await page.getByRole('button', { name: 'Made-to-order enquiry', exact: true }).click();
    const guide = page.locator('[data-collections-panel="enquiry"] .collections-size-guide');
    const toggle = guide.locator('summary');
    await expect(guide).toBeVisible();
    await expect(guide).not.toHaveAttribute('open');
    await page.getByRole('button', { name: 'Select size M', exact: true }).click();
    if (info.project.name === 'mobile') await toggle.tap();
    else { await toggle.focus(); await page.keyboard.press('Enter'); }
    await expect(guide).toHaveAttribute('open');
    await expect(guide.locator('tbody tr').nth(0)).toHaveText('Front Length56.258.761.263.7');
    await expect(guide.locator('tbody tr').nth(1)).toHaveText('Chest Width56.159.162.165.1');
    await expect.poll(() => guide.locator('img').evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    expect(await guide.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    expect(await guide.evaluate(node => getComputedStyle(node).overflowY)).toBe('visible');
    await guide.locator('table').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('size-guide.png') });
    await page.getByRole('button', { name: 'CONTINUE TO DELIVERY ADDRESS', exact: true }).click();
    await page.getByRole('button', { name: 'BACK', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Select size M', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('COLOURWAY', { exact: true })).toHaveValue('camo');
    await expect(guide).toHaveAttribute('open');
    await toggle.click();
    await expect(guide.locator('table')).not.toBeVisible();
});

test('vest enquiry does not inherit unverified jacket measurements', async ({ page }) => {
    await page.goto('/products/forge-denim-vest/?payment-test=forge');
    await page.getByRole('button', { name: 'Made-to-order enquiry', exact: true }).click();
    await expect(page.locator('[data-collections-panel="enquiry"] .collections-size-guide')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Help me choose a size', exact: true })).toBeVisible();
});
