import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const archive = JSON.parse(await readFile('data/documentary.json','utf8')).episodes.sort((a,b)=>new Date(b.publishedAt)-new Date(a.publishedAt));
const episode = archive[5];
const routeFor = id => `/#/video-journal/${id}`;
const player = page => page.locator('#documentary-crt-player iframe');
const environment = page => page.locator('#documentary-environment');
const still = page => page.locator('#documentary-workspace-still');
const choose = async (page, index) => {
    await page.locator('#documentary-crt-archive-toggle').click();
    const year = String(new Date(archive[index].publishedAt).getFullYear());
    await page.getByLabel('Filter Video Journal episodes by year').selectOption(year);
    await page.locator(`[data-episode-index="${index}"]`).click();
    await expect(player(page)).toHaveAttribute('src',new RegExp(archive[index].videoId));
    await page.getByRole('button',{name:'Close episodes',exact:true}).click();
    await expect(page.locator('#documentary-crt-archive-toggle')).toBeEnabled();
};
const disableWebGL = page => page.addInitScript(()=>{
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args){ return /webgl/i.test(type)?null:get.call(this,type,...args); };
});

test.beforeEach(async({page,browserName},info)=>{
    test.setTimeout(browserName==='webkit'?90000:45000);
    if(info.project.name!=='desktop')await page.setViewportSize({width:390,height:844});
    // Deterministic embedded player: verify frame identity/time survives an
    // upgrade without relying on YouTube availability or sending playback data.
    await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:`
        <body style="margin:0;background:#090909;color:white"><button onclick="window.currentTime=37;this.textContent='PLAYING'">PLAY</button>
        <script>window.currentTime=0;</script></body>`}));
});

test('WebGL-disabled direct episode supports the player, archive, Previous/Next, history and single-tap menu',async({page},info)=>{
    await disableWebGL(page);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(routeFor(episode.videoId));
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','unavailable');
    await expect(still(page)).toBeVisible();
    await expect.poll(()=>still(page).evaluate(n=>n.complete&&n.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('#documentary-scene-status')).toBeEmpty();
    const box=await page.locator('#documentary-crt-player').boundingBox();
    expect(box.width).toBeGreaterThan(240);expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width+1);
    await page.frameLocator('#documentary-crt-player iframe').getByRole('button',{name:'PLAY',exact:true}).click();
    for(const id of ['previous','next','archive-toggle'])await expect(page.locator(`#documentary-crt-${id}`)).toBeInViewport({ratio:1});
    await page.locator('#documentary-crt-previous').click();
    await expect(player(page)).toHaveAttribute('src',new RegExp(archive[6].videoId));
    await expect(page.locator('#documentary-crt-next')).toBeEnabled();
    await page.locator('#documentary-crt-next').click();
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
    await expect(page.locator('#documentary-crt-archive-toggle')).toBeEnabled();
    await choose(page,8);
    await page.goBack();
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
    await page.screenshot({path:info.outputPath('still-first-fallback.png')});
    await page.locator('#documentary-room .room-return').click();
    const menu=page.getByRole('menuitem',{name:'JOIN THE MOVEMENT',exact:true});
    if(info.project.name==='desktop')await menu.click();else await menu.tap();
    await expect(page.locator('.menu-waitlist')).toBeVisible();
    await expect(page.locator('#documentary-crt-player')).not.toHaveClass(/is-playing/);
    expect(errors).toEqual([]);
});

