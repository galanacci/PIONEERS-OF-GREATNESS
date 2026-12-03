import {test,expect} from '@playwright/test';

async function openCollection(page,fallback=true) {
    if(fallback) await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:get.call(this,type,...args);};});
    await page.goto('/?preview=collections&payment-test=forge');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).click();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/,{timeout:30000});
}

test('Vest has five ordered images per colourway and safe enquiry, and jacket restores six slides',async({page},info)=>{
    test.setTimeout(60000);
    await openCollection(page);
    await page.getByRole('button',{name:'Back to collection',exact:true}).click();
    await expect(page.getByRole('button',{name:'View FORGE DENIM JACKET',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'View FORGE DENIM VEST',exact:true}).click();
    await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM VEST');
    await expect(page.locator('#collections-product-price')).toContainText('£125.00');
    await expect(page.locator('.collections-product-photo')).toHaveCount(5);
    await expect(page.locator('[data-collections-product-image]:not([hidden])')).toHaveCount(5);
    const enquiry=page.getByRole('button',{name:'Made-to-order enquiry',exact:true});
    for(const colour of ['indigo-blue','all-black','vintage-blue','camo']) {
        await enquiry.click();
        await page.getByLabel('COLOURWAY',{exact:true}).selectOption(colour);
        await page.getByRole('button',{name:'Back to product',exact:true}).click();
        const files=[`vest-${colour}-front`,`vest-${colour}-back`,`vest-${colour}-collar`,`vest-${colour}-interior-graphic-4x5`,`vest-editorial-${colour}`];
        await page.locator('#collections-room .room-return').focus();
        for(const [index,file] of files.entries()) {
            const active=page.locator('.collections-product-image.is-active img');
            await expect(active).toHaveAttribute('src',new RegExp(`${file}\\.webp$`));
            await active.evaluate(img=>img.decode());
            expect(await active.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
            if(index<2) await expect(page.locator('#collections-room')).not.toHaveClass(/is-image-background/);
            else {
                await expect(page.locator('#collections-room')).toHaveClass(/is-image-background/);
                await expect(active).toHaveCSS('object-fit',info.project.name==='desktop'?'contain':'cover');
                const bounds=await active.boundingBox();
                expect(Math.round(bounds.height)).toBe(page.viewportSize().height);
                if(info.project.name==='mobile') expect(Math.round(bounds.width)).toBe(page.viewportSize().width);
                if(colour==='indigo-blue') await page.screenshot({path:info.outputPath(`vest-${index}.png`)});
            }
            await page.keyboard.press('ArrowRight');
        }
        await expect(page.locator('.collections-product-image.is-active img')).toHaveAttribute('src',new RegExp(`vest-${colour}-front\\.webp$`));
    }
    await page.getByRole('button',{name:'DETAILS',exact:true}).click();
    await expect(page.locator('#collections-product-description')).toContainText('Mandarin Collar');
    await expect(page.locator('#collections-product-description')).not.toContainText('Dagger Collar');
    await expect(page.locator('#collections-product-description')).toContainText('Signature Fighter PoG Graphic');
    await page.getByRole('button',{name:'Back to product',exact:true}).click();
    await enquiry.click();
    await page.getByRole('button',{name:'Select size M',exact:true}).click();
    await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
    await page.getByLabel('DELIVERY COUNTRY',{exact:true}).selectOption('GB');
    await page.getByLabel('FULL NAME',{exact:true}).fill('Test Customer');
    await page.getByLabel('ADDRESS LINE 1',{exact:true}).fill('10 Example Street');
    await page.getByLabel('TOWN / CITY / LOCALITY',{exact:true}).fill('London');
    await page.getByLabel('POSTCODE / ZIP',{exact:false}).fill('SW1A 1AA');
    await page.getByRole('button',{name:'REVIEW YOUR ENQUIRY',exact:true}).click();
    await expect(page.locator('.collections-order-review')).toContainText('FORGE DENIM VEST');
    await expect(page.locator('.collections-order-breakdown:visible')).toContainText('£125.00 GBP');
    await page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true}).click();
    await expect(page.getByLabel('Enquiry details to copy')).toHaveValue(/TEST ONLY[\s\S]*FORGE DENIM VEST[\s\S]*Colourway: Camo/);
    await expect(page.getByLabel('Enquiry details to copy')).toHaveValue(/Total: £125.00 GBP/);
    await expect(page.locator('[data-collections-panel="enquiry"] a[href]')).toHaveCount(0);
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'View FORGE DENIM JACKET',exact:true}).click();
    await expect(page.locator('.collections-product-photo')).toHaveCount(6);
    await expect(page.locator('.collections-product-photo').first()).toHaveAttribute('src',/front-cutout/);
});

test('Both supplied 3D garments load in the real showroom',async({page},info)=>{
    test.setTimeout(60000);
    const models=[];
    page.on('response',response=>{if(response.url().endsWith('.glb'))models.push({url:response.url(),status:response.status()});});
    await openCollection(page,false);
    await page.getByRole('button',{name:'Back to collection',exact:true}).click();
    await expect(page.locator('#collections-stage')).toHaveClass(/is-ready/,{timeout:30000});
    await expect(page.locator('.collections-renderer')).toBeVisible();
    await expect(page.locator('.collections-fallback')).toBeHidden();
    expect(models.some(item=>item.url.endsWith('/forge-denim-vest.glb')&&item.status===200)).toBe(true);
    expect(models.some(item=>item.url.endsWith('/forge-denim-jacket.glb')&&item.status===200)).toBe(true);
    await page.waitForTimeout(1000);
    await page.screenshot({path:info.outputPath('forge-two-models.png')});
    const vest=page.locator('.collections-model-groups [data-collection-product="forge-denim-vest"][data-colourway="indigo-blue"]');
    if(info.project.name==='mobile') await vest.tap();
    else await vest.click();
    await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM VEST');
    await expect(page.locator('#collections-product-price')).toContainText('£125.00');
});
