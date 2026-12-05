import {test, expect} from '@playwright/test';

test('FORGE editorials centre their wearer across colourways and resize without cropping desktop images', async ({page}, info) => {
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
    for (const product of catalogue.products) for (const colour of product.colourways) {
        const slug = product.id === 'preview-piece-01' ? 'forge-denim-jacket' : product.id;
        await page.goto(`/#/collections/${slug}/${colour.id}`);
        await expect(page.locator('#collections-product-sheet')).toHaveClass(/is-visible/);
        await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/);
        for (let index=1; index<colour.images.length; index++) {
            await page.keyboard.press('ArrowRight');
            const asset = colour.images[index];
            if (asset.framing !== 'editorial') continue;
            const photo = page.locator('.collections-product-image.is-active img');
            await expect(photo).toHaveAttribute('src', asset.src);
            await expect.poll(() => photo.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
            await expect(photo).toHaveCSS('object-fit', mobile ? 'cover' : 'contain');
            if (!mobile) continue;
            for (const viewport of [{width:390,height:844},{width:650,height:390}]) {
                await page.setViewportSize(viewport);
                await expect.poll(() => photo.evaluate(node => {
                    const {width,height} = node.getBoundingClientRect();
                    const scale = Math.max(width/node.naturalWidth,height/node.naturalHeight);
                    const positions = getComputedStyle(node).objectPosition.split(' ').map(parseFloat);
                    const rendered = [node.naturalWidth*scale,node.naturalHeight*scale];
                    const focal = [Number(node.dataset.focalX),Number(node.dataset.focalY)];
                    return Math.max(...[width,height].map((size,axis) => {
                        if (rendered[axis]-size<1) return 0;
                        return Math.abs(focal[axis]*rendered[axis] + (size-rendered[axis])*positions[axis]/100-size/2);
                    }));
                })).toBeLessThan(1);
            }
            await page.setViewportSize({width:390,height:844});
            await expect(page.locator('body')).not.toHaveClass(/is-mobile-orientation-locked/);
            await page.locator('#collections-room .room-return').focus();
        }
    }
});
