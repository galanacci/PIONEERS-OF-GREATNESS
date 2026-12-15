import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.menu-info-trigger')).toBeHidden();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
});

test('information opens without shifting the menu and closes by cross, Escape and backdrop', async ({ page }) => {
    const trigger = page.locator('.menu-info-trigger');
    const dialog = page.locator('#menu-info-dialog');
    const menuBox = await page.locator('.menu-list').boundingBox();
    const triggerBox = await trigger.boundingBox();
    expect(triggerBox.x).toBeLessThan(60);
    const audioBox = await page.locator(".audio-toggle").boundingBox();
    expect(Math.abs(triggerBox.y + triggerBox.height / 2 - audioBox.y - audioBox.height / 2)).toBeLessThan(1);
    await expect(trigger).toHaveText("");
    if (!(await page.evaluate(() => matchMedia('(hover: none)').matches))) {
        await trigger.hover();
        await expect(trigger).toHaveCSS('color', 'rgb(155, 112, 223)');
        await expect(trigger).toHaveCSS('border-top-width', '0px');
        await expect(trigger).toHaveCSS('outline-style', 'none');
    }
    await trigger.click();
    await expect(trigger).toHaveCSS('border-top-width', '0px');
    await expect(trigger).toHaveCSS('outline-style', 'none');
    await expect(trigger).toHaveCSS('box-shadow', 'none');
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toContainText('THIS RIPPLE WILL BE A TSUNAMI');
    await expect(dialog).toContainText('Founded by GALANA©CI');
    await expect(dialog.getByRole('link', { name: 'GALANA©CI', exact: true })).toHaveAttribute('href', 'https://www.instagram.com/galanacci/');
    await expect(dialog.getByRole('link', { name: 'GALANA©CI', exact: true })).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(dialog.locator('#menu-info-description')).toHaveText('PIONEERS OF GREATNESS is a humanwear brand shaped by boxing philosophy. Rooted in discipline, resilience and the pursuit of greatness, it carries the spirit of a fighter beyond the ring through fashion, art and storytelling.');
    await expect(dialog.locator('.menu-info-body > p').nth(1)).toHaveText('Founded by GALANA©CI, whose path moved from architecture into fashion, PoG is built through hands-on craft and building in public.');
    await expect(dialog.locator('a[href="https://www.instagram.com/pioneersofgreatness/"]')).toHaveCount(1);
    await expect(dialog.locator('a[href^="https://www.youtube.com/playlist?list=PL_UEBZlt-mUL5Hc2zGP4_Xsr6ayZAtWs3"]')).toHaveCount(1);
    await expect(dialog.locator('a[href="mailto:service@pioneersofgreatness.com"]')).toHaveCount(1);
    expect(await page.locator('.menu-list').boundingBox()).toEqual(menuBox);
    const box = await dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height);
    await page.getByRole('button', { name:'Close information' }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    await trigger.click();
    await page.mouse.click(4, 4);
    await expect(dialog).toBeHidden();
});

test('keyboard reaches INFO, opens only information and traps focus', async ({ page }) => {
    await page.keyboard.press('Tab');
    await expect(page.locator('.audio-toggle')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.menu-info-trigger')).toBeFocused();
    await expect(page.locator('.menu-info-trigger')).toHaveCSS('color', 'rgb(155, 112, 223)');
    await expect(page.locator('.menu-info-trigger')).toHaveCSS('outline-style', 'none');
    await expect(page.locator('.menu-info-symbol')).toHaveCSS('filter', 'none');
    await page.keyboard.press('Enter');
    await expect(page.locator('#menu-info-dialog')).toBeVisible();
    await expect(page.locator('.menu-waitlist')).toBeHidden();
    for(let i=0;i<8;i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement.closest('#menu-info-dialog'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.audio-toggle')).toBeFocused();
});

test('information stays out of signup and closes when entering a room', async ({ page }) => {
    await page.getByRole('menuitem', { name:'JOIN THE MOVEMENT' }).click();
    await expect(page.locator('.menu-info-trigger')).toBeHidden();
    await page.keyboard.press('Escape');
    await page.locator('.menu-info-trigger').click();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pog:open-room', {detail:{roomId:'founder-room'}})));
    await expect(page.locator('#menu-info-dialog')).toBeHidden();
    await expect(page.locator('.menu-info-trigger')).toBeHidden();
});