test('stills and controls work before geometry; framed upgrade preserves the live iframe and playback position',async({page},info)=>{
    let release;const held=new Promise(resolve=>release=resolve);
    await page.route('**/workspace-scan-optimized.glb',async route=>{await held;await route.continue();});
    const modelRequest=page.waitForRequest('**/workspace-scan-optimized.glb');
    await page.goto(routeFor(episode.videoId));
    await modelRequest;
    await expect(player(page)).toBeVisible();
    await expect(page.locator('#documentary-crt-controls')).toBeVisible();
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    await expect.poll(()=>still(page).evaluate(n=>n.complete&&n.naturalWidth)).toBeGreaterThan(0);
    await player(page).evaluate(n=>window.__originalJournalFrame=n);
    await page.frameLocator('#documentary-crt-player iframe').getByRole('button',{name:'PLAY',exact:true}).click();
    const before=await page.locator('#documentary-crt-player').boundingBox();
    await page.evaluate(()=>{
        window.__journalEntranceHeights=[];
        new MutationObserver(()=>{
            if(document.querySelector('#documentary-environment').dataset.workspaceUpgrade==='entering')
                window.__journalEntranceHeights.push(document.querySelector('#documentary-crt-player').getBoundingClientRect().height);
        }).observe(document.querySelector('#documentary-environment'),{attributes:true,attributeFilter:['style']});
    });
    release();
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','3d',{timeout:12000});
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','ready',{timeout:8000});
    await expect(page.locator('#documentary-scene canvas')).toHaveAttribute('data-camera-mode','settled');
    const after=await page.locator('#documentary-crt-player').boundingBox();
    const heights=await page.evaluate(()=>window.__journalEntranceHeights);
    expect(heights.length).toBeGreaterThan(1);
    expect(after.height).toBeGreaterThan(Math.min(...heights)*1.05);
    for(const key of ['x','y','width','height'])expect(Math.abs(before[key]-after[key])).toBeLessThanOrEqual(2);
    expect(await player(page).evaluate(n=>n===window.__originalJournalFrame)).toBe(true);
    expect(await page.frameLocator('#documentary-crt-player iframe').locator('body').evaluate(()=>window.currentTime)).toBe(37);
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
    await page.screenshot({path:info.outputPath('still-first-upgraded.png')});
    // A lost context returns to the still, without unloading the iframe.
    await page.locator('#documentary-scene canvas').dispatchEvent('webglcontextlost',{cancelable:true});
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    expect(await player(page).evaluate(n=>n===window.__originalJournalFrame)).toBe(true);
    expect(await page.frameLocator('#documentary-crt-player iframe').locator('body').evaluate(()=>window.currentTime)).toBe(37);
    await page.locator('#documentary-room .room-return').click();
    await page.getByRole('menuitem',{name:'VIDEO JOURNAL',exact:true}).click();
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','unavailable');
    await expect(player(page)).toBeVisible();
});

for (const asset of ['video-journal-scene.js*','workspace-scan-optimized.glb']) {
 test(`a failed ${asset} leaves a functional still and episode switching`,async({page})=>{
    await page.route('**/'+asset,route=>route.abort());
    await page.goto(routeFor(episode.videoId));
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','unavailable');
    await choose(page,9);
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    await expect(player(page)).toBeVisible();
 });
}

test('a timed-out scene cannot replace the still late; the next visit can use the finished scene',async({page})=>{
    let release;const held=new Promise(resolve=>release=resolve);
    await page.route('**/workspace-scan-optimized.glb',async route=>{await held;await route.continue();});
    const requested=page.waitForRequest('**/workspace-scan-optimized.glb');
    await page.goto(routeFor(episode.videoId));await requested;
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','timeout',{timeout:12000});
    await player(page).evaluate(n=>window.__originalJournalFrame=n);
    const completed=page.waitForResponse('**/workspace-scan-optimized.glb');release();await completed;
    await choose(page,7);
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    await page.locator('#documentary-room .room-return').click();
    await page.getByRole('menuitem',{name:'VIDEO JOURNAL',exact:true}).click();
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','3d',{timeout:12000});
    await expect(player(page)).toHaveAttribute('src',new RegExp(archive[7].videoId));
});

test('leaving and re-entering while geometry loads keeps one current player and no ghost controls',async({page})=>{
    let release;const held=new Promise(resolve=>release=resolve);
    await page.route('**/workspace-scan-optimized.glb',async route=>{await held;await route.continue();});
    const requested=page.waitForRequest('**/workspace-scan-optimized.glb');
    await page.goto(routeFor(episode.videoId));await requested;
    await page.locator('#documentary-room .room-return').click();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
    await expect(player(page)).toHaveCount(0);
    await page.getByRole('menuitem',{name:'VIDEO JOURNAL',exact:true}).click();
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
    release();
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','3d',{timeout:12000});
    await expect(player(page)).toHaveCount(1);await expect(page.locator('#documentary-scene canvas')).toHaveCount(1);
    await page.locator('#documentary-room .room-return').click();
    await page.getByRole('menuitem',{name:'FOUNDER',exact:true}).click();
    await expect(page.locator('#founder-room')).toHaveClass(/is-open/);
    await expect(page.locator('#documentary-crt-controls')).toBeHidden();
});

