import {test, expect} from '@playwright/test';

async function idleDesktop(page) {
    await page.clock.install({time:new Date('2026-12-06T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-06T01:00:00Z'));
    await page.addInitScript(() => {
        localStorage.setItem('pog:desktop-shortcut-position:v1', JSON.stringify({x:100000,y:100000}));
        localStorage.setItem('pog:founder-introduction:v2','complete');
        Math.random = () => .75;
    });
    await page.goto('/', {waitUntil:'domcontentloaded'});
    const shortcut = page.locator('#pog-exe-shortcut');
    for (let i=0; i<10 && !(await shortcut.getAttribute('class')).includes('is-ready'); i++) await page.clock.runFor(16);
    await expect(shortcut).toHaveClass(/is-ready/);
    await page.mouse.move(5,5); // The ready frame starts the deadline; mouse activity cannot reset it.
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
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    const focused = await shortcut.boundingBox();
    await page.clock.runFor(1000);
    expect(await shortcut.boundingBox()).not.toEqual(focused);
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
        await page.mouse.down();
        await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
        await page.mouse.up();
        const frozen = await shortcut.boundingBox();
        await page.clock.runFor(200);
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

test('hovering at nine seconds does not delay movement until nineteen seconds', async ({page,isMobile}) => {
    test.skip(isMobile, 'Desktop hover regression');
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(9000);
    await shortcut.hover();
    const start = await shortcut.boundingBox();
    await page.clock.runFor(990);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(510);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    expect(await shortcut.boundingBox()).not.toEqual(start);
});

test('mouse activity and keyboard focus do not postpone the original ten-second deadline', async ({page,isMobile}) => {
    test.skip(isMobile, 'Desktop input regression');
    const shortcut = await idleDesktop(page);
    for (let second=1;second<=9;second++) {
        await page.clock.runFor(1000);
        await page.mouse.move(5+second,5);
        if(second===5)await page.mouse.click(5,5);
        if(second===8)await page.keyboard.press('Tab');
    }
    await expect(shortcut).toBeFocused();
    await page.clock.runFor(990);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.clock.runFor(510);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
    await page.keyboard.press('Enter');
    await page.clock.runFor(300);
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
});

test('resizing before ten seconds does not restart the launch deadline', async ({page}) => {
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(9000);
    await page.setViewportSize({width:320,height:600});
    await page.clock.runFor(1500);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
});

test('a hidden tab pauses rendering without discarding an elapsed deadline', async ({page}) => {
    const shortcut = await idleDesktop(page);
    await page.clock.runFor(5000);
    await page.evaluate(() => { Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange')); });
    await page.clock.runFor(10000);
    await expect(shortcut).not.toHaveClass(/is-idle-drifting/);
    await page.evaluate(() => { Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange')); });
    await page.clock.runFor(100);
    await expect(shortcut).toHaveClass(/is-idle-drifting/);
});
