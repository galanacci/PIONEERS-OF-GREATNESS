import {test,expect} from '@playwright/test';
const purple='rgb(155, 112, 223)', fill='rgb(57, 37, 77)';
test('desktop colourway and country menus use purple options and preserve the enquiry state',async({page,isMobile},info)=>{
 await page.goto('/products/forge-denim-jacket/');
 const gallery=page.getByLabel('Product colourway',{exact:true});
 await expect(gallery).toHaveValue('indigo-blue');
 if(isMobile) {
  await expect(gallery).not.toHaveCSS('appearance','base-select');
  await gallery.selectOption('camo');
 } else {
  await expect(gallery).toHaveCSS('appearance','base-select');
  await gallery.click();
  await expect.poll(()=>gallery.evaluate(n=>n.matches(':open'))).toBe(true);
  const camo=gallery.getByRole('option',{name:'CAMO',exact:true});
  await camo.hover();
  await expect(camo).toHaveCSS('color',purple);
  await expect(camo).toHaveCSS('border-top-color',purple);
  await expect(gallery.locator('option:checked')).toHaveCSS('background-color',fill);
  await page.screenshot({path:info.outputPath('colourway-purple-picker.png')});
  await camo.click();
 }
 await expect(gallery).toHaveValue('camo');
 await expect(page.locator('.collections-product-images img').first()).toHaveAttribute('alt',/camo/i);
 await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
 const orderColour=page.locator('#collections-order-colourway');
 await expect(orderColour).toHaveValue('camo');
 if(!isMobile) {
  await expect(orderColour).toHaveCSS('appearance','base-select');
  await orderColour.click();
  await expect(orderColour.locator('option:checked')).toHaveCSS('background-color',fill);
  await page.keyboard.press('Escape');
 }
 await page.getByRole('button',{name:'Select size M',exact:true}).click();
 await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).click();
 const country=page.getByLabel('DELIVERY COUNTRY',{exact:true});
 if(isMobile) await country.selectOption('FR');
 else {
  await expect(country).toHaveCSS('appearance','base-select');
  await country.click();
  const france=country.getByRole('option',{name:'France',exact:true});
  await france.scrollIntoViewIfNeeded();
  await france.hover();
  await expect(france).toHaveCSS('color',purple);
  await france.click();
  await expect(country.locator('option:checked')).toHaveCSS('background-color',fill);
  await country.focus();await country.press('Space');
  await expect.poll(()=>country.evaluate(n=>n.matches(':open'))).toBe(true);
  const last=await country.locator('option').last().getAttribute('value');
  await page.keyboard.press('End');await page.keyboard.press('Enter');
  await expect(country).toHaveValue(last);
  await country.selectOption('FR');await country.press('Space');
  await expect.poll(()=>country.evaluate(n=>n.matches(':open'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(()=>country.evaluate(n=>n.matches(':open'))).toBe(false);
  await expect(country).toBeVisible();
 }
 await expect(country).toHaveValue('FR');
 await expect(orderColour).toHaveValue('camo');
});
test('Journal year picker shares option styles and keeps its filter functional',async({page,isMobile},info)=>{
 await page.goto('/#/video-journal');
 await page.locator('#documentary-crt-archive-toggle').click();
 const year=page.getByLabel('Filter Video Journal episodes by year');
 await expect(year).toBeVisible();
 const target=await year.locator('option').last().getAttribute('value');
 if(isMobile) await year.selectOption(target);
 else {
  await expect(year).toHaveCSS('appearance','base-select');
  await year.click();
  const option=year.locator('option').last();
  await option.hover();
  await expect(option).toHaveCSS('color',purple);
  await expect(year.locator('option:checked')).toHaveCSS('background-color',fill);
  await page.screenshot({path:info.outputPath('journal-purple-picker.png')});
  await option.click();
 }
 await expect(year).toHaveValue(target);
 await expect(page.locator('.documentary-crt-episode-option').first()).toBeVisible();
});
