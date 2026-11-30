import { expect, test } from "@playwright/test";
import { quoteFor, paymentReady } from "../../js/rooms/made-to-order.js";

test.setTimeout(90000);
const enquiry = (page) => page.getByRole("button", { name: "Made-to-order enquiry", exact: true });
const continueButton = (page) => page.getByRole("button", { name: "CONTINUE TO YOUR DETAILS", exact: true });

async function openForge(page, { configured = false, testMode = false, missingContact = false } = {}) {
    if (configured || missingContact) await page.route("**/data/collections.json", async (route) => {
        const response = await route.fetch();
        const data = await response.json();
        if (configured) {
            // Synthetic bank details are confined to this browser fixture.
            data.madeToOrder.bank = { accountName: "TEST ACCOUNT", bankName: "TEST BANK", sortCode: "00-00-00",
                accountNumber: "00000000", iban: "TEST-IBAN", bic: "TEST-BIC" };
            data.products[0].madeToOrder.leadTime = "4–6 weeks";
        }
        if (missingContact) data.madeToOrder.enquiryEmail = null;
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
    await page.getByLabel("EMAIL", { exact: true }).fill("customer@example.com");
    await page.getByLabel("DELIVERY ADDRESS", { exact: true }).fill("1 Example Street");
    await page.getByLabel("TOWN / CITY", { exact: true }).fill("London");
    await page.getByLabel("POSTCODE / ZIP (IF APPLICABLE)").fill("SW1A 1AA");
    await page.getByLabel("COUNTRY", { exact: true }).fill("United Kingdom");
    await page.getByLabel("FIT QUESTIONS / ORDER NOTES (OPTIONAL)").fill("Please confirm sleeve length.");
}

async function reviewOrder(page) {
    await page.getByRole("button", { name: "Select size M", exact: true }).click();
    await continueButton(page).click();
    await fillCustomer(page);
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
}

test("UK customer completes the enquiry with placeholders and a complete email handoff", async ({ page }, testInfo) => {
    await openForge(page);
    await expect(page.locator('[data-collections-action="size"]')).toHaveCount(0);
    await expect(page.locator("#collections-product-price")).toContainText("£175.00");
    await continueButton(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Choose a size to continue" })).toBeVisible();
    await reviewOrder(page);
    await expect(page.locator(".collections-order-review")).toContainText("Test Customer");
    await expect(page.locator(".collections-order-review")).toContainText("To be confirmed by email before payment");
    await expect(page.locator(".collections-bank-details")).toContainText("do not transfer money yet");
    await expect(page.locator(".collections-order-payment-status")).toBeHidden();
    await expect(page.locator('.collections-order-breakdown:visible')).toContainText("£175.00 GBP");
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-feedback")).toContainText("Please confirm");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    const link = page.getByRole("link", { name: "OPEN EMAIL TO SEND ENQUIRY", exact: true });
    const href = decodeURIComponent(await link.getAttribute("href"));
    expect(href.startsWith("mailto:service@pioneersofgreatness.com?")).toBe(true);
    for (const text of ["Size: M", "Total: £175.00 GBP", "customer@example.com", "1 Example Street", "Please confirm sleeve length.", "Payment status: Not sent", "not a confirmed order"]) expect(href).toContain(text);
    expect(href).toMatch(/POG-[A-F0-9]{12}/);
    await expect(page.locator(".collections-order-final-copy")).toContainText("has not been sent");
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
    await openForge(page);
    await page.getByRole("button", { name: "Select size L", exact: true }).click();
    await continueButton(page).click();
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("FULL NAME", { exact: true })).toBeFocused();
    await fillCustomer(page);
    await page.getByLabel("EMAIL", { exact: true }).fill("invalid-email");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("EMAIL", { exact: true })).toBeFocused();
    await page.getByLabel("EMAIL", { exact: true }).fill("customer@example.com");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await page.getByRole("checkbox").check();
    const reference = (await page.locator(".collections-order-review").innerText()).match(/POG-[A-F0-9]{12}/)[0];
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await page.getByLabel("FULL NAME", { exact: true }).fill("Updated Customer");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    await expect(page.locator(".collections-order-review")).toContainText("Updated Customer");
    await page.screenshot({ path: testInfo.outputPath("review-payment-placeholder.png") });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", { detail: { index: 0 } })));
    await enquiry(page).click();
    await expect(page.locator(".collections-order-review")).toContainText(reference);
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await expect(page.getByLabel("FULL NAME", { exact: true })).toHaveValue("Updated Customer");
    await page.getByRole("button", { name: "BACK", exact: true }).click();
    await expect(page.getByRole("button", { name: "Select size L", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("pog:collections-open-product", { detail: { index: 1 } })));
    await enquiry(page).click();
    await expect(continueButton(page)).toBeDisabled();
    await expect(page.locator("#collections-order-name")).toHaveValue("");
});

test("regional estimates stay consistent and never invite an unconfirmed international transfer", async ({ page }) => {
    await openForge(page, { configured: true });
    await page.getByRole("button", { name: "Select size XL", exact: true }).click();
    const regions = [["uk", "£175.00"], ["europe", "£195.00"], ["north-america", "£205.00"], ["asia", "£210.00"], ["oceania", "£210.00"], ["rest-of-world", "£215.00"]];
    for (const [region, total] of regions) {
        await page.getByLabel("DELIVERY REGION", { exact: true }).selectOption(region);
        await expect(page.locator('.collections-order-breakdown:visible')).toContainText(`${total} GBP`);
    }
    await expect(page.getByLabel("DELIVERY REGION", { exact: true })).toHaveCSS("border-radius", "0px");
    await continueButton(page).click();
    await fillCustomer(page);
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-order-feedback")).toContainText("country and delivery region do not match");
    await page.getByLabel("COUNTRY", { exact: true }).fill("Brazil");
    await page.getByRole("button", { name: "REVIEW YOUR ENQUIRY", exact: true }).click();
    await expect(page.locator(".collections-bank-details")).not.toContainText("TEST-IBAN");
    await expect(page.locator(".collections-order-instructions")).toContainText("confirm");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/Estimated total: £215.00 GBP/);
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/Payment status: Not sent/);
});