test('a slow connection releases the playable still without waiting for the model',async({page,browserName})=>{
    test.skip(browserName!=='chromium','Chromium network throttling; Safari fallback is checked separately.');
    const session=await page.context().newCDPSession(page);
    await session.send('Network.enable');
    await session.send('Network.setCacheDisabled',{cacheDisabled:true});
    await session.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:50000});
    // The unrelated main-menu movie must not dominate a Journal connection test.
    await page.route('**/*.mp4',route=>route.abort());
    const started=Date.now();await page.goto(routeFor(episode.videoId),{waitUntil:'domcontentloaded'});
    await expect(player(page)).toBeVisible({timeout:20000});
    await expect(page.locator('#documentary-crt-controls')).toBeVisible();
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    await expect.poll(()=>still(page).evaluate(n=>n.complete&&n.naturalWidth)).toBeGreaterThan(0);
    console.log(JSON.stringify({throttledUsableMs:Date.now()-started,width:page.viewportSize().width}));
    await choose(page,6);
});

test('narrow phone framing keeps the CRT, archive and controls within reach',async({page},info)=>{
    test.skip(info.project.name==='desktop','Phone layout.');
    await disableWebGL(page);await page.setViewportSize({width:320,height:640});
    await page.goto(routeFor(episode.videoId));
    await expect(player(page)).toBeVisible();
    for(const control of await page.locator('#documentary-crt-controls > button, #documentary-crt-archive-toggle').all()){
        await expect(control).toBeInViewport({ratio:1});const box=await control.boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await page.locator('#documentary-crt-archive-toggle').click();
    await expect(page.getByRole('button',{name:'Close episodes',exact:true})).toBeInViewport({ratio:1});
    await page.screenshot({path:info.outputPath('still-first-320.png')});
});

test('an incompatible crop defers the upgrade without replacing the player, then retries on the next visit',async({page},info)=>{
    test.skip(info.project.name!=='desktop','Wide desktop crop.');
    await page.setViewportSize({width:1800,height:600});
    await page.goto(routeFor(episode.videoId));
    await player(page).evaluate(n=>window.__originalJournalFrame=n);
    await page.frameLocator('#documentary-crt-player iframe').getByRole('button',{name:'PLAY',exact:true}).click();
    await expect(environment(page)).toHaveAttribute('data-workspace-upgrade','deferred',{timeout:12000});
    expect(await player(page).evaluate(n=>n===window.__originalJournalFrame)).toBe(true);
    expect(await page.frameLocator('#documentary-crt-player iframe').locator('body').evaluate(()=>window.currentTime)).toBe(37);
    await page.setViewportSize({width:1440,height:900});
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','still');
    await page.locator('#documentary-room .room-return').click();
    await page.getByRole('menuitem',{name:'VIDEO JOURNAL',exact:true}).click();
    await expect(environment(page)).toHaveAttribute('data-workspace-mode','3d',{timeout:12000});
    await expect(player(page)).toHaveAttribute('src',new RegExp(episode.videoId));
});

test('an unavailable archive reports its error while Back remains usable',async({page})=>{
    await page.route('**/data/documentary.json',route=>route.fulfill({status:503,body:'Unavailable'}));
    await page.goto(routeFor(episode.videoId));
    const status=page.locator('#documentary-scene-status');
    await expect(status).toHaveText('VIDEO JOURNAL TEMPORARILY UNAVAILABLE');
    await expect(status).toBeVisible();await expect(status).toHaveCSS('opacity','1');
    await expect(page.locator('#room-transition')).toHaveCSS('visibility','hidden');
    await page.locator('#documentary-room .room-return').click();
    await expect(page.locator('#menu-overlay')).toHaveClass(/is-open/);
});
