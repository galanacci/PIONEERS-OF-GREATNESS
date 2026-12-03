import { expect, test } from "@playwright/test";

async function openMenu(page) {
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:opening-complete")));
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
}

test("Collections stays locked publicly and unlocks through its preview query", async ({ page }, testInfo) => {
    test.setTimeout(150000);
    await page.goto("/");
    const publicCollections = page.locator('[data-preview-room="collections-room"]');
    await expect(publicCollections).toHaveAttribute("aria-disabled", "true");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "collections-room", skipTransition: true }
    })));
    await expect(page.locator("#collections-room")).not.toHaveClass(/is-open/);

    await page.goto("/?preview=collections");
    await openMenu(page);
    const previewCollections = page.getByRole("menuitem", { name: "COLLECTIONS" });
    await expect(previewCollections).not.toHaveAttribute("aria-disabled", "true");
    await expect(previewCollections).toHaveAttribute("data-room-target", "collections-room");
    await previewCollections.click();
    await expect(page.locator("#collections-room")).toHaveClass(/is-open/);
    await expect(page.locator("#collections-title")).toHaveText("COLLECTIONS");
    await expect(page.locator("#collections-stage")).toHaveClass(/is-ready/, { timeout: 20000 });
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 30000 });
    await expect(page.locator(".collections-product-chip")).toHaveCount(0);
    await expect(page.locator("#collections-model-labels")).toHaveCount(0);
    await expect(page.locator(".collections-room-action")).toHaveCount(0);
    await expect(page.locator('.collections-select-prompt')).toHaveCount(0);
    await expect(page.locator(".collections-discovery")).toHaveCount(0);
    await expect(page.locator(".collections-rail .room-navigation-credit")).toBeVisible();
    await expect(page.locator("#collections-product-sheet")).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByRole("button", { name: "Select a piece in the collection" })).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", {
        detail: { index: 0 }
    })));
    await expect(page.locator("#collections-product-sheet")).toHaveClass(/is-visible/);
    await expect(page.locator("#collections-product-title")).toHaveText("FORGE DENIM JACKET");
    await expect(page.locator(".collections-product-image")).toHaveCount(6);
    await expect(page.locator("#collections-room .room-return")).toHaveAttribute("aria-label", "Back to collection");
    const productControlsBox = await page.locator(".collections-product-actions").boundingBox();
    const productCreditBox = await page.locator(".collections-product-credit").boundingBox();
    const viewport = page.viewportSize();
    const expectedWidth = testInfo.project.name === "mobile"
        ? viewport.width - 36
        : Math.min(720, viewport.width - 80);
    expect(Math.abs(productControlsBox.width - expectedWidth)).toBeLessThan(2);
    expect(productControlsBox.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(productCreditBox.y - productControlsBox.y - productControlsBox.height - 15)).toBeLessThan(2);
    expect(await page.locator("#collections-canvas canvas").evaluate((canvas) => canvas.dispatchEvent(new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY: 120
    })))).toBe(true);
    await page.locator('[data-collections-action="details"]').click();
    await expect(page.locator("#collections-product-drawer")).toHaveClass(/is-open/);
    await expect(page.locator("#collections-product-description")).not.toBeEmpty();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[data-collections-product-image]').first()).toHaveClass(/is-active/);
    if (testInfo.project.name === "mobile") {
        expect(Number.parseFloat(await page.locator("#collections-product-description").evaluate((node) => getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(14);
        expect(Number.parseFloat(await page.locator(".collections-panel-label").first().evaluate((node) => getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(12);
    }
    await page.locator('[data-collections-action="enquiry"]').click();
    await expect(page.locator("#collections-size-options button")).toHaveCount(5);
    if (testInfo.project.name === "mobile") {
        expect((await page.locator("#collections-size-options button").first().boundingBox()).height).toBeGreaterThanOrEqual(48);
    }
    await page.locator("#collections-size-options button").first().click();
    await expect(page.locator("#collections-size-options button").first()).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(page.locator("#collections-product-drawer")).toHaveAttribute("inert", "");
    await page.keyboard.press('ArrowRight');
    await expect(page.locator("[data-collections-product-image]").nth(1)).toHaveClass(/is-active/);
    await page.keyboard.press("Escape");
    await expect(page.locator("#collections-product-sheet")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#collections-room .room-return")).toBeFocused();
    await page.locator("#collections-room .room-return").click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
});

test("FORGE jacket and vest are available and the jacket carousel supports swipe", async ({ page }, testInfo) => {
    test.setTimeout(60000);
    await page.goto("/?preview=collections");
    const catalogue = await (await page.request.get('/data/collections.json')).json();
    expect(catalogue.products.map((product) => product.title)).toEqual(['FORGE DENIM JACKET','FORGE DENIM VEST']);
    await openMenu(page);
    await page.getByRole("menuitem", { name: "COLLECTIONS" }).click();
    await expect(page.locator("#collections-stage")).toHaveClass(/is-ready/, { timeout: 20000 });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", {
        detail: { index: 0 }
    })));
    await expect(page.locator("#collections-product-title")).toHaveText("FORGE DENIM JACKET");
    const photos = page.locator(".collections-product-photo");
    const expectSlideFrame = async () => {
        const active = page.locator('[data-collections-product-image].is-active');
        const frame = await active.boundingBox();
        expect(frame).not.toBeNull();
        if (await active.evaluate(node => node.classList.contains('is-background'))) {
            expect(frame.width).toBeCloseTo(page.viewportSize().width, 0);
            expect(frame.height).toBeCloseTo(page.viewportSize().height, 0);
        } else expect(frame.width / frame.height).toBeCloseTo(4 / 5, 2);
    };
    await expect(photos).toHaveCount(6);
    await expectSlideFrame();
    await expect.poll(() => photos.first().evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.first()).toHaveAttribute("src", /front-cutout\.webp$/);
    await expect(photos.first()).toHaveAttribute("alt", /Front view.*FORGE denim jacket/);
    const touch = testInfo.project.name === 'mobile' ? await page.context().newCDPSession(page) : null;
    if (touch) {
        const portrait = page.viewportSize();
        await page.setViewportSize({ width: 900, height: 393 });
        await expect(page.locator('.collections-image-previous')).toBeHidden();
        await expect(page.locator('.collections-image-next')).toBeHidden();
        await page.setViewportSize(portrait);
    }
    for (const selector of ['.collections-image-previous', '.collections-image-next']) {
        if (touch) await expect(page.locator(selector)).toBeHidden();
        else await expect(page.locator(selector)).toBeVisible();
    }
    const swipe = async (dx, dy = 0) => {
        const box = await page.locator('.collections-product-images').boundingBox();
        const x = box.x + box.width/2, y = box.y + box.height/2;
        if (touch) {
            await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
            for (let i = 1; i <= 4; i++) await touch.send('Input.dispatchTouchEvent', {
                type: 'touchMove', touchPoints: [{ x: x+dx*i/4, y: y+dy*i/4, id: 1 }]
            });
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
            await page.mouse.move(x, y); await page.mouse.down();
            await page.mouse.move(x+dx, y+dy, { steps: 4 }); await page.mouse.up();
        }
    };
    await swipe(-120);
    await expect(page.locator('[data-collections-product-image]').nth(1)).toHaveClass(/is-active/);
    await expect(page.locator(".collections-image-status")).toHaveText(/Image 2 of 6: Back view/);
    await expect(page.locator('[data-collections-product-image][aria-hidden="false"]')).toHaveCount(1);
    await expect(page.locator('[data-collections-product-image]').first()).toHaveAttribute("aria-hidden", "true");
    await swipe(120);
    await expect(page.locator('[data-collections-product-image]').first()).toHaveClass(/is-active/);
    await swipe(120);
    await expect(page.locator('[data-collections-product-image]').nth(5)).toHaveClass(/is-active/);
    await expect.poll(() => photos.nth(5).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.nth(5)).toHaveAttribute('src', /editorial-indigo-blue-02\.webp$/);
    await swipe(-120);
    await expect(page.locator('[data-collections-product-image]').first()).toHaveClass(/is-active/);
    await swipe(20);
    await swipe(0, 100);
    await expect(page.locator('[data-collections-product-image]').first()).toHaveClass(/is-active/);
    const nextImage = () => touch ? swipe(-120) : page.locator('.collections-image-next').click();
    await expect(page.locator("[data-collections-product-image]").nth(4)).not.toHaveAttribute("hidden");
    await expect(page.locator(".collections-image-indicators span").nth(4)).toBeVisible();
    await nextImage();
    await expect(page.locator("[data-collections-product-image]").nth(1)).toHaveClass(/is-active/);
    await expectSlideFrame();
    await expect.poll(() => photos.nth(1).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.nth(1)).toHaveAttribute("src", /back-cutout\.webp$/);
    await nextImage();
    await expect(page.locator("[data-collections-product-image]").nth(2)).toHaveClass(/is-active/);
    await expectSlideFrame();
    await expect.poll(() => photos.nth(2).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.nth(2)).toHaveAttribute("src", /forge-indigo-blue-collar\.webp$/);
    await nextImage();
    await expect(page.locator("[data-collections-product-image]").nth(3)).toHaveClass(/is-active/);
    await expectSlideFrame();
    await expect.poll(() => photos.nth(3).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.nth(3)).toHaveAttribute('src', /forge-indigo-blue-inside\.webp$/);
    const interiorRatio = await photos.nth(3).evaluate((image) => image.naturalWidth / image.naturalHeight);
    expect(interiorRatio).toBeCloseTo(4 / 5, 4);
    await nextImage();
    await expect(page.locator("[data-collections-product-image]").nth(4)).toHaveClass(/is-active/);
    await expectSlideFrame();
    await expect.poll(() => photos.nth(4).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(photos.nth(4)).toHaveAttribute("src", /editorial-indigo-blue-01\.webp$/);
    await nextImage();
    await expect(page.locator('[data-collections-product-image]').nth(5)).toHaveClass(/is-active/);
    await expectSlideFrame();
    await expect(photos.nth(5)).toHaveAttribute('src', /editorial-indigo-blue-02\.webp$/);
    await nextImage();
    await expect(page.locator("[data-collections-product-image]").first()).toHaveClass(/is-active/);
    await touch?.detach();
});

test("presentation controls match the viewing device", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.locator(".room-transition-label")).toHaveText("LOADING");
    expect(await page.locator(".room-transition-label").evaluate((element) => (
        getComputedStyle(element, "::after").animationName
    ))).toBe("room-loading-dots");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:show-transition")));
    await expect(page.locator("#room-transition")).toHaveClass(/is-active/);
    expect(await page.locator("#room-transition").evaluate((element) => (
        getComputedStyle(element).transitionDuration
    ))).toBe("0s");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:hide-transition")));
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /maximum-scale=1, user-scalable=no/);
    expect(await page.locator("body").evaluate((element) => getComputedStyle(element).userSelect)).toBe("none");
    expect(await page.locator("#email").evaluate((element) => getComputedStyle(element).userSelect)).toBe("text");
    const contextMenuAllowed = await page.evaluate(() => document.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true
    })));
    expect(contextMenuAllowed).toBe(testInfo.project.name !== "desktop");
    const zoomGestures = await page.evaluate(() => {
        const gestureAllowed = document.dispatchEvent(new Event("gesturestart", { bubbles: true, cancelable: true }));
        const multiTouch = new Event("touchmove", { bubbles: true, cancelable: true });
        Object.defineProperty(multiTouch, "touches", { value: [{}, {}] });
        const multiTouchAllowed = document.dispatchEvent(multiTouch);
        const singleTouch = new Event("touchmove", { bubbles: true, cancelable: true });
        Object.defineProperty(singleTouch, "touches", { value: [{}] });
        const singleTouchAllowed = document.dispatchEvent(singleTouch);
        return { gestureAllowed, multiTouchAllowed, singleTouchAllowed };
    });
    if (testInfo.project.name === "mobile") {
        expect(zoomGestures).toEqual({ gestureAllowed: false, multiTouchAllowed: false, singleTouchAllowed: true });
    } else {
        const scrollbar = await page.locator("#founder-room").evaluate((element) => ({
            color: getComputedStyle(element).scrollbarColor,
            width: getComputedStyle(element).scrollbarWidth
        }));
        expect(scrollbar.width).toBe("thin");
        expect(scrollbar.color).toContain("rgba(0, 0, 0, 0)");
    }
});

