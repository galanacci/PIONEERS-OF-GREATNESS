import { test, expect } from "@playwright/test";
const cards = (page) =>
  page.locator(".collections-model-groups .collections-model-card");
async function ready(page, url = "/#/collections") {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("#collections-stage")).toHaveAttribute(
    "data-cards-ready",
    "true",
  );
  await expect(page.locator("#room-transition")).toHaveCSS(
    "visibility",
    "hidden",
  );
  await expect(cards(page)).toHaveCount(8);
}
const back = (page) =>
  page.locator("#collections-room > .collections-content > .room-return");

test("all eight approved stills are selectable before any 3D request succeeds", async ({
  page,
}, testInfo) => {
  const earlyRequests = [];
  await page.route("**/*-geometry.glb", async (route) => {
    earlyRequests.push(
      await page.evaluate(
        () =>
          document.querySelector("#collections-stage").dataset.cardsReady ===
            "true" &&
          getComputedStyle(document.querySelector("#room-transition"))
            .visibility === "hidden",
      ),
    );
    await route.abort();
  });
  await ready(page);
  await expect(page.locator(".collections-model-frame.is-live")).toHaveCount(0);
  for (let index = 0; index < 8; index++) {
    const card = cards(page).nth(index),
      colour = await card.getAttribute("data-colourway");
    const garment = await card.getAttribute("data-collection-product");
    const image = card.locator("img");
    await expect(image).toBeVisible();
    expect(await image.evaluate((n) => n.complete && n.naturalWidth > 0)).toBe(
      true,
    );
    if (testInfo.project.name === "mobile") await card.tap();
    else {
      await card.focus();
      await page.keyboard.press("Enter");
    }
    await expect(page).toHaveURL(
      new RegExp(
        `/${garment === "forge-denim-vest" ? "forge-denim-vest" : "forge-denim-jacket"}/\\?colourway=${colour}$`,
      ),
    );
    await expect(page.locator("#collections-product-title")).toHaveText(
      garment === "forge-denim-vest"
        ? "FORGE DENIM VEST"
        : "FORGE DENIM JACKET",
    );
    await back(page).click();
  }
  await expect.poll(() => earlyRequests.length).toBeGreaterThan(0);
  expect(earlyRequests.every(Boolean)).toBe(true);
});

test("individual failures retain their still while other models render without moving cards", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.route("**/preview-piece-01-camo.gltf", (route) => route.abort());
  await ready(page);
  await page.evaluate(() => {
    window.__collectionLayoutShift = 0;
    new PerformanceObserver((list) =>
      list
        .getEntries()
        .forEach((entry) => (window.__collectionLayoutShift += entry.value)),
    ).observe({ type: "layout-shift" });
  });
  const before = await cards(page).evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    }),
  );
  await expect(page.locator(".collections-model-frame.is-live")).toHaveCount(
    7,
    { timeout: 45000 },
  );
  await expect(cards(page).nth(3).locator("img")).toBeVisible();
  expect(
    await cards(page).evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    ),
  ).toEqual(before);
  expect(await page.evaluate(() => window.__collectionLayoutShift)).toBe(0);
  await cards(page).nth(3).click();
  await expect(page).toHaveURL(/forge-denim-jacket\/camo$/);
});

test("WebGL and video failure leave all stills and poster visible", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return /webgl/i.test(type) ? null : original.call(this, type, ...args);
    };
  });
  await page.route("**/BACKGROUND_VIDEO1.mp4", (route) => route.abort());
  await ready(page);
  await expect(page.locator(".collections-model-frame.is-live")).toHaveCount(0);
  await expect(page.locator(".collections-background-poster")).toBeVisible();
  await expect(page.locator(".collections-background-video")).toHaveCSS(
    "opacity",
    "0",
  );
  await cards(page).last().click();
  await expect(page).toHaveURL(/forge-denim-vest\/camo$/);
});

test("direct product links defer showroom enhancement and preserve the enquiry", async ({
  page,
}) => {
  const models = [];
  page.on("request", (r) => {
    if (r.url().includes("-geometry.glb")) models.push(r.url());
  });
  await ready(
    page,
    "/?payment-test=forge#/collections/forge-denim-vest/vintage-blue",
  );
  await expect(page.locator("#collections-product-title")).toHaveText(
    "FORGE DENIM VEST",
  );
  expect(models).toHaveLength(0);
  expect(
    await page.locator(".collections-background-video").getAttribute("src"),
  ).toBeNull();
  await page
    .getByRole("button", { name: "Made-to-order enquiry", exact: true })
    .click();
  await expect(page.getByLabel("COLOURWAY", { exact: true })).toHaveValue(
    "vintage-blue",
  );
  await page
    .getByRole("button", { name: "Select size M", exact: true })
    .click();
  await page
    .getByRole("button", { name: "CONTINUE TO DELIVERY ADDRESS", exact: true })
    .click();
  await page.getByLabel("DELIVERY COUNTRY", { exact: true }).selectOption("US");
  await page.getByLabel("FULL NAME", { exact: true }).fill("Local QA");
  await page
    .getByLabel("ADDRESS LINE 1", { exact: true })
    .fill("10 Example Street");
  await page
    .getByLabel("TOWN / CITY / LOCALITY", { exact: true })
    .fill("New York");
  await page.getByLabel("POSTCODE / ZIP", { exact: false }).fill("10001");
  await page
    .getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true })
    .click();
  await expect(page.locator(".collections-order-review")).toContainText(
    "Local QA",
  );
  await expect(
    page.locator(".collections-order-breakdown:visible"),
  ).toContainText("£155.00");
  await expect(page.locator(".collections-order-review")).toContainText(
    /Vintage Blue/i,
  );
});
