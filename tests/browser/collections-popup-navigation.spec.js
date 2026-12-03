import {test, expect} from '@playwright/test';

async function openForge(page) {
    await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...args) {
            return type.includes('webgl') ? null : get.call(this,type,...args);
        };
    });
    await page.goto('/?preview=collections&payment-test=forge');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).click();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/,{timeout:30000});
}

test('Back closes the enquiry before leaving the product and preserves the draft', async({page},info) => {
    await openForge(page);
    const room = page.locator('#collections-room');
    await expect(page.locator('.collections-product-gallery select')).toHaveCount(0);
    await page.getByRole('button',{name:'DETAILS',exact:true}).click();
    await expect(page.locator('[data-collections-panel=details] select')).toHaveCount(0);
    await page.getByRole('button',{name:'Back to product',exact:true}).click();
    const enquiry = page.getByRole('button',{name:'Made-to-order enquiry',exact:true});
    await enquiry.click();
    await page.getByLabel('COLOURWAY',{exact:true}).selectOption('camo');
    await page.getByRole('button',{name:'Select size M',exact:true}).click();
    await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
    await page.getByLabel('FULL NAME',{exact:true}).fill('Test Customer');
    await page.getByRole('button',{name:'Back to product',exact:true}).click();
    await expect(room).toHaveClass(/is-product-open/);
    await expect(room).not.toHaveClass(/is-enquiry-open/);
    await expect(page.locator('#collections-product-drawer')).toHaveAttribute('aria-hidden','true');
    await expect(enquiry).toBeFocused();
    await expect(page.locator('.collections-product-photo').first()).toHaveAttribute('src',/camo-front/);
    await enquiry.click();
    await expect(page.getByLabel('FULL NAME',{exact:true})).toHaveValue('Test Customer');
    await expect(page.locator('#collections-order-colourway')).toHaveValue('camo');
    await page.screenshot({path:info.outputPath('enquiry-close-control.png')});
    const close = page.getByRole('button',{name:'Back to product',exact:true});
    await expect(close).toBeInViewport();
    await expect(page.locator('.collections-panel-close')).toHaveCount(0);
    expect((await close.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await close.click();
    await page.getByRole('button',{name:'Back to collection',exact:true}).click();
    await expect(room).not.toHaveClass(/is-product-open/);
    await expect(room).toHaveClass(/is-open/);
    await expect(page.getByRole('button',{name:'View FORGE DENIM JACKET',exact:true})).toBeVisible();
});

test('Both popups dismiss by outside click, Back, Escape or their active tab',async({page}) => {
    await openForge(page);
    const room = page.locator('#collections-room');
    const drawer = page.locator('#collections-product-drawer');
    for (const [tab,name] of [['DETAILS','details'],['Made-to-order enquiry','enquiry']]) {
        const trigger=page.getByRole('button',{name:tab,exact:true});
        for (const method of ['outside','close','escape']) {
            await trigger.click();
            await expect(drawer).toHaveAttribute('aria-hidden','false');
            await expect(drawer).toHaveCSS('transition-duration','0s');
            // A blank header area is outside both popups at desktop and phone widths.
            if (method==='outside') await page.mouse.click(page.viewportSize().width/2,10);
            if (method==='close') await page.getByRole('button',{name:'Back to product',exact:true}).click();
            if (method==='escape') await page.keyboard.press('Escape');
            await expect(drawer).toHaveAttribute('aria-hidden','true');
            await expect(room).toHaveClass(/is-product-open/);
            await expect(trigger).toBeFocused();
        }
        // The enquiry tab is deliberately hidden in the focused phone enquiry.
        if (name==='details' || page.viewportSize().width>760) {
            await trigger.click(); await trigger.click();
            await expect(drawer).toHaveAttribute('aria-hidden','true');
        }
    }
    await page.getByRole('button',{name:'DETAILS',exact:true}).click();
    await expect(page.locator('[data-collections-panel=details] select')).toHaveCount(0);
    await expect(drawer).toHaveAttribute('aria-hidden','false');
    await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
    await page.getByLabel('COLOURWAY',{exact:true}).selectOption('all-black');
    await page.getByRole('button',{name:'Back to product',exact:true}).click();
    await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
    await expect(page.getByLabel('COLOURWAY',{exact:true})).toHaveValue('all-black');
});

test('enquiry footer stays above scrolling size controls and every size remains reachable', async ({page}, info) => {
    await openForge(page);
    await page.getByRole('button', {name:'Made-to-order enquiry', exact:true}).click();
    const drawer = page.locator('#collections-product-drawer');
    const footer = page.locator('.collections-order-navigation');
    const maximum = await drawer.evaluate(node => node.scrollHeight - node.clientHeight);
    for (const fraction of info.project.name === 'mobile' ? [0,.25,.5,.75,1] : [1]) {
        await drawer.evaluate((node, y) => { node.scrollTop = y; }, maximum * fraction);
        await expect.poll(() => footer.evaluate(node => {
            const r = node.getBoundingClientRect();
            return [r.left+5, r.left+r.width/2, r.right-5].every(x => node.contains(document.elementFromPoint(x,r.top+24)));
        })).toBe(true);
    }
    for (const size of ['S','M','L','XL','Help me choose a size']) {
        const button = page.getByRole('button',{name:size.length===1 || size==='XL' ? `Select size ${size}` : size,exact:true});
        if (info.project.name === 'mobile') await button.tap(); else await button.click();
        await expect(button).toHaveAttribute('aria-pressed','true');
    }
    await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
    await expect(page.getByLabel('FULL NAME',{exact:true})).toBeVisible();
});