test("JOIN THE MOVEMENT opens inside the menu and returns after signup", async ({ page }) => {
    let attempts = 0;
    await page.route("https://script.google.com/**", async (route) => {
        attempts += 1;
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ status: attempts === 1 ? "error" : "success" })
        });
    });
    await page.goto("/");
    await page.evaluate(() => {
        window.__ambienceStops = 0;
        window.addEventListener("pog:ambience-stop", () => { window.__ambienceStops += 1; });
    });
    await openMenu(page);
    await page.getByRole("menuitem", { name: "JOIN THE MOVEMENT" }).click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-waitlist-open/);
    await expect(page.locator("#email")).toBeFocused();
    await expect(page.locator("#email")).toHaveAttribute("placeholder", "ENTER EMAIL HERE...");
    const waitlistAlignment = await page.locator("#email-form").evaluate((form) => {
        const bounds = form.getBoundingClientRect();
        return { centre: bounds.left + bounds.width / 2, viewportCentre: window.innerWidth / 2 };
    });
    expect(Math.abs(waitlistAlignment.centre - waitlistAlignment.viewportCentre)).toBeLessThanOrEqual(1);
    await page.locator("#menu-overlay").click({ position: { x: 8, y: 8 } });
    await expect(page.locator("#menu-overlay")).not.toHaveClass(/is-waitlist-open/);
    await expect(page.getByRole("menuitem", { name: "JOIN THE MOVEMENT" })).toBeFocused();
    await page.getByRole("menuitem", { name: "JOIN THE MOVEMENT" }).click();
    await expect(page.locator("#email")).toBeFocused();
    await page.locator("#email").fill("founder@example.com");
    await page.locator('#email-form button[type="submit"]').click();
    await expect(page.locator("#status")).toHaveText("Something went wrong.");
    await expect(page.locator("#status")).toHaveCSS("color", "rgb(255, 255, 255)");
    await page.locator('#email-form button[type="submit"]').click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).not.toHaveClass(/is-waitlist-open/, {timeout:8000});
    await expect(page.locator(".menu-list")).toBeVisible();
    await expect(page.locator("#status")).toBeEmpty();
    expect(await page.evaluate(() => window.__ambienceStops)).toBe(0);
});

