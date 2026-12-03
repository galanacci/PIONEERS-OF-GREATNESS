import {test,expect} from '@playwright/test';

async function openRoom(page,roomId) {
    await page.evaluate(id=>window.dispatchEvent(new CustomEvent('pog:open-room',{detail:{roomId:id,skipTransition:true}})),roomId);
    await expect(page.locator(`#${roomId}`)).toHaveClass(/is-open/);
}
const sizes=info=>info.project.name==='mobile'?[{width:360,height:640},{width:390,height:844}]:[{width:1440,height:900},{width:1024,height:600}];

test('Journey sections keep identity and navigation inside the window while the complete story scrolls',async({page},info)=>{
    test.setTimeout(90000);
    const activate=node=>info.project.name==='mobile'?node.tap():node.click();
    for(const size of sizes(info)) {
        await page.setViewportSize(size);await page.goto('/');await openRoom(page,'founder-room');
        const data=await(await page.request.get('/data/founder-room.json')).json();
        await page.locator('[data-founder-section="journey"]').click();
        await page.locator('.journey-object[data-journey-entry="architecture"]').dispatchEvent('click');
        for(let index=0;index<data.journey.length;index++) {
            await expect(page.locator('#founder-journey-entry-title')).toHaveText(data.journey[index].title);
            await expect(page.locator('.founder-journey-copy p')).toHaveText(data.journey[index].copy);
            const body=page.locator('.founder-journey-body');
            const headerBox=await page.locator('.founder-journey-entry-header').boundingBox();
            const bodyBox=await body.boundingBox();
            const controlsBox=await page.locator('.founder-journey-controls').boundingBox();
            expect(bodyBox.y).toBeGreaterThanOrEqual(headerBox.y+headerBox.height);
            expect(bodyBox.y+bodyBox.height).toBeLessThanOrEqual(controlsBox.y+1);
            for(const node of [page.locator('.founder-journey-entry-header'),...await page.locator('.founder-journey-controls button').all(),page.locator('.founder-journey-controls .room-navigation-credit')]) {
                const box=await node.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);
                expect(box.x+box.width).toBeLessThanOrEqual(size.width+1);expect(box.y+box.height).toBeLessThanOrEqual(size.height+1);
            }
            await body.evaluate(node=>node.scrollTop=node.scrollHeight);
            await expect(page.locator('.founder-journey-controls .is-next')).toBeInViewport();
            expect(await page.locator('#founder-room').evaluate(node=>node.scrollHeight<=node.clientHeight+1)).toBe(true);
            await body.evaluate(node=>node.scrollTop=0);
            if(index===3) await page.screenshot({path:info.outputPath(`journey-${size.width}.png`),animations:'disabled'});
            if(index<data.journey.length-1) await activate(page.locator('.founder-journey-controls .is-next'));
        }
        await page.getByRole('button',{name:'Back to Journey',exact:true}).click();
        await expect(page.locator('#founder-room')).not.toHaveClass(/is-journey-entry/);
    }
});

test('Video Journal episodes remain readable, scrollable and dismissible within the window',async({page},info)=>{
    test.setTimeout(120000);
    const activate=node=>info.project.name==='mobile'?node.tap():node.click();
    for(const size of sizes(info)) {
        await page.setViewportSize(size);await page.goto('/');await openRoom(page,'documentary-room');
        const toggle=page.locator('#documentary-crt-archive-toggle');
        await expect(toggle).toBeVisible({timeout:45000});await expect(toggle).toBeEnabled({timeout:30000});
        await activate(toggle);
        const menu=page.locator('#documentary-crt-archive-menu');
        await expect(menu).toHaveClass(/is-open/);
        await page.screenshot({path:info.outputPath(`episodes-${size.width}.png`),animations:'disabled'});
        const close=page.getByRole('button',{name:'Close episodes',exact:true});
        await expect(close).toBeVisible();
        const bounds=await menu.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.x+bounds.width).toBeLessThanOrEqual(size.width);expect(bounds.y+bounds.height).toBeLessThanOrEqual(size.height);
        const list=page.locator('.documentary-crt-episode-list');
        expect((await list.boundingBox()).height).toBeGreaterThanOrEqual(Math.min(180,size.height*.25));
        await expect(list.locator('button').first()).toBeInViewport();
        const summary=page.locator('.documentary-crt-now-playing summary');
        if(info.project.name==='mobile') {
            await expect(page.locator('.documentary-crt-now-playing')).not.toHaveAttribute('open');
            await activate(summary);
            await expect(page.locator('.documentary-crt-now-playing p')).toBeVisible();
            await expect(menu).toHaveClass(/is-open/);
        }
        const filter=page.getByRole('combobox',{name:'Filter Video Journal episodes by year'});
        const years=await filter.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value));
        await filter.selectOption(years.at(-1));
        const last=list.locator('button').last();await last.scrollIntoViewIfNeeded();await expect(last).toBeInViewport();
        const episodeTitle=await last.locator('strong').textContent();
        const previousSource=await page.locator('#documentary-crt-player iframe').getAttribute('src');
        await activate(last);
        await expect(page.locator('.documentary-crt-now-playing h3')).toHaveText(episodeTitle);
        await expect(page.locator('#documentary-crt-player iframe')).not.toHaveAttribute('src',previousSource);
        await expect(toggle).toBeEnabled({timeout:10000});
        await expect(close).toBeInViewport();
        await activate(close);await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(toggle).toBeFocused();
        await activate(toggle);await page.keyboard.press('Escape');await expect(toggle).toHaveAttribute('aria-expanded','false');
        await expect(page.locator('#documentary-room')).toHaveClass(/is-open/);
        expect(await page.locator('.documentary-environment-header').evaluate(node=>getComputedStyle(node,'::before').content)).toBe('none');
    }
});
