import {test,expect} from '@playwright/test';

test.beforeEach(async({page},info)=>{
 if(info.project.name==='mobile')await page.setViewportSize({width:360,height:740});
 await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};
 });
});

test('expanded guide and address keep the action visible without covering content',async({page},info)=>{
 await page.goto('/products/forge-denim-jacket/?colourway=camo&payment-test=forge');
 await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
 const panel=page.locator('[data-collections-panel="enquiry"]');
 const next=page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true});
 const guide=panel.locator('.collections-size-guide');
 await guide.locator('summary').click();
 await expect(guide).toHaveAttribute('open');
 const scroll=panel.locator('.collections-order-scroll');
 const nav=panel.locator('.collections-order-navigation');
 const actionBefore=await nav.boundingBox();
 expect(actionBefore.y+actionBefore.height).toBeLessThanOrEqual(page.viewportSize().height);
 expect(actionBefore.y).toBeGreaterThan(0);
 const content=await scroll.boundingBox();
 expect(content.y+content.height).toBeLessThanOrEqual(actionBefore.y+1);
 await expect(next).toBeInViewport({ratio:1});
 await scroll.evaluate(n=>n.scrollTop=n.scrollHeight);
 expect(await nav.boundingBox()).toEqual(actionBefore);
 await page.screenshot({path:info.outputPath('expanded-guide-action.png')});
 await page.getByRole('button',{name:'Select size M',exact:true}).click();
 await next.click();
 await page.getByLabel('DELIVERY COUNTRY',{exact:true}).selectOption('US');
 await page.getByLabel('FULL NAME',{exact:true}).fill('Local QA');
 await page.getByLabel('ADDRESS LINE 1',{exact:true}).fill('10 Example Street');
 await page.getByLabel('TOWN / CITY / LOCALITY',{exact:true}).fill('New York');
 await page.getByLabel('POSTCODE / ZIP',{exact:false}).fill('10001');
 const notes=page.getByLabel('FIT QUESTIONS / ORDER NOTES (OPTIONAL)',{exact:true});
 await notes.fill('Size comparison test');
 await notes.scrollIntoViewIfNeeded();
 const field=await notes.boundingBox(),bar=await nav.boundingBox();
 expect(field.y+field.height).toBeLessThanOrEqual(bar.y+1);
 await page.getByRole('button',{name:'REVIEW YOUR ENQUIRY',exact:true}).click();
 await expect(panel.locator('.collections-order-review')).toContainText('Camo');
 await expect(page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true})).toBeInViewport({ratio:1});
 await page.getByRole('button',{name:'PREVIEW TEST ENQUIRY',exact:true}).click();
 await expect(page.getByRole('button',{name:'COPY TEST ENQUIRY',exact:true})).toBeInViewport({ratio:1});
 await expect(panel.locator('.collections-order-final-copy')).toContainText('Nothing has been sent');
});

test('colour comparison stays outside enquiry and size guide stays inside',async({page},info)=>{
 await page.goto('/products/forge-denim-jacket/?colourway=camo');
 const picker=page.getByLabel('Product colourway',{exact:true});
 await expect(picker).toHaveValue('camo');
 await expect(picker.locator('option:checked')).toHaveText('CAMO');
 const label=page.locator('.collections-gallery-colourway-label');
 await expect(label).toHaveText('CAMO');
 const back=page.locator('#collections-room .room-return');
 const labelBox=await label.boundingBox(),backBox=await back.boundingBox();
 expect(Math.abs(labelBox.y+labelBox.height/2-backBox.y-backBox.height/2)).toBeLessThan(1);
 expect(await back.evaluate(n=>getComputedStyle(n,'::after').fontSize)).toBe(await label.evaluate(n=>getComputedStyle(n).fontSize));
 await picker.selectOption('vintage-blue');
 await expect(page.locator('.collections-product-photo').first()).toHaveAttribute('src',/vintage-blue-front/);
 await expect(page).toHaveURL(/colourway=vintage-blue/);
 await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
 await page.screenshot({path:info.outputPath('gallery-colourway.png')});
 await page.getByRole('button',{name:'DETAILS',exact:true}).click();
 const details=page.locator('[data-collections-panel="details"]');
 await expect(details.locator('.collections-size-guide')).toHaveCount(0);
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
 await expect(page.getByLabel('COLOURWAY',{exact:true})).toHaveValue('vintage-blue');
 await expect(page.locator('[data-collections-panel="enquiry"] .collections-size-guide')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(picker).toHaveValue('vintage-blue');
 await page.goto('/products/forge-denim-vest/?colourway=all-black');
 await expect(picker).toHaveValue('all-black');
 await picker.selectOption('camo');
 await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).click();
 await expect(page.getByLabel('COLOURWAY',{exact:true})).toHaveValue('camo');
});

test('menu subtitle, eight silhouettes, keyboard marker and page zoom stay quiet',async({page})=>{
 await page.goto('/#/menu');
 await expect(page.locator('#collections-menu-subtitle')).toHaveText('FORGE DENIM JACKET & VEST · MADE TO ORDER');
 await expect(page.getByRole('menuitem',{name:'COLLECTIONS',exact:true})).toBeVisible();
 expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain('maximum-scale=1, user-scalable=no');
 await expect(page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).locator('#collections-menu-subtitle')).toBeVisible();
 await page.getByRole('menuitem',{name:'COLLECTIONS',exact:true}).click();
 const cards=page.locator('.collections-model-card');
 await expect(cards).toHaveCount(8);
 await page.keyboard.press('Tab'); await cards.first().focus();
 await expect.poll(()=>cards.first().evaluate(n=>getComputedStyle(n,'::after').opacity)).toBe('1');
 expect(await cards.first().evaluate(n=>getComputedStyle(n,'::after').backgroundColor)).toBe('rgb(155, 112, 223)');
 await expect(cards.first()).toHaveCSS('outline-style','none');
 await cards.first().press('Enter');
 await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM JACKET');
});

test('diary product links identify the garment and exclude jeans or general entries',async({page},info)=>{
 for(const [id,slug] of [['17984041317084170','forge-denim-jacket'],['18117034688494443','forge-denim-vest'],['18141892564509490',null]]){
  await page.goto(`/#/behind-the-scenes/${id}`);
  await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
  const piece=page.locator('.field-note-viewer-piece');
  const entry=page.locator('.field-note-viewer-link');
  await expect(entry).toHaveCSS('color','rgb(255, 255, 255)');
  await expect(entry).toHaveCSS('text-decoration-line','underline');
  await expect(page.locator('.field-note-viewer-meta time')).toHaveCSS('color','rgb(255, 255, 255)');
  if(info.project.name==='desktop'){
   await entry.hover();await expect(entry).toHaveCSS('color','rgb(155, 112, 223)');
   await page.mouse.move(0,0);
   await entry.focus();await expect(entry).toHaveCSS('color','rgb(255, 255, 255)');
  }
  if(slug){
   await expect(piece).toBeVisible();
   await expect(piece).toHaveAttribute('href',`/products/${slug}/`);
   await expect(page.locator('.field-note-viewer-link')).toHaveAttribute('href',/^https:\/\/www.instagram.com\/p\//);
   const box=await piece.boundingBox();
   expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width);
   if(slug==='forge-denim-jacket'){
    await page.screenshot({path:info.outputPath('diary-piece-link.png')});
    await piece.click();
    await expect(page.locator('#collections-product-title')).toHaveText('FORGE DENIM JACKET');
    await page.goBack();
    await expect(page.locator('.field-note-viewer-piece')).toBeVisible();
   }
  }else await expect(piece).toBeHidden();
 }
});
