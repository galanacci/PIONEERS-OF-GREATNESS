import {test, expect} from '@playwright/test';

test('a first visit opens the poem directly and returns via loading on the next visit', async ({page}) => {
    // The first visit must work even when the browser denies unprompted playback.
    await page.addInitScript(() => {
        HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'));
    });
    await page.goto('/');
    await expect(page.locator('#founder-introduction')).toHaveClass(/is-open/);
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','hidden');
    const skip = page.locator('#founder-introduction-skip');
    await expect(skip).toBeVisible({timeout:9000});
    await skip.click();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    expect(await page.evaluate(() => localStorage.getItem('pog:founder-introduction:v2'))).toBe('complete');
    await page.reload();
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/, {timeout:7000});
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expect(page.locator('#founder-introduction')).not.toHaveClass(/is-open/);
});

test('returning visitors boot once; EXIT leaves the desktop ready for keyboard relaunch', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('pog:founder-introduction:v2','complete'));
    await page.goto('/');
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','hidden');
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/, {timeout:7000});
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','visible');
    await expect(page.locator('#pog-exe-shortcut')).toBeFocused();
    await expect(page.locator('html')).not.toHaveClass(/site-entry-pending/);
    await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
    await page.keyboard.press('Enter');
    await expect(page.locator('#pog-launch-loading')).toBeVisible();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/, {timeout:7000});
});

test('fresh direct content links bypass both poem and loading, and EXIT clears the menu route', async ({page}) => {
    await page.goto('/#/behind-the-scenes/18119049950027239');
    await expect(page.locator('#field-notes-room')).toHaveClass(/is-entry-open/);
    await expect(page.locator('#founder-introduction')).not.toHaveClass(/is-open/);
    await expect(page.locator('#pog-launch-loading')).toBeHidden();
    await expect(page.locator('#room-transition')).not.toHaveClass(/is-active/);
    await page.getByRole('button',{name:'Return to Behind The Scenes entries',exact:true}).click();
    await expect(page.locator('#field-notes-room')).not.toHaveClass(/is-entry-open/);
    await page.locator('.field-notes-content > .room-return').click();
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','visible');
});
