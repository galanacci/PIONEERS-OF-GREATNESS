import { expect, test } from "@playwright/test";
import { quoteFor } from "../../js/rooms/made-to-order.js";

test.setTimeout(90000);
const enquiry = (page) => page.getByRole("button", { name: "Made-to-order enquiry", exact: true });
const continueButton = (page) => page.getByRole("button", { name: "CONTINUE TO DELIVERY ADDRESS", exact: true });

async function openForge(page, { configured = false, testMode = false, missingContact = false, extraStudy = false } = {}) {
    if (configured || missingContact || extraStudy) await page.route("**/data/collections.json", async (route) => {
        const response = await route.fetch();
        const data = await response.json();
        if (configured) {
            // Synthetic bank details are confined to this browser fixture.
            data.madeToOrder.bank = { accountName: "TEST ACCOUNT", bankName: "TEST BANK", sortCode: "00-00-00",
                accountNumber: "00000000", iban: "TEST-IBAN", bic: "TEST-BIC" };
            data.products[0].madeToOrder.leadTime = "4–6 weeks";
        }
        if (missingContact) data.madeToOrder.enquiryEmail = null;
        if (extraStudy) data.products.push({
            ...data.products[0], id: "test-study", title: "PREVIEW STUDY", madeToOrder: { enabled: false }
        });
        await route.fulfill({ json: data });
    });
    await page.goto(`/?preview=collections${testMode ? "&payment-test=forge" : ""}`);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:opening-complete")));
    await page.getByRole("menuitem", { name: "COLLECTIONS" }).click();
    await expect(page.locator("#collections-stage")).toHaveClass(/is-ready/, { timeout: 20000 });
    await expect(page.locator("#room-transition")).not.toHaveClass(/is-active/, { timeout: 30000 });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", { detail: { index: 0 } })));
    await enquiry(page).click();
}

async function fillCustomer(page) {
    await page.getByLabel("FULL NAME", { exact: true }).fill("Test Customer");
    await page.getByLabel("ADDRESS LINE 1", { exact: true }).fill("10 Example Street");
    await page.getByLabel("ADDRESS LINE 2 (OPTIONAL)", { exact: true }).fill("Flat 2");
    await page.getByLabel("TOWN / CITY / LOCALITY", { exact: true }).fill("London");
    await page.getByLabel("POSTCODE / ZIP", { exact: false }).fill("SW1A 1AA");
    await page.getByLabel("DELIVERY COUNTRY", { exact: true }).fill("United Kingdom");
    await page.getByLabel("FIT QUESTIONS / ORDER NOTES (OPTIONAL)").fill("Please confirm sleeve length.");
}

async function reviewOrder(page) {
    await page.getByRole("button", { name: "Select size M", exact: true }).click();
    await continueButton(page).click();
    await fillCustomer(page);
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
}