test("menu emits game-like feedback for pointer, touch, keyboard and locked choices", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("pog:founder-introduction:v2", "complete"));
    await page.reload();
    await page.evaluate(() => {
        window.__menuSoundLog = [];
        window.addEventListener("pog:menu-sound", (event) => window.__menuSoundLog.push(event.detail.name));
    });
    const enterButton = page.getByRole("button", { name: "Enter experience" });
    await enterButton.dispatchEvent("pointerover", { pointerType: "mouse" });
    await enterButton.click();
    const entrySounds = await page.evaluate(() => window.__menuSoundLog.slice());
    expect(entrySounds.filter((sound) => sound === "select")).toHaveLength(1);
    expect(entrySounds.filter((sound) => sound === "boot")).toHaveLength(1);
    expect(entrySounds).not.toContain("confirm");
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await page.getByRole("menuitem", { name: "FOUNDER" }).dispatchEvent("pointerover", { pointerType: "mouse" });
    await page.getByRole("menuitem", { name: "FIELD NOTES" }).dispatchEvent("pointerdown", { pointerType: "touch" });
    await page.getByRole("menuitem", { name: "COLLECTIONS" }).dispatchEvent("click");
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await page.keyboard.press("ArrowUp");
    const soundLog = await page.evaluate(() => window.__menuSoundLog);
    expect(soundLog).toContain("boot");
    expect(soundLog).toContain("select");
    expect(soundLog).toContain("locked");
});

test("EXIT emits a dedicated shutdown sound instead of the standard confirmation", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
        window.__menuSoundLog = [];
        window.addEventListener("pog:menu-sound", (event) => window.__menuSoundLog.push(event.detail.name));
        window.dispatchEvent(new CustomEvent("pog:return-to-menu"));
    });
    await page.getByRole("menuitem", { name: "EXIT" }).click();
    const sounds = await page.evaluate(() => window.__menuSoundLog);
    expect(sounds).toContain("shutdown");
    expect(sounds).not.toContain("confirm");
});

