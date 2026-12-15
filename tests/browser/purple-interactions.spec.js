import {test,expect} from '@playwright/test';
import {returnToDesktop} from './helpers/desktop.js';
const purple='rgb(155, 112, 223)';
async function colourOnly(control) {
 await expect(control).toHaveCSS('color',purple);
 await expect(control).toHaveCSS('outline-style','none');
 await expect(control).toHaveCSS('box-shadow','none');
}
test('launcher artwork and label use colour for hover, touch and keyboard selection',async({page,isMobile},info)=>{
 await page.goto('/');
 await returnToDesktop(page);
 const shortcut=page.locator('#pog-exe-shortcut');
 await expect(shortcut).toBeVisible();
 if(!isMobile) await shortcut.hover();
 else await shortcut.evaluate(n=>n.classList.add('is-touch-feedback'));
 await colourOnly(shortcut);
 await expect(shortcut).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
 const icon=shortcut.locator('.pog-exe-icon');
 await expect(icon).toHaveCSS('background-color',purple);
 await expect(icon).toHaveCSS('mask-mode','luminance');
 await page.mouse.move(0,0);
 await page.keyboard.press('Tab');
 await shortcut.focus();
 await colourOnly(shortcut);
 await page.screenshot({path:info.outputPath('purple-launcher.png')});
});
test('keyboard menu selection includes its subtitle without a box',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('pog:opening-complete')));
 const menu=page.getByRole('menuitem',{name:'COLLECTIONS',exact:true});
 await page.keyboard.press('ArrowUp');
 await page.keyboard.press('ArrowUp');
 await colourOnly(menu);
 await expect(menu.locator('.menu-item-subtitle')).toHaveCSS('color',purple);
 await expect(menu).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
});
test('product actions, enquiry input and Back use purple; models retain zoom and original artwork',async({page,isMobile},info)=>{
 await page.route('**/*-geometry.glb',route=>route.abort());
 await page.goto('/#/collections');
 const card=page.locator('.collections-model-groups .collections-model-card').first();
 await expect(card).toBeVisible();
 await page.keyboard.press('Tab');
 await card.focus();
 await expect(card).toHaveCSS('outline-style','none');
 await expect(card.locator('img')).toHaveCSS('filter','none');
 await expect.poll(()=>card.locator('img').evaluate(n=>getComputedStyle(n).transform)).toMatch(/1\.15/);
 await card.click();
 const action=page.getByRole('button',{name:'Made-to-order enquiry',exact:true});
 await expect(action).toBeVisible();
 await action.focus();
 await colourOnly(action);
 await expect(action).toHaveCSS('border-top-color',purple);
 await action.click();
 const country=page.locator('[data-collections-panel="enquiry"] select').first();
 await country.focus();
 await colourOnly(country);
 await expect(country).toHaveCSS('-webkit-text-fill-color',purple);
 if(isMobile) await expect(country).not.toHaveCSS('border-top-color',purple);
 else await expect(country).toHaveCSS('border-top-color',purple);
 const back=page.locator('#collections-room > .collections-content > .room-return');
 await back.focus();
 await colourOnly(back);
 await expect.poll(()=>back.evaluate(n=>getComputedStyle(n,'::before').backgroundColor)).toBe(purple);
 await page.screenshot({path:info.outputPath('purple-enquiry.png')});
});
for(const room of ['founder','behind-the-scenes','video-journal']) {
 test(`${room} controls use colour-only keyboard feedback`,async({page})=>{
  await page.goto(`/#/${room}`);
  await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
  let control;
  if(room==='founder') {
   await page.locator('[data-founder-section="mission"]').click();
   control=page.locator('#founder-experience').getByRole('button',{name:'MENU',exact:true});
  } else if(room==='behind-the-scenes') control=page.locator('.field-note-card').first();
  else {
   await page.locator('#documentary-crt-archive-toggle').click();
   control=page.locator('.documentary-crt-episode-option').first();
  }
  await expect(control).toBeVisible();
  await page.keyboard.press('Tab');
  await control.focus();
  await colourOnly(control);
 });
}