test("configured UK bank transfer keeps the reference and never claims verified payment", async ({ page }) => {
    await openForge(page, { configured: true });
    await reviewOrder(page);
    await expect(page.locator(".collections-bank-details")).toContainText("00-00-00");
    await expect(page.locator(".collections-bank-details")).toContainText("£175.00 GBP");
    const reference = (await page.locator(".collections-bank-details").innerText()).match(/POG-[A-F0-9]{12}/)[0];
    await page.getByLabel("PAYMENT STATUS", { exact: true }).selectOption("sent");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "PREPARE EMAIL ENQUIRY", exact: true }).click();
    const draft = page.getByLabel("Enquiry details to copy");
    await expect(draft).toHaveValue(/NOT YET VERIFIED/);
    await expect(draft).toHaveValue(new RegExp(reference));
    await expect(page.locator(".collections-order-final-copy")).toContainText("has not been sent");
});

test("test mode walks through every step without an email link or a real payment request", async ({ page }) => {
    await openForge(page, { configured: true, testMode: true });
    await reviewOrder(page);
    await expect(page.locator(".collections-order-test-banner")).toContainText("DO NOT TRANSFER MONEY");
    await expect(page.locator(".collections-bank-details")).not.toContainText("00000000");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "PREVIEW TEST ENQUIRY", exact: true }).click();
    await expect(page.getByLabel("Enquiry details to copy")).toHaveValue(/TEST ONLY — DO NOT TRANSFER MONEY/);
    await expect(page.locator(".collections-order-email")).not.toHaveAttribute("href");
    await expect(page.locator(".collections-order-final-copy")).toContainText("Nothing has been sent");
    expect(await page.evaluate(() => Object.keys(localStorage).some((key) => /customer|enquiry|address/.test(key)))).toBe(false);
});

test("missing enquiry inbox cannot prepare an undeliverable order", async ({ page }) => {
    await openForge(page, { missingContact: true });
    await expect(continueButton(page)).toBeDisabled();
    await expect(page.locator(".collections-order-feedback")).toContainText("temporarily unavailable");
    await expect(page.locator(".collections-order-email")).not.toHaveAttribute("href");
});

test("unpriced, estimated or incomplete totals cannot enable bank transfer", () => {
    const settings = { enquiryEmail: "orders@example.com", bank: { accountName: "TEST", bankName: "TEST", sortCode: "00", accountNumber: "00" } };
    const product = { madeToOrder: { enabled: true, leadTime: "4 weeks", basePriceMinor: 17500, currency: "GBP", markets: [{ id: "uk", shippingMinor: null }] } };
    expect(quoteFor(product, "uk")).toBeNull();
    expect(paymentReady(settings, product, null)).toBe(false);
    product.madeToOrder.markets[0].shippingMinor = 0;
    const quote = quoteFor(product, "uk");
    expect(paymentReady(settings, product, quote)).toBe(true);
    expect(paymentReady(settings, product, { ...quote, shippingEstimate: true })).toBe(false);
    expect(paymentReady(settings, product, { ...quote, international: true })).toBe(false);
    expect(paymentReady({ ...settings, enquiryEmail: null }, product, quote)).toBe(false);
    product.madeToOrder.markets[0].shippingMinor = -100;
    expect(quoteFor(product, "uk")).toBeNull();
    expect(quoteFor(product, "unlisted-destination")).toBeNull();
});