test("ENTER emits the dedicated boot-up sound for first and returning visits", async ({ page }) => {
    const captureEntrySound = async () => {
        await page.evaluate(() => {
            window.__entrySoundLog = [];
            window.__entryTimeline = [];
            window.addEventListener("pog:menu-sound", (event) => {
                window.__entrySoundLog.push(event.detail.name);
                if (event.detail.name === "boot") window.__entryTimeline.push("boot");
            });
            window.addEventListener("pog:start-requested", () => window.__entryTimeline.push("start"));
        });
    };

    await page.route("**/data/greatness-poem.json", async (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ paragraphs: ["A."] })
    }));
    await page.goto("/");
    await captureEntrySound();
    const enterButton = page.getByRole("button", { name: "Enter experience" });
    await enterButton.dispatchEvent("pointerdown", { pointerType: "touch" });
    expect(await page.evaluate(() => window.__entrySoundLog)).toEqual(["boot"]);
    await enterButton.dispatchEvent("click");
    expect(await page.evaluate(() => window.__entryTimeline)).toEqual(["boot", "start"]);
    expect(await page.evaluate(() => window.__entrySoundLog.filter((sound) => sound === "boot"))).toHaveLength(1);
    expect(await page.evaluate(() => window.__entrySoundLog)).not.toContain("confirm");
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/, { timeout: 10000 });
    expect(await page.evaluate(() => window.__entrySoundLog.filter((sound) => sound === "boot"))).toHaveLength(1);

    await page.evaluate(() => localStorage.setItem("pog:founder-introduction:v2", "complete"));
    await page.reload();
    await captureEntrySound();
    await page.getByRole("button", { name: "Enter experience" }).click();
    expect(await page.evaluate(() => window.__entrySoundLog)).toContain("boot");
    expect(await page.evaluate(() => window.__entrySoundLog)).not.toContain("confirm");
});

test("a direct mobile touch unlocks and warms the SFX engine", async ({ page }) => {
    await page.addInitScript(() => {
        window.__sfxAudit = { contexts: 0, resumes: 0, warmStarts: 0, toneStarts: 0 };
        const parameter = {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {}
        };
        window.AudioContext = class {
            constructor() {
                window.__sfxAudit.contexts += 1;
                this.state = "suspended";
                this.currentTime = 0;
                this.sampleRate = 44100;
                this.destination = {};
            }

            resume() {
                window.__sfxAudit.resumes += 1;
                this.state = "running";
                return Promise.resolve();
            }

            createBuffer() { return {}; }
            createBufferSource() {
                return {
                    buffer: null,
                    connect: (target) => target,
                    start: () => { window.__sfxAudit.warmStarts += 1; }
                };
            }

            createOscillator() {
                return {
                    frequency: parameter,
                    connect: (target) => target,
                    start: () => { window.__sfxAudit.toneStarts += 1; },
                    stop() {}
                };
            }

            createGain() {
                return { gain: parameter, connect: (target) => target };
            }
        };
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Enter experience" }).dispatchEvent("pointerdown", {
        pointerType: "touch"
    });
    await expect.poll(() => page.evaluate(() => window.__sfxAudit)).toMatchObject({
        contexts: 1,
        resumes: 1,
        warmStarts: 1
    });
    await expect.poll(() => page.evaluate(() => window.__sfxAudit.toneStarts)).toBeGreaterThan(0);
});

test("game-like feedback extends to room controls without duplicating the main menu", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
        window.__siteSoundLog = [];
        window.addEventListener("pog:menu-sound", (event) => window.__siteSoundLog.push(event.detail.name));
        window.dispatchEvent(new CustomEvent("pog:open-room", {
            detail: { roomId: "founder-room", skipTransition: true }
        }));
    });
    await expect(page.locator(".founder-hub-item")).toHaveCount(4);
    const origin = page.locator('[data-founder-section="origin"]');
    await origin.dispatchEvent("pointerover", { pointerType: "mouse" });
    await origin.click();
    await page.locator("#founder-room .room-return").click();
    const journey = page.locator('[data-founder-section="journey"]');
    await journey.dispatchEvent("pointerdown", { pointerType: "touch" });
    await page.keyboard.press("ArrowDown");
    const unavailable = page.locator('[data-founder-section="code"]');
    await expect(unavailable).toHaveAttribute("aria-disabled", "true");
    await unavailable.dispatchEvent("click");
    const sounds = await page.evaluate(() => window.__siteSoundLog);
    expect(sounds).toContain("select");
    expect(sounds).toContain("confirm");
    expect(sounds).toContain("locked");
});

