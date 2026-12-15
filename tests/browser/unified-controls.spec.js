import {test,expect} from '@playwright/test';
const purple='rgb(155, 112, 223)', fill='rgb(57, 37, 77)';
const grey='rgb(115, 115, 115) rgb(8, 8, 8)';
test('menu stays neutral on entry and return; pointer exit clears selection while keys highlight it',async({page,isMobile})=>{
 await page.goto('/#/menu');
 const items=page.locator('.menu-item');
 for(const item of await items.all()) await expect(item).toHaveCSS('color','rgb(255, 255, 255)');
 const founder=page.getByRole('menuitem',{name:'FOUNDER',exact:true});
 if(!isMobile) {
  await founder.hover();
  await expect(founder).toHaveCSS('color',purple);
  await expect(founder.locator('.menu-item-subtitle')).toHaveCSS('color',purple);
  await page.mouse.move(10,300);
  await expect(founder).toHaveCSS('color','rgb(255, 255, 255)');
 }
 await page.keyboard.press('ArrowDown');
 const selected=page.locator('.menu-list .is-selected');
 await expect(selected).toHaveCSS('color',purple);
 await expect(selected).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(selected).toHaveCSS('color','rgb(255, 255, 255)');
 await founder.click();
 await expect(page.locator('#founder-room')).toHaveClass(/is-open/);
 await page.locator('#founder-room .room-return').click();
 await page.mouse.move(10,300);
 for(const item of await items.all()) await expect(item).toHaveCSS('color','rgb(255, 255, 255)');
});
test('boxed navigation has purple border on focus and hover, filled purple while pressed, then returns to neutral',async({page,isMobile},info)=>{
 await page.goto('/#/founder/journey/architecture');
 const next=page.locator('#founder-experience').getByRole('button',{name:/NEXT/});
 await expect(next).toBeEnabled();
 await expect(next).toHaveCSS('color','rgb(255, 255, 255)');
 await expect(next).toHaveCSS('border-top-color','rgb(255, 255, 255)');
 await page.keyboard.press('Tab');
 await next.focus();
 await expect(next).toHaveCSS('color',purple);
 await expect(next).toHaveCSS('border-top-color',purple);
 await expect(next).toHaveCSS('outline-style','none');
 await next.blur();
 if(!isMobile) {
  await next.hover();
  await expect(next).toHaveCSS('border-top-color',purple);
  const box=await next.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await expect(next).toHaveCSS('background-color',fill);
  await expect(next).toHaveCSS('color','rgb(255, 255, 255)');
  await page.screenshot({path:info.outputPath('boxed-pressed.png')});
  await page.mouse.move(10,300);
  await page.mouse.up();
 } else {
  const session=await page.context().newCDPSession(page);
  const box=await next.boundingBox();
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]});
  await expect(next).toHaveCSS('background-color',fill);
  await expect(next).toHaveCSS('color','rgb(255, 255, 255)');
  await page.screenshot({path:info.outputPath('boxed-touch-pressed.png')});
  await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await session.detach();
 }
 await expect(next).toHaveCSS('background-color','rgb(0, 0, 0)');
 await expect(next).toHaveCSS('color','rgb(255, 255, 255)');
 const previous=page.locator('#founder-experience').getByRole('button',{name:/PREVIOUS/});
 await expect(previous).toBeDisabled();
 await expect(previous).not.toHaveCSS('background-color',fill);
});
test('all scroll surfaces share neutral journal-style scrollbars, including enquiry and reading rooms',async({page})=>{
 for(const route of ['/#/video-journal','/#/founder/mission','/#/behind-the-scenes','/products/forge-denim-jacket/']) {
  await page.goto(route);
  await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
  if(route.includes('video-journal')) await page.locator('#documentary-crt-archive-toggle').click();
  if(route.includes('mission')) await expect(page.locator('.founder-mission-terminal')).toBeVisible();
  if(route.includes('products')) await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
  const scrollables=await page.evaluate(()=>[...document.querySelectorAll('*')].filter(n=>{
   const s=getComputedStyle(n);return /auto|scroll/.test(s.overflowY)&&n.clientHeight>0;
  }).map(n=>({name:n.className,colour:getComputedStyle(n).scrollbarColor,width:getComputedStyle(n).scrollbarWidth})));
  expect(scrollables.length).toBeGreaterThan(0);
  for(const surface of scrollables){expect(surface.colour,surface.name).toBe(grey);expect(surface.width).toBe('auto');}
 }
});
