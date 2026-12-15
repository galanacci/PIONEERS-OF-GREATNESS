import {test, expect} from '@playwright/test';
import {returnToDesktop} from './helpers/desktop.js';

const groupFor = page => page.locator('#pog-exe-group');
const shortcutFor = page => page.locator('#pog-exe-shortcut');
const positionFor = page => groupFor(page).evaluate(node => node.style.transform);

async function ready(page) {
    await page.goto('/');
    await returnToDesktop(page);
    await expect(groupFor(page)).toHaveClass(/is-ready/);
    await expect(page.locator('#pog-exe-hint')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
}

async function expectCentred(page) {
    await expect.poll(() => page.evaluate(() => {
        const desktop = document.querySelector('#pog-desktop'), group = document.querySelector('#pog-exe-group');
        const style = getComputedStyle(desktop), box = group.getBoundingClientRect();
        const left = parseFloat(style.paddingLeft), right = desktop.clientWidth - parseFloat(style.paddingRight);
        const top = parseFloat(style.paddingTop);
        const bottom = Math.min(desktop.clientHeight - parseFloat(style.paddingBottom), document.querySelector('.copyright').getBoundingClientRect().top - 16);
        return Math.max(Math.abs(box.x+box.width/2-(left+right)/2), Math.abs(box.y+box.height/2-(top+bottom)/2));
    })).toBeLessThan(1);
}

async function expectInBounds(page) {
    const box = await groupFor(page).boundingBox();
    const footer = await page.locator('.copyright').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(19.9);
    expect(box.y).toBeGreaterThanOrEqual(19.9);
    expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width-19.9);
    expect(box.y+box.height).toBeLessThanOrEqual(footer.y-15.9);
}

async function dragBy(page, isMobile, dx, dy, cancel = false) {
    const box = await shortcutFor(page).boundingBox();
    const x = box.x+box.width/2, y = box.y+box.height/2;
    if (isMobile) {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x,y,id:1}]});
        for (let i=1;i<=5;i++) await session.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5,id:1}]});
        await session.send('Input.dispatchTouchEvent', {type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
        await session.detach();
    } else {
        await page.mouse.move(x,y); await page.mouse.down();
        await page.mouse.move(x+dx,y+dy,{steps:5});
        await page.mouse.up();
    }
}

test.beforeEach(async ({page}) => {
    await page.addInitScript(() => {
        localStorage.setItem('pog:founder-introduction:v2','complete');
        localStorage.setItem('pog:desktop-shortcut-position:v1',JSON.stringify({x:99999,y:99999}));
        localStorage.setItem('pog:desktop-shortcut-hint:v1','dismissed');
    });
});

test('fresh and return visits centre the whole group and ignore old saved preferences', async ({page,isMobile}, info) => {
    await ready(page);
    await expectCentred(page);
    const hint = page.locator('#pog-exe-hint'), shortcut = shortcutFor(page);
    await expect(hint).toHaveText(isMobile?'TAP PoG.EXE TO OPEN':'DOUBLE-CLICK PoG.EXE TO OPEN');
    const imageBox = await shortcut.boundingBox(), hintBox = await hint.boundingBox();
    expect(hintBox.y-imageBox.y-imageBox.height).toBeCloseTo(12,0);
    expect(hintBox.x+hintBox.width/2).toBeCloseTo(imageBox.x+imageBox.width/2,0);
    await expectInBounds(page);
    await page.screenshot({path:info.outputPath('landing-centred.png')});
    if(isMobile) {
        await page.setViewportSize({width:1024,height:1366});
        await expect(hint).toHaveText('TAP PoG.EXE TO OPEN');
        await expectCentred(page);
        await expectInBounds(page);
    }
});

test('hint brightness pulses independently, and reduced motion keeps the whole shortcut static', async ({page}) => {
    await page.emulateMedia({reducedMotion:'reduce'});
    await ready(page);
    const start = await positionFor(page), hint = page.locator('#pog-exe-hint');
    await expect(hint).toHaveCSS('animation-name','none');
    await expect(hint).toHaveCSS('opacity','0.86');
    await page.clock.install(); await page.clock.runFor(12000);
    expect(await positionFor(page)).toBe(start);
    await page.emulateMedia({reducedMotion:'no-preference'});
    const samples = await hint.evaluate(node => {
        const animation = node.getAnimations()[0];
        animation.pause();
        return [0,1500,3000,4500,6000].map(time => {
            animation.currentTime=time;
            return {opacity:Number(getComputedStyle(node).opacity),transform:getComputedStyle(node).transform};
        });
    });
    expect(Math.min(...samples.map(s=>s.opacity))).toBeGreaterThanOrEqual(.7);
    expect(Math.max(...samples.map(s=>s.opacity))-Math.min(...samples.map(s=>s.opacity))).toBeGreaterThan(.2);
    expect(samples.every(s=>s.transform==='none')).toBe(true);
});

