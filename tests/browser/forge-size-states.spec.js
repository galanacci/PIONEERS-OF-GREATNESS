import { expect, test } from "@playwright/test";

test("FORGE size selection stays distinct from purple hover and focus feedback", async ({ page }, testInfo) => {
    test.setTimeout(60000);
    await page.goto("/?preview=collections&payment-test=forge");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:opening-complete")));
    await page.getByRole("menuitem", { name: "COLLECTIONS" }).click();
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 30000 });
    await page.getByRole("button", { name: "Made-to-order enquiry" }).click();

    const medium = page.getByRole("button", { name: "Select size M" });
    const large = page.getByRole("button", { name: "Select size L" });
    const neutral = async (button) => {
        await expect(button).toHaveAttribute("aria-pressed", "false");
        await expect(button).toHaveCSS("background-color", "rgb(0, 0, 0)");
        await expect(button).toHaveCSS("color", "rgb(255, 255, 255)");
        await expect(button).toHaveCSS("border-top-color", "rgba(255, 255, 255, 0.48)");
    };
    const selected = async (button) => {
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(button).toHaveCSS("background-color", "rgb(57, 37, 77)");
        await expect(button).toHaveCSS("border-top-color", "rgb(197, 163, 255)");
    };
    await neutral(medium);
    await neutral(large);
    if (testInfo.project.name === "mobile") {
        await medium.tap();
    } else {
        await medium.hover();
        await expect(medium).toHaveAttribute("aria-pressed", "false");
        await expect(medium).toHaveCSS("background-color", "rgb(0, 0, 0)");
        await expect(medium).toHaveCSS("color", "rgb(155, 112, 223)");
        await expect(medium).toHaveCSS("border-top-color", "rgba(255, 255, 255, 0.48)");
        await page.mouse.move(0, 0);
        await page.keyboard.press("Tab");
        await medium.focus();
        await expect(medium).toHaveCSS("outline-color", "rgb(155, 112, 223)");
        await expect(medium).toHaveCSS("outline-style", "none");
        await expect(medium).toHaveAttribute("aria-pressed", "false");
        await expect(medium).toHaveCSS("color", "rgb(155, 112, 223)");
        await medium.press("Space");
    }
    await selected(medium);
    if (testInfo.project.name === "mobile") await large.tap();
    else await large.click();
    await selected(large);
    await neutral(medium);
});
