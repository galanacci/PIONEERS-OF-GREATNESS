import {expect} from '@playwright/test';

// Desktop-specific checks begin after the real entry/Exit path. The start
// screen and first-visit poem have their own dedicated entry-flow checks.
export async function returnToDesktop(page) {
    await page.evaluate(() => localStorage.setItem('pog:founder-introduction:v2','complete'));
    await page.getByRole('button',{name:'*CLICK TO ENTER*',exact:true}).click();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await expect(page.locator('#pog-exe-shortcut')).toBeVisible();
}