test("ENTER fades in randomized ambience and page or menu exits fade it out", async ({ page }) => {
    await page.route("**/data/greatness-poem.json", async (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ paragraphs: ["A."] })
    }));
    await page.goto("/");
    await page.evaluate(() => {
        Math.random = () => 0.5;
        window.__ambienceVolumes = [];
        window.addEventListener("pog:ambience-level", (event) => {
            window.__ambienceVolumes.push(event.detail.level);
        });
    });
    await page.getByRole("button", { name: "Enter experience" }).click();
    const beforeEnter = await page.locator("#site-ambience").evaluate((audio) => ({
        paused: audio.paused,
        level: Number(audio.dataset.outputLevel),
        target: Number(audio.dataset.targetLevel)
    }));
    expect(beforeEnter.paused).toBe(true);
    expect(beforeEnter.level).toBe(0);
    expect(beforeEnter.target).toBe(page.viewportSize()?.width < 560 ? 0.05 : 0.09);
    const targetLevel = beforeEnter.target;
    expect(await page.locator(".background-video").evaluate((video) => video.muted && video.defaultMuted)).toBe(true);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/, { timeout: 10000 });
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await expect(page.locator("#founder-introduction-enter")).toBeHidden();
    await expect(page.locator("#founder-poem-reveal")).toBeHidden();
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.paused)).toBe(false);
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => Number(audio.dataset.outputLevel)), { timeout: 3000 }).toBeGreaterThan(targetLevel - 0.005);
    const audioState = await page.locator("#site-ambience").evaluate((audio) => ({
        currentTime: audio.currentTime,
        duration: audio.duration,
        level: Number(audio.dataset.outputLevel),
        outputMode: audio.dataset.outputMode
    }));
    expect(audioState.currentTime).toBeGreaterThan(audioState.duration * 0.45);
    expect(audioState.level).toBeCloseTo(targetLevel);
    expect(audioState.outputMode).toBe("webaudio");
    expect(await page.evaluate((target) => window.__ambienceVolumes.some((volume) => (
        volume > 0.005 && volume < target - 0.005
    )), targetLevel)).toBe(true);
    await expect(page.locator(".audio-toggle")).toHaveAttribute("aria-pressed", "true");
    const timeBeforeMute = await page.locator("#site-ambience").evaluate((audio) => audio.currentTime);
    await page.locator(".audio-toggle").click();
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.muted), { timeout: 3000 }).toBe(true);
    const mutedState = await page.locator("#site-ambience").evaluate((audio) => ({
        muted: audio.muted,
        paused: audio.paused,
        currentTime: audio.currentTime,
        level: Number(audio.dataset.outputLevel)
    }));
    expect(mutedState.muted).toBe(true);
    expect(mutedState.paused).toBe(false);
    expect(mutedState.currentTime).toBeGreaterThan(timeBeforeMute);
    expect(mutedState.level).toBe(0);
    expect(await page.locator(".background-video").evaluate((video) => video.muted)).toBe(true);
    await page.locator(".audio-toggle").click();
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => Number(audio.dataset.outputLevel)), { timeout: 3000 }).toBeGreaterThan(targetLevel - 0.005);
    const restoredState = await page.locator("#site-ambience").evaluate((audio) => ({
        muted: audio.muted,
        paused: audio.paused,
        currentTime: audio.currentTime
    }));
    expect(restoredState.muted).toBe(false);
    expect(restoredState.paused).toBe(false);
    expect(restoredState.currentTime).toBeGreaterThanOrEqual(mutedState.currentTime);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.paused), { timeout: 3000 }).toBe(true);
    const suspendedTime = await page.locator("#site-ambience").evaluate((audio) => audio.currentTime);
    expect(await page.locator("#site-ambience").evaluate((audio) => Number(audio.dataset.outputLevel))).toBe(0);
    await page.waitForTimeout(150);
    expect(await page.locator("#site-ambience").evaluate((audio) => audio.currentTime)).toBeCloseTo(suspendedTime, 1);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.paused)).toBe(false);
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => Number(audio.dataset.outputLevel)), { timeout: 3000 }).toBeGreaterThan(targetLevel - 0.005);
    expect(await page.locator("#site-ambience").evaluate((audio) => audio.currentTime)).toBeGreaterThanOrEqual(suspendedTime);
    await page.getByRole("menuitem", { name: "FOUNDER" }).click();
    expect(await page.locator("#site-ambience").evaluate((audio) => audio.paused)).toBe(false);
    await page.locator("#founder-room .room-return").click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await page.getByRole("menuitem", { name: "EXIT" }).click();
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.paused), { timeout: 3000 }).toBe(true);
    expect(await page.locator("#site-ambience").evaluate((audio) => ({ level: Number(audio.dataset.outputLevel), currentTime: audio.currentTime }))).toEqual({
        level: 0,
        currentTime: 0
    });
    await page.reload();
    await page.getByRole("button", { name: "Enter experience" }).click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => Number(audio.dataset.outputLevel)), {
        timeout: 3000
    }).toBeGreaterThan(targetLevel - 0.005);
    await expect(page.locator("#site-ambience")).toHaveAttribute("data-output-mode", "webaudio");
    const timeBeforeDocumentary = await page.locator("#site-ambience").evaluate((audio) => audio.currentTime);
    await page.getByRole("menuitem", { name: "VIDEO JOURNAL" }).click();
    await expect(page.locator("#documentary-room")).toHaveClass(/is-open/);
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => ({
        level: Number(audio.dataset.outputLevel),
        muted: audio.muted
    })), { timeout: 3000 }).toEqual({ level: 0, muted: true });
    const documentaryAudio = await page.locator("#site-ambience").evaluate((audio) => ({
        currentTime: audio.currentTime,
        paused: audio.paused
    }));
    expect(documentaryAudio.paused).toBe(false);
    expect(documentaryAudio.currentTime).toBeGreaterThan(timeBeforeDocumentary);
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await page.locator("#documentary-room [data-room-close]").first().click();
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => ({
        level: Number(audio.dataset.outputLevel),
        muted: audio.muted
    })), { timeout: 3000 }).toEqual({ level: targetLevel, muted: false });
});

