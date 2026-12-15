import {test,expect} from '@playwright/test';

const observeReturn = page => page.evaluate(()=>{
    window.__returnFrames=[];
    window.addEventListener('pog:room-closed',()=>{
        const started=performance.now();
        const sample=()=>{
            window.__returnFrames.push({
                menu:Number(getComputedStyle(document.querySelector('#menu-overlay')).opacity),
                shortcut:getComputedStyle(document.querySelector('#pog-exe-shortcut')).visibility,
                hint:getComputedStyle(document.querySelector('#pog-exe-hint')).visibility
            });
            if(performance.now()-started<350)requestAnimationFrame(sample);else window.__returnSampleDone=true;
        };
        requestAnimationFrame(sample);
    },{once:true});
});
const expectNoFlash = async page => {
    await page.waitForFunction(()=>window.__returnSampleDone);
    const frames=await page.evaluate(()=>window.__returnFrames);
    expect(frames.length).toBeGreaterThan(1);
    expect(frames.every(f=>f.menu>=.999)).toBe(true);
    expect(frames.every(f=>f.shortcut==='hidden'&&f.hint==='hidden')).toBe(true);
    await expect(page.locator('#menu-overlay')).not.toHaveClass(/is-opening/);
};

test.beforeEach(async({page,browserName})=>{
    test.setTimeout(browserName==='webkit'?90000:45000);
    await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};
    });
    await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'<body>Video</body>',contentType:'text/html'}));
});

for(const section of ['journey','code','mission'])test(`Founder ${section} MENU has no desktop flash on click or keyboard`,async({page},info)=>{
    await page.goto('/#/founder',{waitUntil:'domcontentloaded'});
    await page.locator(`[data-founder-section="${section}"]`).click();
    const menu=page.locator('#founder-experience').getByRole('button',{name:'MENU',exact:true});
    await observeReturn(page);
    if(info.project.name==='mobile')await menu.tap();else await menu.click();
    await expectNoFlash(page);
    await page.getByRole('menuitem',{name:'FOUNDER',exact:true}).click();
    await page.locator(`[data-founder-section="${section}"]`).click();
    await page.evaluate(()=>{window.__returnSampleDone=false;});await observeReturn(page);
    await menu.focus();await page.keyboard.press('Enter');
    await expectNoFlash(page);
});

for(const [route,room] of [['founder','founder-room'],['video-journal/XZ4CM-SnohY','documentary-room'],['behind-the-scenes','field-notes-room'],['collections','collections-room']])test(`${room} Back returns to an opaque menu with the desktop hidden`,async({page},info)=>{
    await page.goto('/#/'+route,{waitUntil:'domcontentloaded'});
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden',{timeout:12000});
    await observeReturn(page);
    const back=page.locator(`#${room} .room-return`).first();
    if(info.project.name==='mobile')await back.tap();else await back.click();
    await expectNoFlash(page);
});

test('browser Back to the menu never exposes the desktop',async({page})=>{
    await page.goto('/#/menu');
    await page.getByRole('menuitem',{name:'FOUNDER',exact:true}).click();
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
    await observeReturn(page);await page.goBack();
    await expectNoFlash(page);
});

test('fresh homepage waits for entry and intentional EXIT reveals the desktop shortcut',async({page})=>{
    await page.goto('/');
    const shortcut=page.locator('#pog-exe-shortcut');
    await expect(shortcut).toBeHidden();
    await expect(page.getByRole('button',{name:'*CLICK TO ENTER*',exact:true})).toBeVisible();
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('pog:opening-complete')));
    await expect(shortcut).toBeHidden();
    await page.getByRole('menuitem',{name:'EXIT',exact:true}).click();
    await expect(shortcut).toBeVisible();
    await expect(page.locator('#pog-desktop')).toHaveCSS('visibility','visible');
});
