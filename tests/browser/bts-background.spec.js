import { test, expect } from "@playwright/test";
import fs from "node:fs";
const payload = JSON.parse(
  fs.readFileSync(new URL("../../data/field-notes.json", import.meta.url)),
);
const multiple = payload.notes.find((note) => note.images.length > 1);
const single = payload.notes.find((note) => note.images.length === 1);
async function open(page, note = multiple) {
  await page.goto(`/#/behind-the-scenes/${note.id}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator(".field-note-viewer")).toBeVisible();
  await expect(page.locator("#room-transition")).toHaveCSS(
    "visibility",
    "hidden",
  );
  await expect(page.locator(".field-note-viewer-background")).toHaveAttribute(
    "aria-busy",
    "false",
  );
}
test("entry background fills the viewport and supports arrows, indicators, keyboard and swipe", async ({
  page,
}) => {
  await open(page);
  const image = page.locator(".field-note-viewer-background");
  const rect = await image.boundingBox(),
    viewport = page.viewportSize();
  expect(rect).toEqual({
    x: 0,
    y: 0,
    width: viewport.width,
    height: viewport.height,
  });
  await expect(image).toHaveCSS("object-fit", "cover");
  await expect(page.locator(".field-note-viewer-shade")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0.56)",
  );
  await expect(page.locator(".field-note-background-indicator")).toHaveCount(
    multiple.images.length,
  );
  await expect(image).toHaveAttribute("src", multiple.images[0]);
  await page
    .getByRole("button", { name: "Next entry image", exact: true })
    .click();
  await expect(image).toHaveAttribute("src", multiple.images[1]);
  await expect(page.locator(".field-note-background-count")).toHaveText(
    `2 / ${multiple.images.length}`,
  );
  await page
    .getByRole("button", { name: "Previous entry image", exact: true })
    .focus();
  await page.keyboard.press("ArrowLeft");
  await expect(image).toHaveAttribute("src", multiple.images[0]);
  const viewer = page.locator(".field-note-viewer");
  await viewer.dispatchEvent("pointerdown", {
    pointerId: 7,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
    clientX: 260,
    clientY: 300,
  });
  await viewer.dispatchEvent("pointerup", {
    pointerId: 7,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
    clientX: 160,
    clientY: 302,
  });
  await expect(image).toHaveAttribute("src", multiple.images[1]);
  await page
    .getByRole("button", {
      name: `Show entry image 1 of ${multiple.images.length}`,
      exact: true,
    })
    .click();
  await expect(image).toHaveAttribute("src", multiple.images[0]);
  await expect(page.locator(".field-notes-content")).toHaveAttribute(
    "inert",
    "",
  );
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(page).toHaveURL(/#\/behind-the-scenes$/);
  await expect(page.locator(".field-note-card").first()).toBeFocused();
});
test("single-image entries keep the full background without redundant gallery controls", async ({
  page,
}) => {
  await open(page, single);
  await expect(page.locator(".field-note-viewer-background")).toHaveAttribute(
    "src",
    single.images[0],
  );
  await expect(page.locator(".field-note-background-controls")).toBeHidden();
  await page
    .getByRole("button", {
      name: "Return to Behind The Scenes entries",
      exact: true,
    })
    .click();
  await expect(page.locator(".field-note-viewer")).toBeHidden();
  await expect(page.locator(".field-notes-content")).not.toHaveAttribute(
    "inert",
  );
});
test("long captions scroll independently with a fixed header, background and image controls", async ({
  page,
}) => {
  await page.route("**/data/field-notes.json", async (route) => {
    const data = structuredClone(payload);
    data.notes.find((n) => n.id === multiple.id).caption = Array(60)
      .fill("A longer entry for local reading-layout verification.")
      .join("\n\n");
    await route.fulfill({ json: data });
  });
  await open(page);
  const details = page.locator(".field-note-viewer-details"),
    header = page.locator(".field-note-viewer-header"),
    controls = page.locator(".field-note-background-controls");
  const h = await header.boundingBox(),
    c = await controls.boundingBox();
  expect(await details.evaluate((n) => n.scrollHeight > n.clientHeight)).toBe(
    true,
  );
  await details.evaluate((n) => (n.scrollTop = n.scrollHeight));
  expect((await header.boundingBox()).y).toBe(h.y);
  expect((await controls.boundingBox()).y).toBe(c.y);
  const d = await details.boundingBox();
  expect(d.y + d.height).toBeLessThanOrEqual(c.y);
  await expect(
    page.locator(".field-note-viewer-scroll-hint.is-text"),
  ).toHaveAttribute("data-direction", "up");
});
test("late image responses cannot overwrite the current selection", async ({
  page,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/" + multiple.images[1], async (route) => {
    await gate;
    await route.continue();
  });
  await open(page);
  await page
    .getByRole("button", { name: "Next entry image", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Previous entry image", exact: true })
    .click();
  release();
  await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
  }, multiple.images[1]);
  await expect(page.locator(".field-note-viewer-background")).toHaveAttribute(
    "src",
    multiple.images[0],
  );
  await expect(page.locator(".field-note-viewer-background")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.locator(".field-note-background-count")).toHaveText(
    `1 / ${multiple.images.length}`,
  );
});
