import { test, expect } from '@playwright/test';

async function openForge(page) {
    await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type.includes('webgl') ? null : get.call(this, type, ...args);
        };
    });
    await page.goto('/?preview=collections&payment-test=forge');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem', { name: 'COLLECTIONS', exact: true }).click();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/, { timeout: 30000 });
}

test('Indigo leads the carousel and each colourway replaces its front, back, collar and interior', async ({page},info) => {
    await openForge(page);
    const picker = page.getByLabel('COLOURWAY', {exact:true});
    const photos = page.locator('.collections-product-photo');
    await expect(picker).toHaveValue('indigo-blue');
    await expect(picker.locator('option')).toHaveText(['INDIGO BLUE','BLACK','VINTAGE BLUE','CAMO']);
    await expect(picker).toHaveCSS('text-transform','uppercase');
    await expect(photos).toHaveCount(6);
    await expect(photos.nth(0)).toHaveAttribute('src', /front-cutout\.webp$/);

    for (const [id,label] of [['all-black','Black'],['vintage-blue','Vintage Blue'],['camo','Camo']]) {
        await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
        await picker.selectOption(id);
        await page.getByRole('button',{name:'Back to product',exact:true}).click();
        for (const [index,view] of [[0,'front'],[1,'back'],[2,'collar'],[3,'inside']]) {
            await expect(photos.nth(index)).toHaveAttribute('src',new RegExp(`forge-${id}-${view}\\.webp$`));
            await expect(photos.nth(index)).toHaveAttribute('alt',new RegExp(label));
            await expect.poll(() => photos.nth(index).evaluate(node => node.complete && node.naturalWidth)).toBeGreaterThan(0);
        }
        for (const [index,number] of [[4,'01'],[5,'02']]) {
            await expect(photos.nth(index)).toHaveAttribute('src',new RegExp(`forge-editorial-${id}-${number}\\.webp$`));
            await expect(photos.nth(index)).toHaveAttribute('alt',new RegExp(label));
        }
        await page.keyboard.press('Tab');
        await page.locator('#collections-room .room-return').focus();
        await page.keyboard.press('ArrowRight');
        await expect(page.locator('[data-collections-product-image].is-active img')).toHaveAttribute('src',new RegExp(`forge-${id}-back\\.webp$`));
        await page.keyboard.press('ArrowLeft');
    }
    // Selecting a colour while on a reference image returns to its front preview.
    await page.locator('#collections-room .room-return').focus();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    await expect(page.locator('#collections-room')).toHaveClass(/is-image-background/);
    await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
    await picker.selectOption('vintage-blue');
    await expect(page.locator('[data-collections-product-image].is-active img')).toHaveAttribute('src',/vintage-blue-front\.webp$/);
    await expect(page.locator('#collections-room')).not.toHaveClass(/is-image-background/);
    await picker.selectOption('indigo-blue');
    await expect(photos.nth(0)).toHaveAttribute('src',/front-cutout\.webp$/);
    await expect(photos.nth(1)).toHaveAttribute('src',/back-cutout\.webp$/);
    const pickerBox = await picker.boundingBox();
    await expect(page.locator('[data-collections-panel=details] select')).toHaveCount(0);
    expect(pickerBox.height).toBeGreaterThanOrEqual(44);
    await picker.selectOption('camo');
    await expect.poll(() => photos.first().evaluate(node => node.complete && node.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('button',{name:'Back to product',exact:true}).click();
    await page.screenshot({path:info.outputPath('forge-camo.png')});
    await page.reload();
    await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM JACKET');
    await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
    await expect(picker).toHaveValue('camo');
    await expect(photos.first()).toHaveAttribute('src',/camo-front/);
});

test('gallery and enquiry share the colourway through review, editing and safe email preview', async ({page},info) => {
    await openForge(page);
    const picker = page.getByLabel('COLOURWAY',{exact:true});
    await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
    await picker.selectOption('all-black');
    const colour = page.getByLabel('COLOURWAY',{exact:true});
    await expect(colour).toHaveValue('all-black');
    await colour.selectOption('vintage-blue');
    await expect(picker).toHaveValue('vintage-blue');
    await page.getByRole('button',{name:'Select size M',exact:true}).click();
    await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
    await page.getByLabel('DELIVERY COUNTRY',{exact:true}).selectOption('GB');
    await page.getByLabel('FULL NAME',{exact:true}).fill('Test Customer');
    await page.getByLabel('ADDRESS LINE 1',{exact:true}).fill('10 Example Street');
    await page.getByLabel('TOWN / CITY / LOCALITY',{exact:true}).fill('London');
    await page.getByLabel('POSTCODE / ZIP',{exact:false}).fill('SW1A 1AA');
    await page.getByRole('button',{name:'REVIEW YOUR ENQUIRY',exact:true}).click();
    await expect(page.locator('.collections-order-review')).toContainText('Vintage Blue');
    await page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true}).click();
    await expect(page.getByLabel('Enquiry details to copy')).toHaveValue(/Colourway: Vintage Blue/);
    await expect(page.locator('[data-collections-panel="enquiry"] a[href]')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('colourway-test-enquiry.png')});
    await page.getByRole('button',{name:'EDIT ENQUIRY',exact:true}).click();
    await page.getByRole('button',{name:'BACK',exact:true}).click();
    await page.getByRole('button',{name:'BACK',exact:true}).click();
    await expect(colour).toHaveValue('vintage-blue');
    await colour.selectOption('camo');
    await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
    await expect(page.getByLabel('FULL NAME',{exact:true})).toHaveValue('Test Customer');
    await page.getByRole('button',{name:'REVIEW YOUR ENQUIRY',exact:true}).click();
    await expect(page.locator('.collections-order-review')).toContainText('Camo');
    await page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true}).click();
    await expect(page.getByLabel('Enquiry details to copy')).toHaveValue(/Colourway: Camo/);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:collections-open-product',{detail:{index:0}})));
    await expect(picker).toHaveValue('camo');
    await expect(page.locator('.collections-product-photo').first()).toHaveAttribute('src',/camo-front\.webp$/);
});