test("UK customer reviews the full delivery address and prepares an enquiry without paying", async ({ page }, testInfo) => {
    await openForge(page);
    await expect(page.locator('[data-collections-action="size"]')).toHaveCount(0);
    await expect(page.locator("#collections-product-price")).toContainText("£175.00");
    await expect(page.locator(".collections-order-intro")).toContainText("unique payment link to pay by bank transfer");
    const progress = page.locator(".collections-order-progress");
    await expect(progress.locator('[aria-current="step"]')).toHaveCSS("border-top-color", "rgb(155, 112, 223)");
    await expect(progress.getByText("Delivery address")).toHaveCSS("border-top-color", "rgb(79, 79, 79)");
    await expect(continueButton(page)).toHaveCSS("background-color", "rgb(245, 245, 245)");
    if (testInfo.project.name === 'desktop') {
        await continueButton(page).hover();
        await expect(continueButton(page)).toHaveCSS('color', 'rgb(155, 112, 223)');
        await expect(continueButton(page)).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
        await expect(continueButton(page)).toHaveCSS('background-color', 'rgb(0, 0, 0)');
        await page.mouse.move(0, 0);
    }
    await expect(page.locator(".collections-order-dispatch")).toHaveText("We aim to make and dispatch your piece within 2–3 weeks of receiving payment. Delivery time is separate.");
    await continueButton(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Choose a size to continue" })).toBeVisible();
    await page.getByRole('button', { name: 'Select size M', exact: true }).click();
    await continueButton(page).click();
    await expect(progress.locator('li').nth(0)).toHaveClass('is-complete');
    await expect(progress.locator('li').nth(0)).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
    await expect(progress.locator('li').nth(1)).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
    await expect(progress.locator('li').nth(2)).toHaveCSS('border-top-color', 'rgb(79, 79, 79)');
    const nameField = page.getByLabel('FULL NAME', { exact: true });
    await nameField.focus();
    await expect(nameField).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
    await expect(nameField).toHaveCSS('outline-color', 'rgb(155, 112, 223)');
    if (testInfo.project.name === 'desktop') {
        const addressField = page.getByLabel('ADDRESS LINE 1', { exact: true });
        await addressField.hover();
        await expect(addressField).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
        await page.mouse.move(0, 0);
    }
    await page.screenshot({ path: testInfo.outputPath('purple-delivery-address.png') });
    await fillCustomer(page);
    await page.getByRole('button', { name: 'REVIEW YOUR ENQUIRY', exact: true }).click();
    await expect(progress.locator('.is-complete')).toHaveCount(2);
    for (let i = 0; i < 3; i++) await expect(progress.locator('li').nth(i)).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
    await expect(page.locator(".collections-order-review")).toContainText("Test Customer");
    await expect(page.locator(".collections-order-review")).toContainText(/Delivery address.*10 Example Street.*Flat 2.*London.*SW1A 1AA.*United Kingdom/s);
    await expect(page.locator(".collections-order-review")).toContainText("2–3 weeks from receipt of payment. Delivery time is separate.");
    await expect(page.locator(".collections-order-instructions")).toContainText("Nothing is due now");
    await expect(page.locator(".collections-order-instructions")).toContainText("single-use payment link for the total shown, including delivery");
    await expect(page.locator(".collections-bank-details, .collections-order-payment-status, #collections-order-email")).toHaveCount(0);
    await expect(page.locator('.collections-order-breakdown:visible')).toContainText("£175.00 GBP");
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    await expect(progress.locator('.is-complete')).toHaveCount(3);
    for (let i = 0; i < 4; i++) await expect(progress.locator('li').nth(i)).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
    const link = page.getByRole("link", { name: "OPEN EMAIL TO SEND ENQUIRY", exact: true });
    const href = decodeURIComponent(await link.getAttribute("href"));
    expect(href.startsWith("mailto:service@pioneersofgreatness.com?")).toBe(true);
    for (const text of ["Size: M", "Total: £175.00 GBP", "Estimated dispatch: 2–3 weeks from receipt of payment", "Delivery address:\n10 Example Street\nFlat 2\nLondon\nSW1A 1AA\nUnited Kingdom", "Please confirm sleeve length."]) expect(href).toContain(text);
    expect(href).not.toContain("Please confirm the dispatch estimate and the final total including delivery.");
    expect(href).not.toContain("I understand this is an enquiry, not a confirmed order.");
    expect(href).toMatch(/POG-[A-F0-9]{12}/);
    expect(href).not.toMatch(/confirm availability|monzo\.com\/pay\//i);
    await expect(page.locator(".collections-order-final-copy")).toContainText("has not been sent");
    await expect(page.locator(".collections-order-timeline")).toContainText("use it to pay by bank transfer");
    await expect(page.locator('.collections-order-timeline')).toContainText('single-use payment link');
    await expect(page.locator('#collections-product-drawer')).not.toContainText(/Monzo/i);
    if (testInfo.project.name === 'desktop') {
        await link.hover();
        await expect(link).toHaveCSS('color', 'rgb(155, 112, 223)');
        await expect(link).toHaveCSS('border-top-color', 'rgb(155, 112, 223)');
        await expect(link).toHaveCSS('background-color', 'rgb(0, 0, 0)');
        await page.mouse.move(0, 0);
    }
    await expect(page.locator("[data-collections-panel=enquiry] a[href]")).toHaveCount(1);
    await page.screenshot({ path: testInfo.outputPath("enquiry-ready.png") });
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Unavailable"); } } }));
    await page.getByRole("button", { name: "COPY ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-feedback")).toContainText("text is selected");
    expect(await page.getByLabel("Enquiry details to copy").evaluate((node) => node.selectionEnd - node.selectionStart)).toBeGreaterThan(100);
    await page.keyboard.press("Escape");
    await expect(enquiry(page)).toBeFocused();
    await expect(page.locator("#collections-product-drawer")).toHaveAttribute("inert", "");
});

test("customer details are validated and preserved when editing or reopening FORGE", async ({ page }, testInfo) => {
    await openForge(page, { extraStudy: true });
    await page.getByRole("button", { name: "Select size L", exact: true }).click();
    await continueButton(page).click();
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("FULL NAME", { exact: true })).toBeFocused();
    await expect(page.getByLabel("ADDRESS LINE 1", { exact: true })).toHaveCSS("background-color", "rgb(23, 23, 23)");
    await expect(page.getByLabel("ADDRESS LINE 1", { exact: true })).toHaveCSS("border-top-color", "rgb(115, 115, 115)");
    await fillCustomer(page);
    for (const [label, value] of [
        ["ADDRESS LINE 1", "10 Example Street"],
        ["TOWN / CITY / LOCALITY", "London"],
        ["POSTCODE / ZIP", "SW1A 1AA"]
    ]) {
        const field = page.getByLabel(label, { exact: true });
        await field.fill(" ");
        await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
        await expect(field).toBeFocused();
        await field.fill(value);
    }
    await page.getByLabel("DELIVERY COUNTRY", { exact: true }).fill(" ");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("DELIVERY COUNTRY", { exact: true })).toBeFocused();
    await page.getByLabel("DELIVERY COUNTRY", { exact: true }).fill("United Kingdom");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    const reference = (await page.locator(".collections-order-review").innerText()).match(/POG-[A-F0-9]{12}/)[0];
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await page.getByLabel("FULL NAME", { exact: true }).fill("Updated Customer");
    await page.getByLabel("ADDRESS LINE 1", { exact: true }).fill("12 Example Street");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-review")).toContainText("Updated Customer");
    await expect(page.locator(".collections-order-review")).toContainText("12 Example Street");
    await page.screenshot({ path: testInfo.outputPath("review-enquiry.png") });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", { detail: { index: 0 } })));
    await enquiry(page).click();
    await expect(page.locator(".collections-order-review")).toContainText(reference);
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await expect(page.getByLabel("FULL NAME", { exact: true })).toHaveValue("Updated Customer");
    await expect(page.getByLabel("ADDRESS LINE 1", { exact: true })).toHaveValue("12 Example Street");
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await expect(page.getByRole("button", { name: "Select size L", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", { detail: { index: 1 } })));
    await enquiry(page).click();
    await expect(continueButton(page)).toBeDisabled();
    await expect(page.locator("#collections-order-name")).toHaveValue("");
});

test("regional delivery charges are final and stay consistent through the enquiry draft", async ({ page }) => {
    await openForge(page, { configured: true });
    await page.getByRole("button", { name: "Select size XL", exact: true }).click();
    const regions = [["uk", "£175.00"], ["europe", "£195.00"], ["north-america", "£205.00"], ["asia", "£210.00"], ["oceania", "£210.00"], ["rest-of-world", "£215.00"]];
    for (const [region, total] of regions) {
        await page.getByLabel("DELIVERY REGION", { exact: true }).selectOption(region);
        await expect(page.locator('.collections-order-breakdown:visible')).toContainText(`${total} GBP`);
        await expect(page.locator('.collections-order-breakdown:visible dt')).toHaveText(['Piece', 'Delivery', 'Total']);
        await expect(page.locator('#collections-product-price')).not.toContainText('ESTIMATED');
        await expect(page.locator('.collections-order-note').filter({ hasText: 'Delivery is an estimate' })).toHaveCount(0);
    }
    await expect(page.getByLabel("DELIVERY REGION", { exact: true })).toHaveCSS("border-radius", "0px");
    await continueButton(page).click();
    await fillCustomer(page);
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-feedback")).toContainText("country and delivery region do not match");
    await page.getByLabel("DELIVERY COUNTRY", { exact: true }).fill("Brazil");
    await page.getByLabel("ADDRESS LINE 2 (OPTIONAL)", { exact: true }).fill("");
    await page.getByLabel("TOWN / CITY / LOCALITY", { exact: true }).fill("São Paulo");
    await page.getByLabel("COUNTY / STATE / REGION (OPTIONAL)", { exact: true }).fill("SP");
    await page.getByLabel("POSTCODE / ZIP (OPTIONAL)", { exact: true }).fill("");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator("#collections-product-drawer")).not.toContainText("TEST-IBAN");
    await expect(page.locator(".collections-order-instructions")).toContainText("total shown, including delivery");
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/Delivery: £40.00\nTotal: £215.00 GBP/);
    await expect(page.getByLabel("Enquiry details to copy")).not.toHaveValue(/Estimated total|Estimated delivery|Please confirm the dispatch estimate|not a confirmed order/);
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/Delivery address:\n10 Example Street\nSão Paulo\nSP\nBrazil/);
});

