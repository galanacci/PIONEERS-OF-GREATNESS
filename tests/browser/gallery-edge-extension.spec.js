import {test, expect} from '@playwright/test';

test('desktop detail and editorial edges fill the gutters without stretching the photograph', async ({page}, info) => {
    test.setTimeout(90000);
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type.includes('webgl') ? null : original.call(this, type, ...args);
        };
    });
    const mobile = info.project.name === 'mobile';
    await page.setViewportSize(mobile ? {width:390,height:844} : {width:1440,height:900});
    const catalogue = await (await page.request.get('/data/collections.json')).json();
    for (const product of catalogue.products) {
        const slug = product.id === 'preview-piece-01' ? 'forge-denim-jacket' : product.id;
        await page.goto(`/products/${slug}/?colourway=indigo-blue`);
        await expect(page.locator('#collections-product-sheet')).toHaveClass(/is-visible/);
        await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/);
        const active = page.locator('.collections-product-image.is-active');
        await expect(active.locator('canvas')).toHaveCount(0);
        const images = product.colourways[0].images;
        for (let index = 1; index < images.length; index++) {
            await page.keyboard.press('ArrowRight');
            const photo = active.locator('img');
            await expect(photo).toHaveAttribute('src', images[index].src);
            await expect.poll(() => photo.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
            await photo.evaluate(node => node.decode());
            if (images[index].presentation !== 'background') {
                await expect(active.locator('canvas')).toHaveCount(0);
                continue;
            }
            const edge = active.locator('.collections-product-edge-extension');
            if (mobile) { await expect(edge).toBeHidden(); continue; }
            await expect(edge).toBeVisible();
            const metrics = await photo.evaluate(node => {
                const frame = node.parentElement.getBoundingClientRect(), box = node.getBoundingClientRect();
                const edge = node.previousElementSibling;
                const context = edge.getContext('2d');
                const y = Math.floor(edge.height / 3);
                return {ratio: box.width / box.height, naturalRatio: node.naturalWidth / node.naturalHeight,
                    centre: box.x + box.width / 2, width: frame.width,
                    left: context.getImageData(0,y,1,1).data[3],
                    right: context.getImageData(edge.width-1,y,1,1).data[3]};
            });
            expect(metrics.ratio).toBeCloseTo(metrics.naturalRatio, 3);
            expect(metrics.centre).toBeCloseTo(metrics.width / 2, 0);
            expect(metrics.left).toBe(255);
            expect(metrics.right).toBe(255);
            if (images[index].framing === 'editorial') await page.screenshot({path:info.outputPath(`${slug}-editorial.png`)});
        }
        if (!mobile) {
            await page.setViewportSize({width:1100,height:800});
            await expect.poll(() => active.locator('canvas').evaluate(node => node.width)).toBe(1100);
            await page.setViewportSize({width:390,height:844});
            await expect(active.locator('canvas')).toBeHidden();
            await page.setViewportSize({width:1440,height:900});
            await expect(active.locator('canvas')).toBeVisible();
        }
    }
});
