// Prices use integer minor units; delivery estimates never become payment requests.
export function quoteFor(product, marketId) {
    const pricing = product.madeToOrder;
    const market = pricing?.markets?.find((entry) => entry.id === marketId);
    if (!market || !Number.isSafeInteger(pricing.basePriceMinor) || pricing.basePriceMinor <= 0 ||
        !Number.isSafeInteger(market.shippingMinor) || market.shippingMinor < 0 || !/^[A-Z]{3}$/.test(pricing.currency)) return null;
    const totalMinor = pricing.basePriceMinor + market.shippingMinor;
    if (!Number.isSafeInteger(totalMinor)) return null;
    try {
        const formatter = new Intl.NumberFormat("en-GB", { style: "currency", currency: pricing.currency });
        const digits = formatter.resolvedOptions().maximumFractionDigits;
        const format = (minor) => formatter.format(minor / 10 ** digits);
        return { ...market, currency: pricing.currency, totalMinor, display: format(totalMinor),
            baseDisplay: format(pricing.basePriceMinor), shippingDisplay: format(market.shippingMinor) };
    } catch { return null; }
}

const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || "");

export function paymentReady(config, product, quote) {
    const bank = config.bank || {};
    const domestic = bank.sortCode && bank.accountNumber;
    const international = bank.iban && bank.bic;
    return Boolean(product.madeToOrder?.enabled && quote && !quote.shippingEstimate &&
        Number.isSafeInteger(quote.totalMinor) && quote.totalMinor > 0 &&
        product.madeToOrder.leadTime && validEmail(config.enquiryEmail) &&
        bank.accountName && bank.bankName && (quote.international ? international : domestic));
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

function rowsInto(list, rows) {
    list.replaceChildren(...rows.flatMap(([label, value]) => [element("dt", "", label), element("dd", "", value)]));
}

export function initMadeToOrder(page) {
    const panel = page.querySelector('[data-collections-panel="enquiry"]');
    const price = page.querySelector("#collections-product-price");
    const action = page.querySelector('[data-collections-action="enquiry"]');
    const drawer = page.querySelector("#collections-product-drawer");
    const sizeFields = panel.querySelector(".collections-order-size");
    const heading = element("h3", "collections-panel-label", "MADE TO ORDER");
    heading.id = "collections-order-heading";
    panel.setAttribute("aria-labelledby", heading.id);
    const intro = element("p", "collections-order-intro", "Choose your piece. Check the details. Make it yours.");
    const testBanner = element("p", "collections-order-test-banner", "TEST CHECKOUT — NO PAYMENT WILL BE TAKEN. DO NOT TRANSFER MONEY.");
    const progress = element("ol", "collections-order-progress");
    progress.setAttribute("aria-label", "Made-to-order progress");
    const progressItems = ["Size & delivery", "Your details", "Review & payment", "Enquiry"].map((label) => {
        const item = element("li", "", label); progress.append(item); return item;
    });
    const form = element("form", "collections-order-form");
    form.noValidate = true;
    const steps = progressItems.map((_, index) => {
        const section = element("section", "collections-order-step");
        section.dataset.orderStep = index + 1; form.append(section); return section;
    });
    const titles = ["01 / SIZE & DELIVERY", "02 / YOUR DETAILS", "03 / REVIEW & PAYMENT", "04 / YOUR ENQUIRY IS READY"].map((title, index) => {
        const node = element("h4", "collections-order-step-title", title);
        node.tabIndex = -1; steps[index].append(node); return node;
    });
    const summary = element("p", "collections-order-summary");
    summary.setAttribute("aria-live", "polite");
    const marketLabel = element("label", "", "DELIVERY REGION");
    const select = element("select");
    select.id = "collections-order-market"; marketLabel.htmlFor = select.id;
    const breakdown = element("dl", "collections-order-breakdown");
    const deliveryNote = element("p", "collections-order-note");
    const fitNote = element("p", "collections-order-note", "Unsure of your size? Mention fit or measurement questions in your enquiry before paying.");
    steps[0].append(sizeFields, marketLabel, select, summary, breakdown, deliveryNote, fitNote);

    const customer = {};
    const fieldGrid = element("div", "collections-order-fields");
    const fieldSpecs = [
        ["name", "FULL NAME", "name", true, 120],
        ["email", "EMAIL", "email", true, 160],
        ["address", "DELIVERY ADDRESS", "street-address", true, 350],
        ["city", "TOWN / CITY", "address-level2", true, 100],
        ["postcode", "POSTCODE / ZIP (IF APPLICABLE)", "postal-code", false, 30],
        ["country", "COUNTRY", "country-name", true, 80],
        ["notes", "FIT QUESTIONS / ORDER NOTES (OPTIONAL)", "off", false, 400]
    ];
    fieldSpecs.forEach(([key, label, autocomplete, required, maxLength]) => {
        const wrapper = element("div", `collections-order-field collections-order-field--${key}`);
        const caption = element("label", "", label);
        const input = element(["address", "notes"].includes(key) ? "textarea" : "input");
        input.id = `collections-order-${key}`; input.name = key;
        input.autocomplete = autocomplete; input.required = required; input.maxLength = maxLength;
        if (input.tagName === "INPUT") input.type = key === "email" ? "email" : "text";
        else input.rows = key === "notes" ? 3 : 2;
        caption.htmlFor = input.id; wrapper.append(caption, input); fieldGrid.append(wrapper);
        customer[key] = input;
        input.addEventListener("input", () => { input.setCustomValidity(""); acknowledged.checked = false; });
    });
    steps[1].append(fieldGrid, element("p", "collections-order-note", "These details stay in this tab until you choose to send the enquiry from your email app. Nothing is submitted automatically."));

    const review = element("dl", "collections-order-review");
    const reviewCosts = element("dl", "collections-order-breakdown");
    const instructions = element("p", "collections-order-instructions");
    const bankList = element("dl", "collections-bank-details");
    const paymentLabel = element("label", "collections-order-payment-status", "PAYMENT STATUS");
    const paymentStatus = element("select");
    paymentStatus.id = "collections-order-payment-status"; paymentLabel.htmlFor = paymentStatus.id;
    for (const [value, text] of [["not-sent", "Not sent — enquiry only"], ["sent", "Transfer sent — awaiting verification"]]) {
        const option = element("option", "", text); option.value = value; paymentStatus.append(option);
    }
    const acknowledgement = element("label", "collections-order-check");
    const acknowledged = element("input");
    acknowledged.type = "checkbox"; acknowledged.id = "collections-order-acknowledged";
    acknowledgement.append(acknowledged, element("span", "", "I have checked my size and delivery details. I understand this enquiry is not a confirmed order; P°G will confirm the details, production time and payment by email."));
    const process = element("ol", "collections-order-timeline");
    ["You send your enquiry to P°G.", "We confirm the details, delivery cost and production time by email.", "After payment is verified, we confirm your order and begin making your piece.", "We email your dispatch details when your piece is ready."].forEach((text) => process.append(element("li", "", text)));
    steps[2].append(review, reviewCosts, instructions, bankList, paymentLabel, paymentStatus, acknowledgement);
    const finalCopy = element("p", "collections-order-final-copy");
    const email = element("a", "collections-order-email", "OPEN EMAIL TO SEND ENQUIRY");
    const recipient = element("p", "collections-order-note");
    const draft = element("textarea", "collections-order-draft");
    draft.readOnly = true; draft.setAttribute("aria-label", "Enquiry details to copy");
    const copy = element("button", "collections-order-secondary", "COPY ENQUIRY");
    copy.type = "button";
    const after = element("h4", "collections-order-step-title", "WHAT HAPPENS NEXT");
    steps[3].append(finalCopy, email, recipient, draft, copy, after, process);
    const feedback = element("p", "collections-order-feedback");
    feedback.setAttribute("role", "status");
    const navigation = element("div", "collections-order-navigation");
    const previous = element("button", "collections-order-secondary", "BACK"); previous.type = "button";
    const next = element("button", "collections-order-primary", "CONTINUE TO YOUR DETAILS"); next.type = "submit";
    navigation.append(previous, next); form.append(feedback, navigation);
    panel.replaceChildren(testBanner, heading, intro, progress, form);

    // Customer details deliberately remain in memory, never localStorage or analytics.
    let product, config = {}, size = null, reference = "", details = "", step = 0, testMode = false;
    const quote = () => quoteFor(product, select.value);
    const canPay = () => !testMode && paymentReady(config, product, quote());
    const costRows = () => {
        const cost = quote();
        return cost ? [["Piece", cost.baseDisplay], [cost.shippingEstimate ? "Estimated delivery" : "Delivery", cost.shippingMinor === 0 ? "Included" : cost.shippingDisplay],
            [cost.shippingEstimate ? "Estimated total" : "Total", `${cost.display} ${cost.currency}`]] : [];
    };
    const personRows = () => [["Name", customer.name.value.trim()], ["Email", customer.email.value.trim()],
        ["Delivery address", [customer.address, customer.city, customer.postcode, customer.country].map((input) => input.value.trim()).filter(Boolean).join(", ")],
        ...(customer.notes.value.trim() ? [["Notes", customer.notes.value.trim()]] : [])];
    const moveTo = (value) => {
        step = value; render(); drawer.scrollTop = 0; titles[step].focus({ preventScroll: true });
    };
    const render = () => {
        const cost = quote(), payable = canPay(), contactReady = validEmail(config.enquiryEmail);
        const enabled = Boolean(product.madeToOrder?.enabled && cost);
        testBanner.hidden = !testMode;
        price.textContent = cost ? `${cost.baseDisplay} · ${cost.international ? `+ ${cost.shippingDisplay} ${cost.shippingEstimate ? "ESTIMATED " : ""}DELIVERY` : "UK DELIVERY INCLUDED"}` : product.price;
        summary.textContent = `${product.title} · ${size ? `SIZE ${size}` : "CHOOSE YOUR SIZE"}${cost ? ` · ${cost.display}` : ""}`;
        deliveryNote.textContent = !enabled ? "This piece is a private preview. Enquiries are not open yet." : cost.international
            ? `${cost.shippingEstimate ? "Delivery is an estimate. We will confirm the final delivery cost before you pay. " : ""}Import duties and local taxes may be charged separately by your destination country.`
            : "UK delivery is included. Each piece is made to order. Production time will be confirmed before your order is accepted.";
        rowsInto(breakdown, costRows()); rowsInto(reviewCosts, costRows());
        rowsInto(review, [["Piece", product.title], ["Size", size || "Choose your size"], ["Delivery region", cost?.label || "To be confirmed"],
            ...personRows(), ["Production time", product.madeToOrder?.leadTime || "To be confirmed by email before payment"], ["Enquiry reference", reference]]);
        const bank = config.bank || {};
        const bankRows = payable ? [["Account name", bank.accountName], ["Bank", bank.bankName],
            ...(cost.international ? [["IBAN", bank.iban], ["BIC", bank.bic]] : [["Sort code", bank.sortCode], ["Account number", bank.accountNumber]]),
            ["Amount", `${cost.display} ${cost.currency}`], ["Payment reference", reference]]
            : [["Bank details", "To be provided by P°G — do not transfer money yet"], ["Enquiry reference", reference]];
        rowsInto(bankList, bankRows); bankList.classList.toggle("is-placeholder", !payable);
        instructions.textContent = !enabled ? "This piece is a private preview. Enquiries are not open yet." : testMode ? "Preview only. Bank details and production time are placeholders. No money should be transferred."
            : payable ? `Production time: ${product.madeToOrder.leadTime}. Pay by bank transfer using the exact amount and reference below, then send your enquiry. Payment must be verified by P°G before your order is confirmed. You can also enquire before paying.`
                : "You can send your enquiry now. We will reply with the confirmed production time, delivery cost and payment instructions. Please do not send payment until these details are confirmed.";
        paymentLabel.hidden = paymentStatus.hidden = !payable;
        if (!payable) paymentStatus.value = "not-sent";
        steps.forEach((section, index) => { section.hidden = index !== step; });
        progressItems.forEach((item, index) => {
            if (index === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
            item.classList.toggle("is-complete", index < step);
        });
        previous.hidden = step === 0; previous.textContent = step === 3 ? "EDIT ENQUIRY" : "BACK";
        next.hidden = step === 3; next.disabled = !enabled || (!testMode && !contactReady);
        next.textContent = ["CONTINUE TO YOUR DETAILS", "REVIEW YOUR ENQUIRY", testMode ? "PREVIEW TEST ENQUIRY" : "PREPARE EMAIL ENQUIRY"][step] || "";
        feedback.textContent = enabled && !testMode && !contactReady ? "Enquiries are temporarily unavailable. Please try again later." : "";
        if (step !== 3) return;
        const paymentText = payable && paymentStatus.value === "sent" ? "Customer reports transfer sent — NOT YET VERIFIED" : "Not sent — enquiry only";
        details = `${testMode ? "TEST ONLY — DO NOT TRANSFER MONEY\n" : ""}MADE-TO-ORDER ENQUIRY — ${reference}\n${[
            ["Piece", product.title], ["Size", size], ["Delivery region", cost.label], ...costRows(), ...personRows(),
            ["Production time", product.madeToOrder.leadTime || "To be confirmed before payment"], ["Payment status", paymentText], ["Payment reference", reference]
        ].map(([key, value]) => `${key}: ${value}`).join("\n")}\n\nPlease confirm availability, delivery cost, production time and payment instructions.\nThis is an enquiry, not a confirmed order.\n`;
        draft.value = details; email.hidden = testMode || !contactReady; email.removeAttribute("href");
        if (!email.hidden) email.href = `mailto:${config.enquiryEmail}?subject=${encodeURIComponent(`Made to order — ${reference}`)}&body=${encodeURIComponent(details)}`;
        finalCopy.textContent = testMode ? "Test enquiry ready. Nothing has been sent and no payment has been taken. The steps below preview the real journey."
            : "Your enquiry is ready, but has not been sent. Open your email app, review the draft and press Send there. If your email app does not open, copy the details below into a new email.";
        recipient.textContent = `Send to: ${config.enquiryEmail || "To be confirmed"} · Reference: ${reference}`;
        copy.textContent = testMode ? "COPY TEST ENQUIRY" : "COPY ENQUIRY";
        titles[3].textContent = testMode ? "04 / TEST ENQUIRY READY" : "04 / YOUR ENQUIRY IS READY";
    };
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (step >= 3 || !product.madeToOrder?.enabled || !quote() || (!testMode && !validEmail(config.enquiryEmail))) return;
        if (!size || !product.sizes.includes(size)) {
            moveTo(0); feedback.textContent = "Choose a size to continue."; sizeFields.querySelector("button")?.focus(); return;
        }
        if (step === 1 || step === 2) {
            for (const input of Object.values(customer)) {
                input.setCustomValidity(input.required && !input.value.trim() ? "Please complete this field." : "");
                if (!input.checkValidity()) {
                    moveTo(1); input.reportValidity(); feedback.textContent = "Check your name, email and delivery address before continuing."; return;
                }
            }
            const ukCountry = /^(united kingdom|uk|u\.?k\.?|gb|great britain|britain|england|scotland|wales|northern ireland)$/i.test(customer.country.value.trim());
            if (quote().international === ukCountry) {
                moveTo(1);
                customer.country.setCustomValidity("Please make sure your country matches the delivery region chosen in step 1.");
                customer.country.reportValidity();
                feedback.textContent = "Your country and delivery region do not match. Use Back to change the region, or correct your country.";
                return;
            }
        }
        if (step === 2 && !acknowledged.checked) {
            feedback.textContent = "Please confirm you have checked your details before preparing the enquiry."; acknowledged.focus(); return;
        }
        moveTo(step + 1);
    });
    previous.addEventListener("click", () => moveTo(step - 1));
    select.addEventListener("change", () => { acknowledged.checked = false; paymentStatus.value = "not-sent"; render(); });
    copy.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(details);
            feedback.textContent = "Enquiry copied. Paste it into your email and send it when you are ready.";
        } catch {
            draft.focus(); draft.select();
            feedback.textContent = "Automatic copy unavailable. The enquiry text is selected; copy it and email it to the address above.";
        }
    });
    return {
        product(nextProduct, settings) {
            const sameProduct = product?.id === nextProduct.id;
            product = nextProduct; config = settings || {};
            testMode = product.id === "preview-piece-01" && new URLSearchParams(window.location.search).get("payment-test") === "forge";
            if (!sameProduct) {
                size = null; step = 0;
                reference = `${testMode ? "TEST" : "POG"}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
                form.reset();
                select.replaceChildren(...(product.madeToOrder?.markets || []).map((market) => {
                    const option = element("option", "", market.label); option.value = market.id; return option;
                }));
                Object.values(customer).forEach((input) => input.setCustomValidity(""));
            }
            select.hidden = marketLabel.hidden = select.options.length < 2;
            action.setAttribute("aria-label", "Made-to-order enquiry"); render(); return size;
        },
        size(value) {
            size = product.sizes.includes(value) ? value : null;
            acknowledged.checked = false; paymentStatus.value = "not-sent"; render();
        },
        focus() { titles[step].focus({ preventScroll: true }); }
    };
}
