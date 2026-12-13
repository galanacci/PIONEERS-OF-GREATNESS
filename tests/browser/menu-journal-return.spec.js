import {test,expect} from '@playwright/test';

test('leaving during journal startup cannot restore a hidden player or swallow the next menu action',async({page},info)=>{
 await page.route('**/video-journal-scene.js',route=>route.fulfill({contentType:'application/javascript',body:`
 export function mountVideoJournalScene(host,hooks){
  const scene={loaded:true,reset(){},detach(){},beginEntrance(){},beginPlayback(){window.__journalPlayback=(window.__journalPlayback||0)+1;},boot(){return new Promise(resolve=>{window.__finishJournalBoot=resolve;});},attach(){}};
  queueMicrotask(()=>hooks.onReady());return scene;
 }`}));
 await page.goto('/#/menu');
 const activate=async locator=>info.project.name==='mobile'?locator.tap():locator.click();
 await activate(page.getByRole('menuitem',{name:'VIDEO JOURNAL',exact:true}));
 await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
 await expect.poll(()=>page.evaluate(()=>typeof window.__finishJournalBoot)).toBe('function');
 await activate(page.locator('#documentary-room .room-return'));
 await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
 await page.evaluate(()=>window.__finishJournalBoot());
 await expect(page.locator('#documentary-crt-player')).not.toHaveClass(/is-playing/);
 await expect(page.locator('#documentary-crt-player')).toHaveAttribute('aria-hidden','true');
 expect(await page.evaluate(()=>window.__journalPlayback||0)).toBe(0);
 await activate(page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}));
 await expect(page.locator('#collections-room')).toHaveClass(/is-open/);
 await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
 await activate(page.locator('#collections-room .room-return'));
 await activate(page.getByRole('menuitem',{name:'JOIN THE MOVEMENT',exact:true}));
 await expect(page.locator('.menu-waitlist')).toBeVisible();
 await expect(page.locator('.menu-signup-note')).toHaveCount(0);
 await page.keyboard.press('Escape');
 await expect(page.getByRole('menuitem',{name:'EXIT',exact:true})).toHaveText('EXIT');
 await expect(page.locator('#exit-menu-subtitle')).toHaveCount(0);
});
