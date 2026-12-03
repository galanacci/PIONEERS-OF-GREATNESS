import {test,expect} from '@playwright/test';

for(const fallback of [false,true]) test(`Grouped colourways open their exact gallery and enquiry (${fallback?'fallback':'3D models'})`,async({page},info)=>{
    test.setTimeout(120000);
    const models=new Set();
    page.on('response',r=>{if(r.url().endsWith('.glb')&&r.status()===200)models.add(r.url());});
    if(fallback) await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:get.call(this,type,...args);};});
    await page.goto('/?preview=collections&payment-test=forge');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).click();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/,{timeout:30000});
    await page.getByRole('button',{name:'Back to collection',exact:true}).click();
    const groups=page.locator(fallback?'.collections-fallback':'.collections-model-groups');
    await expect(groups).toBeVisible();
    await expect(groups.locator('.collections-model-group')).toHaveCount(2);
    await expect(groups.locator('h2')).toHaveText(['FORGE DENIM JACKET','FORGE DENIM VEST']);
    if(!fallback) {
        await expect(page.locator('.collections-fallback')).toBeHidden();
        await expect.poll(()=>models.size,{timeout:30000}).toBe(8);
        await page.waitForTimeout(700);
    }
    await page.screenshot({path:info.outputPath(`grouped-${fallback?'fallback':'models'}.png`)});
    const catalogue=await(await page.request.get('/data/collections.json')).json();
    for(const product of catalogue.products) for(const colour of product.colourways) {
        const card=groups.locator(`[data-collection-product="${product.id}"][data-colourway="${colour.id}"]`);
        const box=await card.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width+1);expect(box.y+box.height).toBeLessThanOrEqual(page.viewportSize().height+1);
        if(info.project.name==='mobile')await card.tap();else await card.press('Enter');
        await expect(page.locator('#collections-product-title')).toHaveText(product.title);
        await expect(page.locator('.collections-product-photo').first()).toHaveAttribute('src',colour.images[0].src);
        await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
        await expect(page.getByLabel('COLOURWAY',{exact:true})).toHaveValue(colour.id);
        await expect(page.locator('#collections-product-price')).toContainText(product.price);
        await page.getByRole('button',{name:'Back to product',exact:true}).click();
        await page.getByRole('button',{name:'Back to collection',exact:true}).click();
    }
});
