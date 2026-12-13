import { test, expect } from '@playwright/test';

test.setTimeout(120000);
const widths = info => info.project.name === 'mobile' ? [360,390] : [1440];
async function openRoom(page,id) {
    await page.evaluate(roomId => window.dispatchEvent(new CustomEvent('pog:open-room',{detail:{roomId,skipTransition:true}})),id);
    await expect(page.locator(`#${id}`)).toHaveClass(/is-open/);
}

test('Journey keeps all eight complete entries outside the header in one story scroll',async({page},info)=>{
    for(const width of widths(info)) {
        await page.setViewportSize({width,height:900});
        await page.goto('/'); await openRoom(page,'founder-room');
        const data=await (await page.request.get('/data/founder-room.json')).json();
        await page.locator('[data-founder-section="journey"]').click();
        for(let index=0;index<8;index++) {
            await expect(page.locator('#founder-journey-entry-title')).toHaveText(data.journey[index].title);
            await expect(page.locator('.founder-journey-count')).toHaveText(`THE JOURNEY · ${data.journey[index].number}/08`);
            await expect(page.locator('.founder-journey-entry-header .founder-journey-copy')).toHaveCount(0);
            const copy=page.locator('.founder-journey-copy');
            await expect(copy.locator('p')).toHaveText(data.journey[index].copy);
            await expect(copy.locator('p').first()).toHaveCSS('font-size','16px');
            await expect(copy.locator('p').first()).toHaveCSS('text-align','left');
            await expect(page.locator('.founder-journey-entry-header')).toHaveCSS('overflow-y','visible');
            expect(await page.locator('#founder-room').evaluate(room => [...room.querySelectorAll('.founder-experience *')].filter(node=>['auto','scroll'].includes(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight+2&&!node.classList.contains('founder-journey-body')).map(node=>node.className))).toEqual([]);
            await copy.locator('p').last().scrollIntoViewIfNeeded();
            await expect(copy.locator('p').last()).toBeInViewport();
            if(index===3) { await page.locator('#founder-room').evaluate(node=>node.scrollTop=0); await page.screenshot({path:info.outputPath(`journey-greatness-${width}.png`)}); }
            if(index<7) await page.keyboard.press('ArrowRight');
        }
        await page.locator('#founder-room .room-return').click();
        await expect(page.locator('#founder-room')).not.toHaveClass(/is-reading-room/);
    }
});

test('Mission uses the room scroll and keeps the terminal presentation',async({page},info)=>{
    for(const width of widths(info)) {
        await page.setViewportSize({width,height:900}); await page.goto('/'); await openRoom(page,'founder-room');
        await page.locator('[data-founder-section="mission"]').click();
        // A revisited mission reveals the full brief immediately, preserving first-visit typing.
        await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
        const terminal=page.locator('.founder-mission-terminal');
        await expect(terminal).not.toHaveClass(/is-typing/);
        await expect(terminal).toHaveCSS('overflow-y','visible');
        await expect(page.locator('.founder-mission-brief')).toHaveCSS('font-size','16px');
        await expect(page.locator('.founder-mission-stage')).toHaveCSS('animation-name','founder-mission-grid-drift');
        await page.locator('.founder-mission-signal').scrollIntoViewIfNeeded();
        await expect(page.locator('.founder-mission-signal')).toBeInViewport();
        // A desktop brief can fit without overflow; the room remains the scroll surface.
        await expect(page.locator('#founder-room')).toHaveCSS('overflow-y','auto');
        await page.locator('#founder-room').evaluate(node=>node.scrollTop=0);
        await page.screenshot({path:info.outputPath(`mission-${width}.png`)});
    }
});

test('Behind the Scenes keeps the full background and bounded readable caption',async({page},info)=>{
    for(const width of widths(info)) {
        await page.setViewportSize({width,height:900});await page.goto('/');await openRoom(page,'field-notes-room');
        await page.getByRole('button',{name:'Open ENTRY 062',exact:true}).click();
        const viewer=page.locator('.field-note-viewer');
        await expect(viewer).toBeVisible();
        await expect(page.locator('.field-note-viewer-details')).toHaveCSS('overflow-y','auto');
        await expect(page.locator('.field-note-viewer-window')).toHaveCSS('display','block');
        expect(await page.locator('.field-note-viewer-caption').evaluate(node=>parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(15);
        await expect(page.locator('.field-note-viewer-background')).toHaveCSS('object-fit','cover');
        const gallery=await page.locator('.field-note-background-controls').boundingBox();
        const viewport=page.viewportSize();
        expect(gallery.y).toBeGreaterThan(viewport.height*.65);
        expect(gallery.y+gallery.height).toBeLessThanOrEqual(viewport.height+1);
        await page.locator('.field-note-viewer-details').evaluate(node=>node.scrollTop=node.scrollHeight);
        const afterScroll=await page.locator('.field-note-background-controls').boundingBox();
        expect(afterScroll.y).toBeCloseTo(gallery.y,0);
        await expect(page.locator('.field-note-background-controls')).toBeInViewport();
        await expect(page.locator('.field-note-background-indicators')).toHaveCSS('overflow-x','auto');
        await viewer.evaluate(node=>node.scrollTop=0);
        await page.screenshot({path:info.outputPath(`diary-062-${width}.png`)});
    }
});

test('Room headers share title scale, spacing and accessible Back controls',async({page},info)=>{
    for(const width of widths(info)) {
        await page.setViewportSize({width,height:900});await page.goto('/?preview=collections');
        const headers=await page.locator('.founder-hub-header,.field-notes-header,.documentary-environment-header,.collections-header').evaluateAll(nodes=>nodes.map(node=>{
            const box=node.getBoundingClientRect(),title=node.querySelector('h1,h2'),titleBox=title.getBoundingClientRect();
            return {top:box.y,right:innerWidth-box.right,titleTop:titleBox.y,size:getComputedStyle(title).fontSize};
        }));
        expect(headers).toHaveLength(4);
        for(const header of headers) {
            expect(header.top).toBeCloseTo(20,0);
            expect(header.right).toBeCloseTo(Math.min(40,Math.max(18,width*.03)),0);
            expect(header.size).toBe(width<=760?'18px':'22px');
            expect(header.titleTop).toBeCloseTo(headers[0].titleTop,0);
        }
        await openRoom(page,'founder-room');
        const back=page.locator('#founder-room .room-return');await back.focus();
        await expect(back).toHaveCSS('outline-style','none');
        expect(await back.evaluate(node=>getComputedStyle(node,'::after').fontSize)).toBe('12px');
        if(info.project.name==='desktop') {
            await back.hover();
            await expect.poll(()=>back.evaluate(n=>getComputedStyle(n,'::before').backgroundColor)).toBe('rgb(155, 112, 223)');
            await expect.poll(()=>back.evaluate(n=>getComputedStyle(n,'::after').color)).toBe('rgb(155, 112, 223)');
            await page.mouse.move(0,0);
            await expect.poll(()=>back.evaluate(n=>getComputedStyle(n,'::before').backgroundColor)).toBe('rgb(255, 255, 255)');
        }
        expect(await page.locator('.documentary-crt-previous, #documentary-crt-previous').evaluate(node=>getComputedStyle(node).fontSize)).toBe('14px');
        expect(await page.locator('.documentary-environment-header').evaluate(node=>getComputedStyle(node,'::before').content)).toBe('none');
    }
});

test('Mobile enquiry hides product controls, keeps identity/actions visible and expands the email preview',async({page},info)=>{
    test.skip(info.project.name!=='mobile','Focused mobile layout.');
    for(const width of [360,390]) {
        await page.setViewportSize({width,height:800});
        await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args);};});
        await page.goto('/?preview=collections&payment-test=forge');
        await page.evaluate(()=>window.dispatchEvent(new CustomEvent('pog:opening-complete')));
        await page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).click();
        await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/,{timeout:30000});
        await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
        await expect(page.locator('.collections-product-footer')).toBeHidden();
        await expect(page.locator('#collections-order-heading')).toHaveText('FORGE DENIM JACKET');
        await page.getByRole('button',{name:'Select size M',exact:true}).click();
        await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
        await expect(page.locator('.collections-order-context')).toHaveText('Made to order · Delivery address');
        const next=page.getByRole('button',{name:'REVIEW YOUR ENQUIRY',exact:true});
        await expect(next).toBeInViewport();
        await page.getByLabel('DELIVERY COUNTRY',{exact:true}).selectOption('GB');
        await page.getByLabel('FULL NAME',{exact:true}).fill('Test Customer');
        await page.getByLabel('ADDRESS LINE 1',{exact:true}).fill('10 Example Street');
        await page.getByLabel('TOWN / CITY / LOCALITY',{exact:true}).fill('London');
        await page.getByLabel('POSTCODE / ZIP',{exact:false}).fill('SW1A 1AA');
        await expect(page.locator('#collections-order-heading')).toBeInViewport();
        await expect(next).toBeInViewport();
        await page.screenshot({path:info.outputPath(`enquiry-address-${width}.png`)});
        await next.click();await page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true}).click();
        const draft=page.getByLabel('Enquiry details to copy');
        await expect(draft).toHaveValue(/TEST ONLY/);
        expect(await draft.evaluate(node=>node.scrollHeight<=node.clientHeight+2)).toBe(true);
        await expect(draft).toHaveCSS('overflow-y','hidden');
        await expect(page.locator('[data-collections-panel="enquiry"] a[href]')).toHaveCount(0);
        expect(await page.locator('#collections-product-drawer').evaluate(root=>[...root.querySelectorAll('*')].filter(node=>['auto','scroll'].includes(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight+2).map(node=>node.className))).toEqual(['collections-order-scroll']);
    }
});
