import { expect, test } from '@playwright/test';

for (const failure of ['webgl', 'model', 'module']) {
    test(`View FORGE remains accessible when the ${failure} cannot load`, async ({ page }, testInfo) => {
        test.setTimeout(60000);
        const errors = []; page.on('pageerror', (error) => errors.push(error.message));
        if (failure === 'webgl') await page.addInitScript(() => {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
                return original.call(this, type, ...args);
            };
        });
        if (failure === 'model') await page.route('**/src/collections/models/*.glb*', (route) => route.abort());
        if (failure === 'module') await page.route('**/js/rooms/collections-scene.js*', (route) => route.abort());
        await page.goto('/?preview=collections');
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
        await page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true }).click();
        const card = page.getByRole('button', { name: 'View FORGE DENIM JACKET', exact: true });
        await expect(card).toBeVisible({ timeout: 20000 });
        await expect(page.locator('#collections-stage')).toHaveAttribute('aria-busy', 'false');
        await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 30000 });
        await page.screenshot({ path: testInfo.outputPath(`forge-${failure}-fallback.png`) });
        if (testInfo.project.name === 'mobile') await card.tap(); else await card.press('Enter');
        await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM JACKET');
        await expect(page.locator('.collections-product-photo')).toHaveCount(5);
        await page.getByRole('button', { name: 'Made-to-order enquiry', exact: true }).click();
        await expect(page.locator('.collections-order-intro')).toContainText('Monzo payment link');
        await page.getByRole('button', { name: 'Select size M', exact: true }).click();
        await page.getByRole('button', { name: 'CONTINUE TO DELIVERY ADDRESS', exact: true }).click();
        await page.getByLabel('DELIVERY COUNTRY', { exact: true }).selectOption('FR');
        await expect(page.locator('.collections-order-breakdown:visible')).toContainText('£195.00 GBP');
        expect(errors).toEqual([]);
    });
}

test('losing the WebGL context exposes the product card', async ({ page }) => {
    await page.goto('/?preview=collections');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true }).click();
    await expect(page.locator('#collections-stage')).toHaveClass(/is-ready/, { timeout: 20000 });
    const lost = await page.locator('#collections-canvas canvas').evaluate((canvas) => {
        const extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
        if (!extension) return false;
        extension.loseContext(); return true;
    });
    expect(lost).toBe(true);
    await expect(page.getByRole('button', { name: 'View FORGE DENIM JACKET', exact: true })).toBeVisible();
});

test('a stalled model request cannot trap the shopper in loading', async ({ page }) => {
    await page.clock.install();
    let pendingModel;
    await page.route('**/src/collections/models/*.glb*', (route) => { pendingModel = route; });
    await page.goto('/?preview=collections');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true }).click();
    await expect.poll(() => Boolean(pendingModel)).toBe(true);
    await page.clock.fastForward(13000);
    await expect(page.getByRole('button', { name: 'View FORGE DENIM JACKET', exact: true })).toBeVisible();
    await expect(page.locator('#collections-stage')).toHaveAttribute('aria-busy', 'false');
    await pendingModel.abort();
});