test('shortcut and hint drift after ten seconds, bounce within bounds and pause for dragging and launch',async({page,isMobile})=>{
    await page.clock.install();
    await ready(page);
    const start=await positionFor(page);
    await page.clock.runFor(9000);
    expect(await positionFor(page)).toBe(start);
    // Pointer activity and focus must not restart the original countdown.
    await page.mouse.move(20,20);
    await page.clock.runFor(1500);
    await expect(groupFor(page)).toHaveClass(/is-idle-drifting/);
    expect(await positionFor(page)).not.toBe(start);
    const first=await positionFor(page);
    await page.clock.runFor(1000);
    expect(await positionFor(page)).not.toBe(first);
    await expectInBounds(page);
    await page.setViewportSize({width:320,height:480});
    const nearEdge=await positionFor(page);
    await page.clock.runFor(16000);
    await expectInBounds(page);
    expect(await positionFor(page)).not.toBe(nearEdge);
    await dragBy(page,isMobile,30,30);
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expectInBounds(page);
    await page.clock.runFor(600);
    const target=await shortcutFor(page).boundingBox();
    if(isMobile) await page.touchscreen.tap(target.x+target.width/2,target.y+target.height/2);
    else await page.mouse.dblclick(target.x+target.width/2,target.y+target.height/2);
    await page.clock.runFor(6000);
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    await expect(groupFor(page)).not.toHaveClass(/is-idle-drifting/);
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    const returned=await positionFor(page);
    await page.clock.runFor(9000);
    expect(await positionFor(page)).toBe(returned);
    await page.clock.runFor(1500);
    await expect(groupFor(page)).toHaveClass(/is-idle-drifting/);
});

test('mouse and touch drag the whole group, release never launches, Exit preserves and reload recentres', async ({page,isMobile}) => {
    await ready(page);
    const start = await positionFor(page);
    await dragBy(page,isMobile,70,85);
    const moved = await positionFor(page);
    expect(moved).not.toBe(start);
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expectInBounds(page);
    const offset = await page.locator('#pog-exe-hint').evaluate(node => node.getBoundingClientRect().top-node.parentElement.getBoundingClientRect().top);
    expect(offset).toBeGreaterThan(80);
    // Exercise the real launch path immediately after a drag.
    if(isMobile) await shortcutFor(page).tap();
    else await shortcutFor(page).dblclick();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    await expect(page.locator('#pog-exe-hint')).toBeHidden();
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await expect(page.locator('#pog-exe-hint')).toBeVisible();
    expect(await positionFor(page)).toBe(moved);
    await page.reload();
    await returnToDesktop(page);
    await expect(groupFor(page)).toHaveClass(/is-ready/);
    await expectCentred(page);
});

test('dragged group stays inside the desktop through small and large resizes', async ({page,isMobile}) => {
    await ready(page);
    await dragBy(page,isMobile,100,120);
    await page.setViewportSize({width:320,height:480});
    await expectInBounds(page);
    const clamped = await positionFor(page);
    await page.setViewportSize({width:1000,height:900});
    await expectInBounds(page);
    expect(await positionFor(page)).toBe(clamped);
    await dragBy(page,isMobile,-900,-800);
    await expectInBounds(page);
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
});

test('keyboard focus stays visible and Enter launches; a single mouse click does not', async ({page,isMobile}) => {
    await ready(page);
    if(!isMobile) {
        await shortcutFor(page).click();
        await expect(page.locator('#pog-launch-loading')).toBeHidden();
    }
    // Start keyboard navigation from the desktop, rather than the hidden Exit item.
    await page.mouse.click(5,5);
    await page.keyboard.press('Tab');
    await expect(shortcutFor(page)).toBeFocused();
    expect(await shortcutFor(page).evaluate(node=>node.matches(':focus-visible'))).toBe(true);
    await expect(shortcutFor(page)).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
    await expect(shortcutFor(page)).toHaveCSS('color','rgb(155, 112, 223)');
    await page.keyboard.press('Enter');
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
});

test('cancelled touch drag and a double-click generated after a mouse drag cannot launch', async ({page,isMobile}) => {
    await ready(page);
    await dragBy(page,isMobile,45,55,true);
    if(!isMobile) {
        // The browser may count a drag release as click one of a double-click.
        await shortcutFor(page).click({clickCount:2});
    }
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
});
