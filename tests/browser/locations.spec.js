import { expect, test } from '@playwright/test';

// Read-only journeys: never deliver an enquiry or subscription during these checks.
test.beforeEach(async ({ page }) => {
    await page.route('https://script.google.com/**', route => route.abort());
    await page.route('**/*.glb', route => route.abort());
    await page.route('**/collections-scene.js', route => route.abort());
});

test('direct Journey links survive refresh; Back and Escape never open group scenery', async ({ page }) => {
    await page.goto('/#/founder/journey/greatness');
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('GREATNESS');
    await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
    await page.reload();
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('GREATNESS');
    await page.getByRole('button', { name: 'Back to Founder', exact: true }).click();
    await expect(page.locator('#founder-hub')).toBeVisible();
    await expect(page).toHaveURL(/#\/founder$/);
    await page.locator('[data-founder-section="journey"]').click();
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('ARCHITECTURE');
    await expect(page).toHaveURL(/#\/founder\/journey\/architecture$/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#founder-hub')).toBeVisible();
    await expect(page.locator('.journey-selector')).toHaveCount(0);
    await page.goBack();
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('ARCHITECTURE');
    await page.goBack();
    await expect(page.locator('#founder-hub')).toBeVisible();
    await page.goForward();
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('ARCHITECTURE');
});

test('Behind the Scenes permalink opens the exact entry and returns to archive', async ({ page }) => {
    await page.goto('/#/behind-the-scenes/18122434631318616');
    await expect(page.locator('#field-notes-room')).toHaveClass(/is-entry-open/);
    await expect(page.locator('.field-note-viewer-caption')).toContainText('LEANEST');
    await page.keyboard.press('Escape');
    await expect(page.locator('#field-notes-room')).not.toHaveClass(/is-entry-open/);
    await expect(page).toHaveURL(/#\/behind-the-scenes$/);
});

for (const [slug, title] of [['forge-denim-jacket', 'FORGE DENIM JACKET'], ['forge-denim-vest', 'FORGE DENIM VEST']]) {
    test(`${slug} public deep links preserve colour and support legacy preview links`, async ({ page, isMobile }) => {
        await page.goto(`/#/collections/${slug}/camo`);
        await expect(page.locator('#collections-product-title')).toHaveText(title);
        await expect(page.locator('.collections-product-image img').first()).toHaveAttribute('src', /camo-front/);
        await page.reload();
        await expect(page.locator('#collections-product-title')).toHaveText(title);
        await page.goto(`/?preview=collections#/collections/${slug}/camo`);
        await expect(page.locator('#collections-product-title')).toHaveText(title);
        await expect(page.locator('.collections-product-image img').first()).toHaveAttribute('src', /camo-front/);
        await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
        await page.reload();
        await expect(page.locator('#collections-product-title')).toHaveText(title);
        await page.getByRole('button', { name: 'Back to collection', exact: true }).click();
        await expect(page).toHaveURL(/#\/collections$/);
        const card = page.locator('.collections-fallback .collections-model-card').first();
        if (isMobile) await card.tap(); else await card.click();
        await expect(page.locator('#collections-product-sheet')).toHaveClass(/is-visible/);
        if (isMobile) {
            const outline = await card.evaluate(node => getComputedStyle(node).outlineStyle);
            expect(outline).toBe('none');
        }
    });
}

test('Video Journal links select the requested episode before scene loading', async ({ page }) => {
    await page.route('**/video-journal-scene.js', route => route.fulfill({
        contentType: 'text/javascript',
        body: `export function mountVideoJournalScene(host, hooks) {
            const scene = { loaded: true, attach() {}, detach() {}, reset() {}, async boot() {}, beginEntrance() {}, beginPlayback() {} };
            queueMicrotask(() => hooks.onReady()); return scene;
        }`
    }));
    await page.goto('/#/video-journal/XZ4CM-SnohY');
    await expect(page.locator('#documentary-crt-archive-toggle')).toHaveAttribute('aria-label', 'Episodes, current episode 112');
    await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
    await expect(page.locator('#documentary-crt-player iframe')).toHaveAttribute('src', /XZ4CM-SnohY/, { timeout: 15000 });
    await page.reload();
    await expect(page.locator('#documentary-crt-archive-toggle')).toHaveAttribute('aria-label', 'Episodes, current episode 112');
});

test('fresh homepage opens the poem and cross-room history restores the exact entry', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#founder-introduction')).toHaveClass(/is-open/);
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','hidden');
    await expect(page.locator('.world-room.is-open')).toHaveCount(0);
    await page.goto('/#/founder/journey/greatness');
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('GREATNESS');
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:open-room', { detail: { roomId: 'field-notes-room' } })));
    await expect(page).toHaveURL(/#\/behind-the-scenes$/);
    await page.goBack();
    await expect(page.locator('#founder-journey-entry-title')).toHaveText('GREATNESS');
    await expect(page.locator('#field-notes-room')).not.toHaveClass(/is-open/);
    await page.goForward();
    await expect(page.locator('#field-notes-room')).toHaveClass(/is-open/);
});

test('model focus uses a slight zoom without outlines for keyboard or touch', async ({ page }) => {
    await page.goto('/?preview=collections#/collections');
    // A previously cached stylesheet must not bring back the old focus box.
    await page.addStyleTag({ content: '.collections-room .collections-model-card:focus-visible { outline: 2px solid #9b70df !important; }' });
    const card = page.locator('.collections-fallback .collections-model-card').first();
    await expect(card).toBeVisible();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card).toHaveCSS('outline-style', 'none');
    await expect(card.locator('img')).toHaveCSS('transform', 'matrix(1.15, 0, 0, 1.15, 0, 0)');
    // Reproduce Safari retaining focus-visible while the input changes to touch.
    await card.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, pointerId: 1 });
    await expect(card).toHaveCSS('outline-style', 'none');
    await card.click();
    await expect(page.locator('#collections-product-sheet')).toHaveClass(/is-visible/);
    await page.getByRole('button', { name: 'Back to collection', exact: true }).click();
    await card.focus();
    await expect(card).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card).toHaveCSS('outline-style', 'none');
});


test('public Collections opens from the existing menu without a preview parameter', async ({ page, isMobile }) => {
    await page.goto('/#/menu');
    const item = page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true });
    await expect(item).not.toHaveAttribute('aria-disabled', 'true');
    if (isMobile) await item.tap(); else await item.click();
    await expect(page.locator('#collections-room')).toHaveClass(/is-open/);
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
    await expect(page.locator('#collections-room')).not.toContainText('PRIVATE PREVIEW');
    const vest = page.locator('.collections-fallback [data-collection-product="forge-denim-vest"][data-colourway="camo"]');
    if (isMobile) await vest.tap(); else await vest.click();
    await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM VEST');
    await expect(page).toHaveURL(/#\/collections\/forge-denim-vest\/camo$/);
});


test('direct Collections entry never selects or boxes the Back button', async ({ page }) => {
    await page.goto('/#/collections');
    const room = page.locator('#collections-room');
    const back = room.locator('.room-return');
    await expect(room).toHaveClass(/is-open/);
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 15000 });
    await expect(room).toBeFocused();
    await expect(back).not.toBeFocused();
    await expect(back).toHaveCSS('outline-style', 'none');
    await expect(back).toHaveCSS('box-shadow', 'none');
    await expect(back).not.toHaveCSS('color', 'rgb(155, 112, 223)');
    await page.reload();
    await expect(room).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(back).toBeFocused();
    await expect(back).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Enter');
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
});
