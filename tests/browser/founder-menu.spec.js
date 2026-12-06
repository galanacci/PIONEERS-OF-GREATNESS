import { test, expect } from "@playwright/test";
for (const section of ["journey", "code", "mission"]) {
  test(`Founder ${section} MENU returns directly without a pop-up`, async ({
    page,
  }, testInfo) => {
    await page.goto("/#/founder", { waitUntil: "domcontentloaded" });
    const openSection = async () => {
      await page.locator(`[data-founder-section="${section}"]`).click();
      return page
        .locator("#founder-experience")
        .getByRole("button", { name: "MENU", exact: true });
    };
    let menu = await openSection();
    if (testInfo.project.name === "mobile") await menu.tap();
    else {
      await menu.hover();
      await expect(page.locator(".page-quick-menu")).toHaveCount(0);
      await menu.click();
    }
    await expect(page.locator("#founder-room")).not.toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect(page.locator(".page-quick-menu")).toHaveCount(0);
    await page.getByRole("menuitem", { name: "FOUNDER", exact: true }).click();
    menu = await openSection();
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#founder-room")).not.toHaveClass(/is-open/);
    await expect(page.locator("#menu-overlay")).toHaveClass(/is-open/);
    await expect(page.locator(".page-quick-menu")).toHaveCount(0);
  });
}
