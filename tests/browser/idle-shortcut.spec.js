import {test, expect} from '@playwright/test';

async function idleDesktop(page) {
    await page.clock.install({time:new Date('2026-12-06T00:00:00Z')});
    await page.addInitScript(() => {
        localStorage.setItem('pog:desktop-shortcut-position:v1', JSON.stringify({x:100000,y:100000}));
        localStorage.setItem('pog:founder-introduction:v2','complete');
        Math.random = () => .75;
    });
    await page.goto('/');
    const shortcut = page.locator('#pog-exe-shortcut');
    await expect(shortcut).toHaveClass(/is-ready/);
    await page.clock.pauseAt(new Date('2026-12-06T01:00:00Z'));
    await page.mouse.click(5,5); // Start a precise new idle period, away from the icon.
    return shortcut;
}

test('waits ten seconds, moves slowly and bounces off both edges', async ({page}) => {
    const shortcut = await idleDesktop(page);
    const start = await shortcut.boundingBox();
    const instruction = await page.locator('#pog-exe-hint').boundingBox();
    await page.clock.runFor(9990);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    expect((await shortcut.boundingBox()).x).toBe(start.x);
    await page.clock.runFor(510);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    const after = await shortcut.boundingBox();
    expect(after.x).toBeLessThan(start.x); // Started at the lower-right corner, heading outward.
    expect(after.y).toBeLessThan(start.y);
    expect(await page.locator('#pog-exe-hint').boundingBox()).toEqual(instruction);
    expect(Math.hypot(after.x-start.x,after.y-start.y)).toBeLessThan(13);
    expect(after.x).toBeGreaterThanOrEqual(20);
    expect(after.y).toBeGreaterThanOrEqual(20);
    expect(after.x+after.width).toBeLessThanOrEqual(page.viewportSize().width-20);
    expect(after.y+after.height).toBeLessThanOrEqual(page.viewportSize().height-48);
    await shortcut.focus();
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    const frozen = await shortcut.boundingBox();
    await page.clock.runFor(3000);
    expect(await shortcut.boundingBox()).toEqual(frozen);
    await page.keyboard.press('Enter');
    await page.clock.runFor(300);
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
});

test('the moving icon can be caught and opened with a mouse or touch', async ({page,isMobile}) => {
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(10500);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    const box = await shortcut.boundingBox();
    const x=box.x+box.width/2, y=box.y+box.height/2;
    if(isMobile) await page.touchscreen.tap(x,y);
    else {
        await page.mouse.move(x,y);
        await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
        const frozen = await shortcut.boundingBox();
        await page.clock.runFor(1000);
        expect(await shortcut.boundingBox()).toEqual(frozen);
        await page.mouse.dblclick(x,y);
    }
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(300);
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
});

test('respects reduced motion and keeps the shortcut inside a resized window', async ({page}) => {
    const shortcut = await idleDesktop(page);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.clock.runFor(20000);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.mouse.click(5,5);
    await page.clock.runFor(10500);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    await page.setViewportSize({width:320,height:480});
    await page.clock.runFor(50);
    const box = await shortcut.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(20);
    expect(box.y).toBeGreaterThanOrEqual(20);
    expect(box.x+box.width).toBeLessThanOrEqual(300);
    expect(box.y+box.height).toBeLessThanOrEqual(432);
});

test('suspends inside PoG and starts a new ten-second idle period after Exit', async ({page}) => {
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(10500);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await page.clock.runFor(20000);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await page.clock.runFor(9990);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(510);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
});

test('a single mouse click does not leave the shortcut permanently stuck', async ({page,isMobile}) => {
    test.skip(isMobile, 'Desktop pointer-focus regression');
    const shortcut = await idleDesktop(page);
    await shortcut.click();
    await page.mouse.move(5,5);
    expect(await shortcut.evaluate(node => document.activeElement === node)).toBe(true);
    expect(await shortcut.evaluate(node => node.matches(':focus-visible'))).toBe(false);
    const start = await shortcut.boundingBox();
    await page.clock.runFor(10500);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    expect(await shortcut.boundingBox()).not.toEqual(start);
});

test('a parked mouse over the icon resumes after ten idle seconds', async ({page,isMobile}) => {
    test.skip(isMobile, 'Desktop hover regression');
    const shortcut = await idleDesktop(page);
    await shortcut.hover();
    const start = await shortcut.boundingBox();
    await page.clock.runFor(9990);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(4010);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    expect(await shortcut.boundingBox()).not.toEqual(start);
});

test('real desktop activity restarts the idle timer while keyboard focus stays still', async ({page,isMobile}) => {
    test.skip(isMobile, 'Desktop activity and keyboard regression');
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(9000);
    await page.mouse.move(8,8);
    await page.clock.runFor(9000);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(1500);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    await page.keyboard.press('Tab');
    await expect(shortcut).toBeFocused();
    expect(await shortcut.evaluate(node => node.matches(':focus-visible'))).toBe(true);
    const focused = await shortcut.boundingBox();
    await page.clock.runFor(15000);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    expect(await shortcut.boundingBox()).toEqual(focused);
});