test("the poem gates the first visit and returning visitors enter directly", async ({ page }) => {
    if (page.viewportSize()?.width < 560) await page.setViewportSize({ width: 320, height: 568 });
    await page.route("**/data/greatness-poem.json", async (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ paragraphs: ["ABCDEFGHIJKLMNOPQRSTUVWXYZ ABCDEFGHIJKLMNOPQRSTUVWXYZ."] })
    }));
    await page.goto("/");
    await expect(page.locator(".menu-toggle")).toHaveText("ENTER");
    await page.getByRole("button", { name: "Enter experience" }).click();
    await expect(page.locator("#room-transition")).toHaveClass(/is-active/);
    await expect(page.locator("#founder-introduction")).toHaveClass(/is-open/, { timeout: 2500 });
    await expect(page.locator("#founder-introduction-copy")).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#founder-introduction-skip")).toBeHidden();
    await expect.poll(() => page.locator("#founder-introduction-copy").textContent()).not.toBe("");
    // Narrated passages stay locked to the voice; touching the poem does not
    // artificially fast-forward its words.
    await page.locator("#founder-introduction").dispatchEvent("pointerdown", { pointerType: "touch" });
    await page.waitForTimeout(180);
    await expect(page.locator("#founder-introduction-enter")).toBeHidden();
    await expect(page.locator("#founder-poem-reveal")).toBeHidden();
    await expect(page.locator('#founder-introduction [aria-label="Replay the animated GREATNESS POEM"]')).toHaveCount(0);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/, { timeout: 10000 });
    await page.reload();
    await expect(page.locator(".menu-toggle")).toHaveText("ENTER");
    const landingType = await page.evaluate(() => {
        const styles = (selector) => {
            const computed = getComputedStyle(document.querySelector(selector));
            return {
                fontFamily: computed.fontFamily,
                fontSize: computed.fontSize,
                fontWeight: computed.fontWeight,
                letterSpacing: computed.letterSpacing
            };
        };
        return {
            entry: styles(".menu-toggle"),
            prompt: styles("#animated-placeholder"),
            email: styles('#email-form input[type="email"]')
        };
    });
    expect(landingType.prompt).toEqual(landingType.entry);
    expect(landingType.email).toEqual(landingType.entry);
    if (page.viewportSize()?.width < 560) {
        const buttonBounds = await page.locator(".menu-toggle").evaluate((button) => {
            const bounds = button.getBoundingClientRect();
            const styles = getComputedStyle(button);
            return {
                left: bounds.left,
                right: bounds.right,
                viewportWidth: window.innerWidth,
                rightBorder: styles.borderRightWidth
            };
        });
        expect(buttonBounds.left).toBeGreaterThanOrEqual(0);
        expect(buttonBounds.right).toBeLessThanOrEqual(buttonBounds.viewportWidth);
        expect(buttonBounds.rightBorder).toBe("1px");
    }
    await page.getByRole("button", { name: "Enter experience" }).click();
    await expect(page.locator("#room-transition")).toHaveClass(/is-active/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await expect(page.locator("#founder-introduction")).not.toHaveClass(/is-open/);
    await expect(page.locator("#founder-poem-reveal")).toBeHidden();
});

test("Founder opens into the interactive four-chapter hub", async ({ page }) => {
    if (page.viewportSize()?.width < 560) await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "founder-room" }
    })));
    await expect(page.locator("#room-transition")).toHaveClass(/is-active/);
    await expect(page.locator("#founder-room")).toHaveClass(/is-open/);
    await expect(page.locator(".founder-hub-item")).toHaveCount(4);
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await expect(page.locator(".founder-legacy")).toHaveCount(0);
    if (page.viewportSize()?.width < 560) {
        const hubFits = await page.locator("#founder-room").evaluate((element) => element.scrollHeight <= element.clientHeight);
        expect(hubFits).toBe(true);
    }
    await expect(page.locator(".founder-hub-item").first()).toHaveClass(/is-selected/);
    await page.keyboard.press("ArrowDown");
    await expect(page.locator(".founder-hub-item").nth(1)).toHaveClass(/is-selected/);
    await page.keyboard.press("Enter");
    await expect(page.locator("#founder-journey-entry-title")).toHaveText("ARCHITECTURE");
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute('aria-label','Back to Journey');
    await page.locator("#founder-room .room-return").click();
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute('aria-label','Back to Founder');
    await page.locator("#founder-room .room-return").click();
    await expect(page.locator("#founder-hub")).toBeVisible();
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute('aria-label','Back to menu');
    await page.keyboard.press("Escape");
    await expect(page.locator("#founder-room")).not.toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
});

test("Founder Origin opens a kinetic pre-PoG visual archive", async ({ page }) => {
    if (page.viewportSize()?.width < 560) await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "founder-room" }
    })));
    await expect(page.locator("#founder-room")).toHaveClass(/is-open/, { timeout: 2500 });
    await page.locator('[data-founder-section="origin"]').click();
    await expect(page.locator("#founder-hub")).toBeHidden();
    await expect(page.locator("#founder-experience")).toBeVisible();
    await expect(page.locator(".founder-origin-archive")).toHaveClass(/is-ready/, { timeout: 10000 });
    await expect(page.locator(".origin-memory")).toHaveCount(94);
    await expect(page.locator(".founder-origin-frame-header")).toHaveCount(0);
    await expect(page.locator(".founder-origin-controls")).toHaveCount(0);
    await expect(page.locator(".origin-room-credit")).toHaveText("© 2026 A GALANACCI® COMPANY");
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute("aria-label", "Back to Founder");

    const firstMemory = page.locator(".origin-memory").first();
    const startingTransform = await firstMemory.evaluate((node) => node.style.transform);
    await page.waitForTimeout(150);
    await expect.poll(() => firstMemory.evaluate((node) => node.style.transform)).not.toBe(startingTransform);

    await firstMemory.click();
    await expect(page.locator(".founder-origin-archive")).toHaveClass(/is-focused/);
    await expect(firstMemory).toHaveClass(/is-focused/);
    await expect(firstMemory).toHaveAttribute("aria-pressed", "true");
    await firstMemory.click();
    await expect(page.locator(".founder-origin-archive")).not.toHaveClass(/is-focused/);
    await expect(firstMemory).toHaveAttribute("aria-pressed", "false");

    await page.locator("#founder-room .room-return").click();
    await expect(page.locator("#founder-hub")).toBeVisible();
});

