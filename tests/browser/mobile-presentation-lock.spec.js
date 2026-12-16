import {test,expect} from '@playwright/test';
import fs from 'node:fs';

const notes=JSON.parse(fs.readFileSync(new URL('../../data/field-notes.json',import.meta.url)));
const entry=notes.notes.find(note=>note.images.length>1);

test.beforeEach(async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return String(type).includes('webgl')?null:original.call(this,type,...args);
  };
 });
});

test('desktop context-menu policy stays unchanged',async({page,isMobile})=>{
 test.skip(isMobile,'Existing desktop policy');
 await page.goto('/');
 expect(await page.locator('#pog-launch-start').evaluate(node=>node.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})))).toBe(false);
});

test('mobile long-press is blocked throughout the landing, menu and every room',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile-only presentation policy');
 for(const route of ['/', '/#/menu','/#/founder','/#/video-journal','/#/collections','/#/behind-the-scenes',`/#/behind-the-scenes/${entry.id}`]){
  await page.goto(route);
  await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
  const controls=await page.evaluate(()=>{
   const targets=[...document.querySelectorAll('img,a,button,p,h1,h2')].filter(node=>node.getClientRects().length);
   return targets.map(node=>({
    tag:node.tagName,
    selection:getComputedStyle(node).userSelect,
    callout:CSS.supports('-webkit-touch-callout','none')?getComputedStyle(node).getPropertyValue('-webkit-touch-callout'):'unsupported',
    menuAllowed:node.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,composed:true})),
    dragAllowed:node.dispatchEvent(new Event('dragstart',{bubbles:true,cancelable:true,composed:true})),
   }));
  });
  expect(controls.length,route).toBeGreaterThan(0);
  for(const result of controls){
   expect(result.selection,`${route} ${result.tag}`).toBe('none');
   expect(result.callout).toMatch(/^(none|unsupported)$/);
   expect(result.menuAllowed).toBe(false);
   expect(result.dragAllowed).toBe(false);
  }
 }
});

test('mobile cards still open with one tap and enquiry fields retain native editing',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile native editing exception');
 await page.goto('/#/collections');
 const card=page.locator('.collections-model-groups .collections-model-card').first();
 await expect(card).toBeVisible();
 await card.tap();
 await expect(page.getByRole('button',{name:'Made-to-order enquiry',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Made-to-order enquiry',exact:true}).tap();
 const colour=page.getByLabel('COLOURWAY',{exact:true});
 await colour.selectOption('camo');
 await expect(colour).toHaveValue('camo');
 expect(await colour.evaluate(node=>node.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})))).toBe(true);
 await page.getByRole('button',{name:'Select size M',exact:true}).tap();
 await page.getByRole('button',{name:'CONTINUE TO DELIVERY ADDRESS',exact:true}).tap();
 const name=page.getByLabel('FULL NAME',{exact:true});
 await name.fill('Test Customer');
 await expect(name).toHaveCSS('user-select','text');
 const selection=await name.evaluate(node=>{
  node.setSelectionRange(0,4);
  return {text:node.value.slice(node.selectionStart,node.selectionEnd),menuAllowed:node.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))};
 });
 expect(selection).toEqual({text:'Test',menuAllowed:true});
});

test('mobile image swipes and scrolling remain available without native image dragging',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile gallery and scroll behavior');
 await page.goto(`/#/behind-the-scenes/${entry.id}`);
 const viewer=page.locator('.field-note-viewer');
 await expect(viewer).toBeVisible();
 await expect(viewer).toHaveCSS('touch-action','pan-y');
 await viewer.dispatchEvent('pointerdown',{pointerId:7,pointerType:'touch',isPrimary:true,button:0,clientX:260,clientY:300});
 await viewer.dispatchEvent('pointerup',{pointerId:7,pointerType:'touch',isPrimary:true,button:0,clientX:160,clientY:302});
 await expect(page.locator('.field-note-viewer-background')).toHaveAttribute('src',entry.images[1]);
 expect(await viewer.evaluate(node=>{
  const event=new Event('touchmove',{bubbles:true,cancelable:true});
  Object.defineProperty(event,'touches',{value:[{}]});
  return node.dispatchEvent(event);
 })).toBe(true);
});

test('long-press guard includes composed events from 3D shadow content',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile shadow-DOM context menu protection');
 await page.goto('/#/collections');
 expect(await page.evaluate(()=>{
  const host=document.createElement('div');document.body.append(host);
  const shadow=host.attachShadow({mode:'open'});
  const image=document.createElement('img');shadow.append(image);
  const allowed=image.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,composed:true}));
  host.remove();return allowed;
 })).toBe(false);
});