test("legacy bank settings never expose payment and fit help can be requested", async ({ page }) => {
    await openForge(page, { configured: true });
    await page.getByRole("button", { name: "Help me choose a size" }).click();
    await continueButton(page).click();
    await fillCustomer(page);
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-review")).toContainText("Help me choose");
    await expect(page.locator(".collections-order-review")).toContainText("4–6 weeks from receipt of payment. Delivery time is separate.");
    await expect(page.locator("#collections-product-drawer")).not.toContainText("00-00-00");
    await expect(page.getByLabel("PAYMENT STATUS", { exact: true })).toHaveCount(0);
    const reference = (await page.locator(".collections-order-review").innerText()).match(/POG-[A-F0-9]{12}/)[0];
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    const draft = page.getByLabel("Enquiry details to copy");
    await expect(draft).toHaveValue(/Size: Help me choose/);
    await expect(draft).toHaveValue(new RegExp(reference));
    await expect(draft).not.toHaveValue(/Payment status|Payment reference|TEST ACCOUNT/);
});

test("test mode walks through every step without an email link or a real payment request", async ({ page }) => {
    await openForge(page, { configured: true, testMode: true });
    await reviewOrder(page);
    await expect(page.locator(".collections-order-test-banner")).toContainText("DO NOT TRANSFER MONEY");
    await expect(page.locator("#collections-product-drawer")).not.toContainText("00000000");
    await page.getByRole("button", { name: "PREVIEW TEST ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/TEST ONLY. DO NOT SEND OR TRANSFER MONEY/);
    await expect(page.locator(".collections-order-email")).not.toHaveAttribute("href");
    await expect(page.locator(".collections-order-final-copy")).toContainText("Nothing has been sent");
    await expect(page.locator("[data-collections-panel=enquiry] a[href]")).toHaveCount(0);
    await expect(page.locator("#collections-product-drawer")).not.toContainText("service@pioneersofgreatness.com");
    expect(await page.evaluate(() => Object.keys(localStorage).some((key) => /customer|enquiry|address/.test(key)))).toBe(false);
});

test("missing enquiry inbox cannot prepare an undeliverable order", async ({ page }) => {
    await openForge(page, { missingContact: true });
    await expect(continueButton(page)).toBeDisabled();
    await expect(page.locator(".collections-order-feedback")).toContainText("temporarily unavailable");
    await expect(page.locator(".collections-order-email")).not.toHaveAttribute("href");
});

test("delivery estimates reject missing or invalid prices", () => {
    const product = { madeToOrder: { enabled: true, basePriceMinor: 17500, currency: "GBP", markets: [{ id: "uk", shippingMinor: null }] } };
    expect(quoteFor(product, "uk")).toBeNull();
    product.madeToOrder.markets[0].shippingMinor = 0;
    expect(quoteFor(product, "uk").display).toBe("£175.00");
    product.madeToOrder.markets[0].shippingMinor = -100;
    expect(quoteFor(product, "uk")).toBeNull();
    expect(quoteFor(product, "unlisted-destination")).toBeNull();
});
