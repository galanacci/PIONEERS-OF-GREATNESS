import {test, expect} from '@playwright/test';

test('BTS room and entry gradients have exactly the same dimensions as Mission', async ({page}, info) => {
    await page.setViewportSize({width:info.project.name === 'mobile' ? 390 : 1440,height:600});
    await page.goto('/#/founder');
    await page.locator('[data-founder-section="mission"]').click();
    await page.locator('#founder-room .room-return').click();
    await page.locator('[data-founder-section="mission"]').click();
    await expect(page.locator('#founder-room')).toHaveClass(/has-scrolling-header/);
    const dimensions = node => {
        const gradient = getComputedStyle(node, '::before');
        return {height:gradient.height, background:gradient.backgroundImage};
    };
    const mission = await page.locator('#founder-room').evaluate(dimensions);
    expect(mission.height).toBe('152px');
    expect(mission.background).toContain('linear-gradient');
    for (const entry of ['', '/18119049950027239']) {
        await page.goto('/#/behind-the-scenes'+entry);
        const header = page.locator(entry ? '.field-note-viewer-header' : '.field-notes-header');
        await expect(header).toBeVisible();
        const bts = await header.evaluate(dimensions);
        expect(bts.height).toBe(mission.height);
        expect(bts.background).toContain('rgba(0, 0, 0, 0.72)');
        expect(bts.background).toContain('rgba(0, 0, 0, 0.38)');
        expect(await header.evaluate(node => getComputedStyle(node).textShadow)).not.toBe('none');
    }
});

test('whole-page Mission scrolling keeps the title and Back above a black fade', async ({page}, info) => {
    await page.setViewportSize(info.project.name === 'mobile' ? {width:390,height:844} : {width:1440,height:600});
    await page.goto('/#/founder');
    const back = page.locator('#founder-room .room-return');
    await page.locator('[data-founder-section="mission"]').click();
    // Revisit to reveal the full brief immediately instead of waiting for typing.
    await back.click();
    await page.locator('[data-founder-section="mission"]').click();
    const room = page.locator('#founder-room');
    const header = page.locator('.founder-mission-entry-header');
    await expect(header).toHaveClass(/is-pinned-room-header/);
    const initial = await header.boundingBox();
    const initialBack = await back.boundingBox();
    for (const fraction of [.5, 1]) {
        await room.evaluate((node, value) => {node.scrollTop = (node.scrollHeight - node.clientHeight) * value;}, fraction);
        expect((await header.boundingBox()).y).toBeCloseTo(initial.y, 0);
        expect((await back.boundingBox()).y).toBeCloseTo(initialBack.y, 0);
    }
    expect(await room.evaluate(node => getComputedStyle(node, '::before').backgroundImage)).toContain('linear-gradient');
    await back.click();
    await expect(room).not.toHaveClass(/has-scrolling-header/);
    await expect(page.locator('.room-scroll-header-spacer')).toHaveCount(0);
    await page.locator('[data-founder-section="journey"]').click();
    await expect(room).not.toHaveClass(/has-scrolling-header/);
});