test("the OG GREATNESS tee mockup replays the poem Easter egg with SKIP", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "founder-room", skipTransition: true }
    })));
    await page.locator('[data-founder-section="origin"]').click();
    await expect(page.locator(".founder-origin-archive")).toHaveClass(/is-ready/, { timeout: 10000 });

    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:ambience-start")));
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.paused)).toBe(false);

    const easterEgg = page.locator('[data-origin-id="pre-pog-080"]');
    await easterEgg.dispatchEvent("click");
    await expect(page.locator("#founder-introduction")).toHaveClass(/is-open/);
    await expect(page.locator("#founder-introduction-skip")).toBeVisible({ timeout: 5000 });
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => ({
        muted: audio.muted,
        level: Number(audio.dataset.outputLevel)
    }))).toEqual({ muted: true, level: 0 });

    await page.locator("#founder-introduction-skip").click();
    await expect(page.locator("#founder-introduction")).not.toHaveClass(/is-open/, { timeout: 3000 });
    await expect(page.locator(".founder-origin-archive")).toBeVisible();
    await expect(easterEgg).toBeFocused();
    await expect.poll(() => page.locator("#site-ambience").evaluate((audio) => audio.muted)).toBe(false);
});

test("Founder Journey opens the first totem and retains archive and Back navigation", async ({ page }) => {
    test.setTimeout(90000);
    if (page.viewportSize()?.width < 560) await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "founder-room" }
    })));
    await expect(page.locator("#founder-room")).toHaveClass(/is-open/);
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 7000 });
    await page.locator('[data-founder-section="journey"]').click();
    await expect(page.locator("#founder-journey-entry-title")).toHaveText("ARCHITECTURE");
    await expect(page.locator(".journey-object")).toHaveCount(0);
    expect(await page.locator("#founder-room").evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);

    await page.keyboard.press("ArrowRight");

    await expect(page.locator(".founder-journey-count")).toHaveText("THE JOURNEY · 02/08");
    await expect(page.locator("#founder-journey-entry-title")).toHaveText("THE PIVOT");
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute('aria-label', 'Back to Journey');
    await expect(page.locator(".founder-journey-media model-viewer")).toHaveJSProperty("src", "src/founder/journey/02-the-pivot.glb");
    await expect(page.locator(".founder-journey-media model-viewer")).toHaveJSProperty("loaded", true);
    if (page.viewportSize()?.width >= 560) {
        const alignment = await page.locator(".founder-journey-entry-header").evaluate((header) => {
            const headerRect = header.getBoundingClientRect();
            const menuRect = document.querySelector("#founder-room .room-return")?.getBoundingClientRect();
            return {
                headerTop: headerRect.top,
                headerRight: headerRect.right,
                menuTop: menuRect?.top ?? -Infinity,
                viewportWidth: window.innerWidth
            };
        });
        expect(Math.abs(alignment.headerTop - alignment.menuTop)).toBeLessThanOrEqual(1);
        expect(alignment.viewportWidth - alignment.headerRight).toBeCloseTo(Math.min(40,Math.max(18,alignment.viewportWidth*.03)),0);
    }
    await expect(page.locator('#founder-room')).toHaveCSS('overflow-y', 'hidden');

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".founder-journey-count")).toHaveText("THE JOURNEY · 03/08");
    await expect(page.locator("#founder-journey-entry-title")).toHaveText("GALANACCI");
    await page.locator("#founder-room .room-return").click();
    await expect(page.locator("#founder-journey-menu-title")).toBeVisible();
    await expect(page.locator("#founder-room .room-return")).toHaveAttribute('aria-label', 'Back to Founder');
    await expect(page.locator('.journey-space')).toHaveAttribute('aria-busy','false',{timeout:30000});
    await page.locator('.journey-object.is-selected').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page.locator(".founder-journey-media model-viewer")).toHaveJSProperty("src", "src/founder/journey/04-greatness.glb");
    await expect(page.locator(".founder-journey-return")).toHaveText("MENU");
    await page.locator("#founder-room .room-return").click();
    await expect(page.locator('.journey-space')).toHaveAttribute('aria-busy','false',{timeout:30000});
    await page.locator('.journey-object.is-selected').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page.locator(".founder-journey-media model-viewer")).toHaveJSProperty("src", "src/founder/journey/06-the-first-piece.glb");
    await page.locator(".founder-journey-return").click();
    await expect(page.locator('.page-quick-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Back to Journey',exact:true}).click();
    await page.getByRole('button',{name:'Back to Founder',exact:true}).click();
    await page.getByRole('button',{name:'Back to menu',exact:true}).click();
    await expect(page.locator("#founder-room")).not.toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
});

test("Behind the Scenes images do not zoom on hover", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "field-notes-room", skipTransition: true }
    })));
    const firstEntry = page.locator(".field-notes-chapter .field-note").first();
    await expect(firstEntry).toBeVisible();
    await firstEntry.hover();
    await expect(firstEntry.locator(".field-note-media img")).toHaveCSS("transform", "none");
});

