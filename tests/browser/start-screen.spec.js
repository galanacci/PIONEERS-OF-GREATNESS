import {test,expect} from '@playwright/test';

test('a fresh page plays the original muted boot video while waiting for the start click',async({page,isMobile},info)=>{
 await page.goto('/');
 await expect(page.getByRole('button',{name:'CLICK TO ENTER',exact:true})).toBeVisible();
 await expect(page.locator('.pog-launch-full-logo')).toBeVisible();
 await expect(page.locator('#pog-exe-shortcut')).toBeHidden();
 await expect(page.locator('#pog-launch-progress')).toBeHidden();
 await page.waitForTimeout(1200);
 await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
 await expect(page.locator('#founder-introduction')).not.toHaveClass(/is-open/);
 const video=page.locator('#pog-launch-loading-video');
 await expect(video).toHaveAttribute('src',isMobile?/pog-launch-loading-mobile-optimized.mp4$/:/pog-launch-loading-desktop-optimized.mp4$/);
 await expect.poll(()=>video.evaluate(n=>!n.paused&&n.currentTime>0)).toBe(true);
 expect(await video.evaluate(n=>n.muted&&n.loop)).toBe(true);
 expect(await page.locator('#site-ambience').evaluate(n=>n.paused)).toBe(true);
 await page.screenshot({path:info.outputPath('start-screen.png')});
});

test('click or tap enables audio and boots a returning visitor; Exit returns to the bouncing desktop',async({page,isMobile})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('pog:founder-introduction:v2','complete');
  window.__startGesture=false;
  window.addEventListener('pog:ambience-prime',()=>{window.__startGesture ||= navigator.userActivation.isActive;});
 });
 await page.goto('/');
 const video=page.locator('#pog-launch-loading-video');
 await expect.poll(()=>video.evaluate(n=>!n.paused&&n.readyState>=2)).toBe(true);
 await video.evaluate(n=>{window.__entryBootSeeks=0;n.addEventListener('seeking',()=>window.__entryBootSeeks++);});
 const start=page.getByRole('button',{name:'CLICK TO ENTER',exact:true});
 const logoBefore=await page.locator('.pog-launch-full-logo').boundingBox();
 if(isMobile)await start.tap();else await start.click();
 await expect(start).toBeHidden();
 await expect(page.locator('#pog-launch-progress')).toBeVisible();
 const logoAfter=await page.locator('.pog-launch-full-logo').boundingBox();
 for(const key of ['x','y','width','height']) expect(logoAfter[key]).toBeCloseTo(logoBefore[key],1);
 expect(await page.evaluate(()=>window.__entryBootSeeks)).toBe(0);
 await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
 await expect(page.locator('#pog-launch-loading')).toBeHidden();
 expect(await page.evaluate(()=>window.__startGesture)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.__pogAudioContext?.state)).toBe('running');
 await expect(page.locator('#founder-introduction')).not.toHaveClass(/is-open/);
 await page.clock.install();
 await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
 await expect(page.locator('#pog-exe-shortcut')).toBeVisible();
 await expect(start).toBeHidden();
 await page.clock.runFor(11000);
 await expect(page.locator('#pog-exe-group')).toHaveClass(/is-idle-drifting/);
 await page.keyboard.press('Tab');await page.locator('#pog-exe-shortcut').focus();await page.keyboard.press('Enter');
 await page.clock.runFor(5000);
 await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
 await expect(start).toBeHidden();
 await page.reload();
 await expect(start).toBeVisible();
});

test('Enter on the start button boots a first-time visitor into the poem with the existing delayed skip',async({page},info)=>{
 test.setTimeout(45000);
 await page.addInitScript(()=>localStorage.removeItem('pog:founder-introduction:v2'));
 await page.goto('/');
 await page.keyboard.press('Tab');
 const start=page.getByRole('button',{name:'CLICK TO ENTER',exact:true});
 await expect(start).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(page.locator('#founder-introduction')).toHaveClass(/is-open/);
 await expect(page.locator('#pog-launch-loading')).toBeHidden();
 await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-open/);
 const skip=page.locator('#founder-introduction-skip');
 await expect(skip).toBeHidden();
 await expect(skip).toBeVisible({timeout:8500});
 await skip.click();
 await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
 expect(await page.evaluate(()=>localStorage.getItem('pog:founder-introduction:v2'))).toBe('complete');
});

test('direct product and room links bypass the start screen',async({page})=>{
 for(const path of ['/products/forge-denim-vest/?colourway=camo','/#/founder']){
  await page.goto(path);
  await expect(page.locator('.world-room.is-open')).toBeVisible();
  await expect(page.locator('#pog-launch-start')).toBeHidden();
  await expect(page.locator('#pog-launch-loading')).toBeHidden();
  await expect(page.locator('#pog-exe-shortcut')).toBeHidden();
 }
});
