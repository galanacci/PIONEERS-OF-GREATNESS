import { test, expect } from '@playwright/test';

test('only detail and editorial slides fill the page while controls and popups remain usable', async ({ page }, testInfo) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type.includes('webgl') ? null : original.call(this, type, ...args);
        };
    });
    await page.goto('/?preview=collections&payment-test=forge');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true }).click();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 30000 });
    const room = page.locator('#collections-room');
    const back = page.locator('#collections-room .room-return');
    const backAppearance = await back.evaluate(node => ({
        color: getComputedStyle(node).color,
        background: getComputedStyle(node).backgroundColor,
        emblem: getComputedStyle(node, '::before').maskImage,
        label: getComputedStyle(node, '::after').content,
        labelColor: getComputedStyle(node, '::after').color
    }));
    for (let index = 0; index < 6; index++) {
        const active = page.locator('[data-collections-product-image].is-active');
        await expect(active).toHaveCSS('transition-duration', '0s');
        await expect(active.locator('img')).toHaveJSProperty('complete', true);
        if (index < 2) {
            await expect(room).not.toHaveClass(/is-image-background/);
            const frame = await active.boundingBox();
            expect(frame.width / frame.height).toBeCloseTo(4 / 5, 2);
        } else {
            await expect(room).toHaveClass(/is-image-background/);
            await expect.poll(async () => {
                const frame = await active.boundingBox();
                return [Math.round(frame.x), Math.round(frame.y), Math.round(frame.width), Math.round(frame.height)];
            }).toEqual([0, 0, page.viewportSize().width, page.viewportSize().height]);
            const photo = active.locator('img');
            await expect(photo).toHaveCSS('object-fit', testInfo.project.name === 'desktop' ? 'contain' : 'cover');
            if (testInfo.project.name === 'desktop') {
                const photoBox = await photo.boundingBox();
                const ratio = await photo.evaluate(node => node.naturalWidth / node.naturalHeight);
                expect(photoBox.height).toBeCloseTo(page.viewportSize().height, 0);
                expect(photoBox.width / photoBox.height).toBeCloseTo(ratio, 3);
                expect(photoBox.width).toBeLessThan(page.viewportSize().width);
                expect(photoBox.x + photoBox.width / 2).toBeCloseTo(page.viewportSize().width / 2, 0);
            }
            if (index >= 4 && testInfo.project.name === 'mobile') {
                const box = await photo.boundingBox();
                expect([Math.round(box.x),Math.round(box.y),Math.round(box.width),Math.round(box.height)]).toEqual([0,0,page.viewportSize().width,page.viewportSize().height]);
            }
            expect(await back.evaluate(node => ({
                color: getComputedStyle(node).color,
                background: getComputedStyle(node).backgroundColor,
                emblem: getComputedStyle(node, '::before').maskImage,
                label: getComputedStyle(node, '::after').content,
                labelColor: getComputedStyle(node, '::after').color
            }))).toEqual(backAppearance);
            await expect(page.locator('#collections-product-price')).toHaveCSS('color', 'rgb(238, 238, 238)');
            for (const button of await page.locator('.collections-product-action').all()) {
                await expect(button).toBeVisible();
                await expect(button).toHaveCSS('background-color', 'rgb(0, 0, 0)');
                expect(await button.evaluate(node => {
                    const box = node.getBoundingClientRect();
                    return node.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2));
                })).toBe(true);
            }
            if (index === 3 || index === 4) await page.screenshot({ path: testInfo.outputPath(`immersive-${index === 3 ? 'interior' : 'editorial'}.png`) });
        }
        await page.keyboard.press('ArrowRight');
    }
    await expect(room).not.toHaveClass(/is-image-background/);
    await page.keyboard.press('ArrowLeft');
    const headerGradient = () => page.locator('#collections-product-sheet').evaluate(node => ({background:getComputedStyle(node,'::before').backgroundImage,height:getComputedStyle(node,'::before').height,visibility:getComputedStyle(node,'::before').visibility}));
    const initialGradient = await headerGradient();
    expect(initialGradient.background).toContain('linear-gradient');
    expect(initialGradient.visibility).toBe('visible');
    await page.getByRole('button', { name: 'DETAILS', exact: true }).click();
    const drawer = page.locator('#collections-product-drawer');
    await expect(page.locator('[data-collections-panel="details"]')).toBeVisible();
    expect((await drawer.boundingBox()).height).toBeLessThanOrEqual(page.viewportSize().width <= 760 ? page.viewportSize().height * .42 + 1 : 260);
    await page.getByRole('button', { name: 'Made-to-order enquiry', exact: true }).click();
    await expect(page.locator('.collections-order-heading, #collections-order-heading')).toBeVisible();
    expect(await headerGradient()).toEqual(initialGradient);
    await expect(page.locator('.collections-product-gallery')).toHaveCSS('visibility','visible');
    await page.getByRole('button', { name: 'Select size M', exact: true }).click();
    await page.getByRole('button', { name: 'CONTINUE TO DELIVERY ADDRESS', exact: true }).click();
    await page.getByLabel('DELIVERY COUNTRY', { exact: true }).selectOption('FR');
    await expect(page.locator('.collections-order-breakdown:visible')).toContainText('£195.00 GBP');
    await page.locator('#collections-room .room-return').click();
    await expect(room).toHaveClass(/is-product-open/);
    await expect(drawer).toHaveAttribute('aria-hidden','true');
    expect(await headerGradient()).toEqual(initialGradient);
    await page.locator('#collections-room .room-return').click();
    await expect(room).not.toHaveClass(/is-image-background/);
    await page.getByRole('button', { name: 'View FORGE DENIM JACKET', exact: true }).click();
    await expect(room).not.toHaveClass(/is-image-background/);
});