test("Behind the Scenes loads the complete diary archive", async ({ page }) => {
    let requests = 0;
    page.on("request", (request) => {
        if (request.url().endsWith("/data/field-notes.json")) requests += 1;
    });
    await page.goto("/");
    expect(requests).toBe(0);
    await openMenu(page);
    await page.getByRole("menuitem", { name: "BEHIND THE SCENES" }).click();
    await expect(page.locator("#field-notes-room")).toHaveClass(/is-open/, { timeout: 2500 });
    await expect(page.locator("#field-notes-room .room-kicker")).toHaveText("INSTAGRAM POSTS");
    await expect(page.locator(".field-notes-years")).toHaveCount(0);
    await expect(page.locator(".field-notes-chapter .field-note").first()).toBeVisible();
    expect(await page.locator(".field-notes-chapter .field-note").count()).toBeGreaterThan(1);
    await expect(page.locator("#field-notes-room .archive-bottom-menu")).toBeHidden();
    await expect(page.locator("#field-notes-room .room-navigation-credit")).toBeVisible();
    await expect(page.locator(".field-note-grid-count")).toHaveCount(0);
    await expect(page.locator(".field-notes-chapter")).toHaveCSS("scrollbar-width", "none");
    const currentViewport = page.viewportSize();
    const expectedSpacer = currentViewport.width <= 680 ? 12 : 20;
    expect(await page.locator(".field-notes-chapter").evaluate((element) => parseFloat(getComputedStyle(element, "::after").height))).toBe(expectedSpacer);
    await page.locator(".field-notes-chapter").evaluate((element) => { element.scrollTop = element.scrollHeight; });
    const gridBox = await page.locator(".field-notes-list").boundingBox();
    const lastCardBox = await page.locator(".field-note-card").last().boundingBox();
    const creditBox = await page.locator("#field-notes-room .room-navigation-credit").boundingBox();
    expect(Math.abs(currentViewport.height - (gridBox.y + gridBox.height))).toBeLessThanOrEqual(1);
    expect((gridBox.y + gridBox.height) - (lastCardBox.y + lastCardBox.height)).toBeGreaterThanOrEqual(expectedSpacer);
    expect(creditBox.y + creditBox.height).toBeLessThanOrEqual(gridBox.y + gridBox.height);
    expect(requests).toBe(1);
});

test("Behind the Scenes opens a diary viewer with expandable entry images", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:open-room", {
        detail: { roomId: "field-notes-room", skipTransition: true }
    })));
    const firstCard = page.locator(".field-note-card").first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    const viewer = page.locator(".field-note-viewer");
    await expect(viewer).toBeVisible();
    await expect(viewer.locator(".field-note-viewer-caption")).not.toBeEmpty();
    await expect(viewer.locator(".field-note-viewer-meta")).toContainText("ENTRY");
    await expect(viewer.getByRole("link", { name: "OPEN ENTRY" })).toHaveAttribute("href", /instagram\.com/);
    if ((await page.viewportSize()).width <= 680) {
        const headerBox = await viewer.locator(".field-note-viewer-header").boundingBox();
        const detailsBox = await viewer.locator(".field-note-viewer-details").boundingBox();
        expect(detailsBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height + 24);
    }
    const gallery = viewer.locator(".field-note-viewer-gallery");
    const galleryImages = gallery.getByRole("button");
    await expect(galleryImages.first()).toBeVisible();
    expect(await galleryImages.count()).toBeGreaterThan(0);
    if ((await page.viewportSize()).width <= 680) {
        await expect(viewer.locator(".field-note-viewer-details")).toHaveCSS('overflow-y', 'visible');
        await expect(viewer.locator(".field-note-viewer-gallery-wrap")).toHaveAttribute("data-scroll-direction", /left|right/);
    }
    await galleryImages.first().click();
    const lightbox = page.locator(".field-note-image-lightbox");
    await expect(lightbox).toBeVisible();
    const enlargedImage = lightbox.locator("img");
    await expect(enlargedImage).toBeVisible();
    expect(await galleryImages.count()).toBeGreaterThan(1);
    const firstImageSource = await enlargedImage.getAttribute("src");
    await lightbox.press("ArrowRight");
    await expect(enlargedImage).not.toHaveAttribute("src", firstImageSource);
    const secondImageSource = await enlargedImage.getAttribute("src");
    await lightbox.dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, clientX: 180, clientY: 200 });
    await lightbox.dispatchEvent("pointerup", { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, clientX: 250, clientY: 202 });
    await expect(enlargedImage).not.toHaveAttribute("src", secondImageSource);
    await expect(enlargedImage).toHaveAttribute("src", firstImageSource);
    if ((await page.viewportSize()).width > 680) {
        const box = await enlargedImage.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual((await page.viewportSize()).width);
        expect(box.y + box.height).toBeLessThanOrEqual((await page.viewportSize()).height);
    }
    await lightbox.click({ position: { x: 8, y: 8 } });
    await expect(lightbox).toBeHidden();
    const closeViewer = viewer.getByRole("button", { name: "Return to Behind The Scenes entries" });
    await closeViewer.hover();
    await closeViewer.focus();
    await expect(closeViewer).toHaveCSS("outline-style", "solid");
    await expect(closeViewer).toHaveCSS('outline-color', 'rgb(155, 112, 223)');
    await expect(closeViewer).toHaveCSS("border-top-width", "0px");
    await expect(closeViewer).toHaveCSS("box-shadow", "none");
    await closeViewer.click();
    await expect(viewer).toBeHidden();
});

test("Documentary changes CRT episodes and removes playback on exit", async ({ page }) => {
    test.setTimeout(90000);
    let requests = 0;
    page.on("request", (request) => {
        if (request.url().endsWith("/data/documentary.json")) requests += 1;
    });
    await page.goto("/");
    expect(requests).toBe(0);
    await openMenu(page);
    await page.getByRole("menuitem", { name: "VIDEO JOURNAL" }).click();
    await expect(page.locator("#documentary-room")).toHaveClass(/is-open/, { timeout: 2500 });
    await expect(page.locator("#documentary-scene")).toHaveClass(/is-ready/, { timeout: 20000 });
    await expect(page.locator("#documentary-crt-player")).toHaveClass(/is-playing/, { timeout: 10000 });
    await expect(page.locator(".documentary-crt-now-playing h3")).toContainText("RAPID PROTOTYPE MODE");
    await page.locator("#documentary-crt-previous").click();
    await expect(page.locator(".documentary-crt-now-playing h3")).toContainText("BUILDING THE POG AI SYSTEM");
    await page.locator("#documentary-environment [data-room-close]").click();
    await expect(page.locator("#documentary-crt-player iframe")).toHaveCount(0);
    expect(requests).toBe(1);
});
