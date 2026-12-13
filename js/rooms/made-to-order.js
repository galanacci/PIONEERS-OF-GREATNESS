import { DELIVERY_COUNTRIES, deliveryCountry } from './delivery-countries.js';
import { renderSizeGuide } from './size-guide.js?v=20261213-vest-guide';

// Prices use integer minor units; preparing an enquiry never initiates payment.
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

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

function rowsInto(list, rows) {
    list.replaceChildren(...rows.flatMap(([label, value]) => [element("dt", "", label), element("dd", "", value)]));
}

export function initMadeToOrder(page, { onColourwayChange } = {}) {
    const panel = page.querySelector('[data-collections-panel="enquiry"]');
    const price = page.querySelector("#collections-product-price");
    const action = page.querySelector('[data-collections-action="enquiry"]');
    const sizeFields = panel.querySelector(".collections-order-size");
    const heading = element("h3", "collections-panel-label", "MADE TO ORDER");
    heading.id = "collections-order-heading";
    const identity = element('header', 'collections-order-identity');
    const context = element('p', 'collections-order-context');
    identity.append(heading, context);
    panel.setAttribute("aria-labelledby", heading.id);
    panel.dataset.touchFeedback = "off";
    const intro = element("p", "collections-order-intro", "Choose your size and enter your delivery address. Nothing is due now. We’ll email you a Monzo payment link to pay by bank transfer.");
    const testBanner = element("p", "collections-order-test-banner", "TEST ENQUIRY. NO EMAIL WILL BE SENT. DO NOT TRANSFER MONEY.");
    const progress = element("ol", "collections-order-progress");
    progress.setAttribute("aria-label", "Made-to-order progress");
    const progressItems = ["Size", "Delivery address", "Review", "Email"].map((label) => {
        const item = element("li", "", label); progress.append(item); return item;
    });
    const form = element("form", "collections-order-form");
    form.noValidate = true;
    const steps = progressItems.map((_, index) => {
        const section = element("section", "collections-order-step");
        section.dataset.orderStep = index + 1; form.append(section); return section;
    });
    const titles = ["01 / CHOOSE YOUR SIZE", "02 / DELIVERY ADDRESS", "03 / REVIEW YOUR ENQUIRY", "04 / YOUR ENQUIRY IS READY"].map((title, index) => {
        const node = element("h4", "collections-order-step-title", title);
        node.tabIndex = -1; steps[index].append(node); return node;
    });
    const summary = element("p", "collections-order-summary");
    summary.setAttribute("aria-live", "polite");
    const breakdown = element("dl", "collections-order-breakdown");
    const deliveryNote = element("p", "collections-order-note");
    const dispatchNote = element("p", "collections-order-note collections-order-dispatch");
    const fitNote = element("p", "collections-order-note", "Unsure of your size? Select “Help me choose” and add any fit questions in the notes.");
    const colourField = element('div', 'collections-order-field collections-order-colourway');
    const colourLabel = element('label', '', 'COLOURWAY');
    const colourSelect = element('select');
    colourSelect.id = 'collections-order-colourway'; colourLabel.htmlFor = colourSelect.id;
    colourField.append(colourLabel, colourSelect, element('p', 'collections-order-note', 'Product photographs update to match your selected colourway.'));
    const sizeGuide = element('details', 'collections-size-guide');
    steps[0].append(colourField, sizeFields, sizeGuide, summary, breakdown, deliveryNote, dispatchNote, fitNote);

    const customer = {}, fieldLabels = {};
    const fieldGrid = element("div", "collections-order-fields");
    const fieldSpecs = [
        ["country", "DELIVERY COUNTRY", "country", true, 80],
        ["name", "FULL NAME", "name", true, 120],
        ["address1", "ADDRESS LINE 1", "address-line1", true, 140],
        ["address2", "ADDRESS LINE 2 (OPTIONAL)", "address-line2", false, 140],
        ["city", "TOWN / CITY / LOCALITY", "address-level2", true, 80],
        ["region", "COUNTY / STATE / REGION (OPTIONAL)", "address-level1", false, 80],
        ["postcode", "POSTCODE / ZIP", "postal-code", false, 30],
        ["notes", "FIT QUESTIONS / ORDER NOTES (OPTIONAL)", "off", false, 400]
    ];
    fieldSpecs.forEach(([key, label, autocomplete, required, maxLength]) => {
        const wrapper = element("div", `collections-order-field collections-order-field--${key}`);
        const caption = element("label", "", label);
        const input = element(key === "country" ? "select" : key === "notes" ? "textarea" : "input");
        input.id = `collections-order-${key}`; input.name = key;
        input.autocomplete = autocomplete === "off" ? "off" : `section-forge shipping ${autocomplete}`; input.required = required;
        if (key !== 'country') input.maxLength = maxLength;
        if (key === "notes") input.rows = 3;
        caption.htmlFor = input.id; wrapper.append(caption, input); fieldGrid.append(wrapper);
        customer[key] = input; fieldLabels[key] = caption;
        input.addEventListener("input", () => input.setCustomValidity(""));
    });
    const addressCosts = element('dl', 'collections-order-breakdown');
    addressCosts.setAttribute('aria-live', 'polite');
    const addressDeliveryNote = element('p', 'collections-order-note collections-order-address-note');
    steps[1].append(fieldGrid, addressCosts, addressDeliveryNote, element("p", "collections-order-note", "Your country determines the delivery charge. We’ll use this address to ship your order. The site does not send it automatically. It’s included in the email draft for you to review before sending."));

    const review = element("dl", "collections-order-review");
    const reviewCosts = element("dl", "collections-order-breakdown");
    const instructions = element("p", "collections-order-instructions");
    const process = element("ol", "collections-order-timeline");
    [
        "We review your size and delivery details.",
        "Our reply includes a single-use payment link. If you’d like to go ahead, use it to pay by bank transfer.",
        "Once we verify payment, we confirm your order and start making your piece.",
        "We email you the dispatch details when your piece is ready."
    ].forEach((text) => process.append(element("li", "", text)));
    steps[2].append(review, reviewCosts, instructions);
    const finalCopy = element("p", "collections-order-final-copy");
    const email = element("a", "collections-order-email", "OPEN EMAIL TO SEND ENQUIRY");
    const recipient = element("p", "collections-order-note");
    const draft = element("textarea", "collections-order-draft");
    draft.readOnly = true; draft.setAttribute("aria-label", "Enquiry details to copy");
    const copy = element("button", "collections-order-secondary", "COPY ENQUIRY");
    copy.type = "button";
    const after = element("h4", "collections-order-step-title", "WHAT HAPPENS NEXT");
    steps[3].append(finalCopy, recipient, draft, after, process);
    const feedback = element("p", "collections-order-feedback");
    feedback.setAttribute("role", "status");
    const navigation = element("div", "collections-order-navigation");
    const previous = element("button", "collections-order-secondary", "BACK"); previous.type = "button";
    const next = element("button", "collections-order-primary", "CONTINUE TO DELIVERY ADDRESS"); next.type = "submit";
    const sendActions = element('div', 'collections-order-send-actions');
    sendActions.append(email, copy);
    navigation.append(sendActions, previous, next);
    const scroll = element('div', 'collections-order-scroll');
    scroll.append(identity, testBanner, intro, progress, ...steps, feedback);
    form.replaceChildren(scroll, navigation);
    panel.replaceChildren(form);
    const fitDraft = () => {
        if (draft.closest('[hidden]')) return;
        draft.style.height = 'auto';
        draft.style.height = `${draft.scrollHeight + 2}px`;
    };
    window.addEventListener('resize', fitDraft);

    // Customer details deliberately remain in memory, never localStorage or analytics.
    let product, config = {}, size = null, colourway = null, reference = "", details = "", step = 0, testMode = false;
    const selectedColourway = () => product.colourways?.find(item => item.id === colourway);
    const colourRows = () => selectedColourway() ? [['Colourway', selectedColourway().label]] : [];
    const quote = () => quoteFor(product, deliveryCountry(customer.country.value)?.market);
    const sizeLabel = () => size === "fit-help" ? "Help me choose" : size;
    const costRows = () => {
        const cost = quote();
        return cost ? [["Piece", cost.baseDisplay], [cost.shippingEstimate ? "Estimated delivery" : "Delivery", cost.shippingMinor === 0 ? "Included" : cost.shippingDisplay],
            [cost.shippingEstimate ? "Estimated total" : "Total", `${cost.display} ${cost.currency}`]] : [];
    };
    const deliveryAddress = () => ["address1", "address2", "city", "region", "postcode", "country"]
        .map((key) => key === 'country' ? deliveryCountry(customer.country.value)?.name : customer[key].value.trim()).filter(Boolean).join("\n");
    const personRows = () => [["Name", customer.name.value.trim()], ["Delivery address", deliveryAddress()],
        ...(customer.notes.value.trim() ? [["Notes", customer.notes.value.trim()]] : [])];
    const moveTo = (value) => {
        step = value; render(); scroll.scrollTop = 0; titles[step].focus({ preventScroll: true });
    };
    const render = () => {
        heading.textContent = product.title;
        context.textContent = `Made to order · ${['Choose size', 'Delivery address', 'Review', 'Email'][step]}`;
        const cost = quote(), contactReady = validEmail(config.enquiryEmail);
        const enabled = Boolean(product.madeToOrder?.enabled && product.madeToOrder.markets?.some((market) => quoteFor(product, market.id)));
        customer.postcode.required = Boolean(cost && !cost.international);
        fieldLabels.postcode.textContent = customer.postcode.required ? "POSTCODE / ZIP" : "POSTCODE / ZIP (OPTIONAL)";
        const dispatchTarget = product.madeToOrder?.leadTime;
        const dispatchEstimate = dispatchTarget ? `${dispatchTarget} from receipt of payment. Delivery time is separate.` : "To be confirmed by email before payment.";
        dispatchNote.hidden = !enabled || !dispatchTarget;
        dispatchNote.textContent = dispatchNote.hidden ? "" : `We aim to make and dispatch your piece within ${dispatchTarget} of receiving payment. Delivery time is separate.`;
        testBanner.hidden = !testMode;
        price.textContent = cost ? `${cost.baseDisplay} · ${cost.international ? `+ ${cost.shippingDisplay} ${cost.shippingEstimate ? "ESTIMATED " : ""}DELIVERY` : "UK DELIVERY INCLUDED"}` : `${product.price} · DELIVERY CALCULATED FROM YOUR COUNTRY`;
        summary.textContent = `${product.title}${selectedColourway() ? ` · ${selectedColourway().label}` : ''} · ${sizeLabel() || "CHOOSE YOUR SIZE"}`;
        deliveryNote.textContent = !enabled ? "This piece is a private preview. Enquiries are not open yet." : !cost
            ? 'Choose your delivery country in the address step to see the delivery charge and total.' : cost.international
            ? `${cost.shippingEstimate ? "Delivery is an estimate. We will confirm the final delivery cost before you pay. " : ""}Import duties and local taxes may be charged separately by your destination country.`
            : "UK delivery is included in the total shown.";
        addressDeliveryNote.textContent = cost ? deliveryNote.textContent : 'Select your delivery country above to see the delivery charge and total.';
        rowsInto(breakdown, costRows()); rowsInto(addressCosts, costRows()); rowsInto(reviewCosts, costRows());
        breakdown.hidden = addressCosts.hidden = reviewCosts.hidden = !cost;
        rowsInto(review, [["Piece", product.title], ...colourRows(), ["Size", sizeLabel() || "Choose your size"], ["Delivery region", cost?.label || "To be confirmed"],
            ...personRows(), ["Estimated dispatch", dispatchEstimate], ["Enquiry reference", reference]]);
        instructions.textContent = "Nothing is due now. We’ll email you a single-use payment link for the total shown, including delivery.";
        steps.forEach((section, index) => { section.hidden = index !== step; });
        progressItems.forEach((item, index) => {
            if (index === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
            item.classList.toggle("is-complete", index < step);
        });
        previous.hidden = step === 0; previous.textContent = step === 3 ? "EDIT ENQUIRY" : "BACK";
        next.hidden = step === 3; next.disabled = !enabled || (!testMode && !contactReady);
        sendActions.hidden = step !== 3;
        next.textContent = ["CONTINUE TO DELIVERY ADDRESS", "REVIEW YOUR ENQUIRY", testMode ? "PREVIEW TEST ENQUIRY" : "PREPARE EMAIL ENQUIRY"][step] || "";
        feedback.textContent = enabled && !testMode && !contactReady ? "Enquiries are temporarily unavailable. Please try again later." : "";
        if (step !== 3 || !cost) return;
        details = `${testMode ? "TEST ONLY. DO NOT SEND OR TRANSFER MONEY.\n" : ""}MADE-TO-ORDER ENQUIRY: ${reference}\n${[
            ["Piece", product.title], ...colourRows(), ["Size", sizeLabel()], ["Delivery region", cost.label], ...costRows(), ["Estimated dispatch", dispatchEstimate], ...personRows(),
        ].map(([key, value]) => key === "Delivery address" ? `${key}:\n${value}` : `${key}: ${value}`).join("\n")}\n`;
        draft.value = details; fitDraft(); email.hidden = testMode || !contactReady; email.removeAttribute("href");
        if (!email.hidden) email.href = `mailto:${config.enquiryEmail}?subject=${encodeURIComponent(`Made to order — ${reference}`)}&body=${encodeURIComponent(details)}`;
        finalCopy.textContent = testMode ? "Test enquiry ready. Nothing has been sent and no payment has been taken. The steps below preview the real journey."
            : "Your enquiry is ready, but has not been sent. Open your email app, review the draft and press Send there. If your email app does not open, copy the details below into a new email.";
        recipient.textContent = testMode ? `Test reference: ${reference}` : `Send to: ${config.enquiryEmail} · Reference: ${reference}`;
        copy.textContent = testMode ? "COPY TEST ENQUIRY" : "COPY ENQUIRY";
        titles[3].textContent = testMode ? "04 / TEST ENQUIRY READY" : "04 / YOUR ENQUIRY IS READY";
    };
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (step >= 3 || !product.madeToOrder?.enabled || (!testMode && !validEmail(config.enquiryEmail))) return;
        if (product.colourways?.length && !selectedColourway()) {
            moveTo(0); colourSelect.setCustomValidity('Choose a colourway to continue.'); colourSelect.reportValidity(); return;
        }
        if (!size || (size !== "fit-help" && !product.sizes.includes(size))) {
            moveTo(0); feedback.textContent = "Choose a size to continue."; sizeFields.querySelector("button")?.focus(); return;
        }
        if (step === 1 || step === 2) {
            for (const input of Object.values(customer)) {
                input.setCustomValidity(input.required && !input.value.trim() ? "Please complete this field." : "");
                if (!input.checkValidity()) {
                    moveTo(1); input.reportValidity(); feedback.textContent = "Complete the required delivery address fields before continuing."; return;
                }
            }
            if (!quote()) {
                moveTo(1);
                customer.country.setCustomValidity("Choose an available delivery country.");
                customer.country.reportValidity();
                feedback.textContent = "Choose an available delivery country before continuing.";
                return;
            }
        }
        moveTo(step + 1);
    });
    previous.addEventListener("click", () => moveTo(step - 1));
    colourSelect.addEventListener('change', () => {
        colourway = colourSelect.value; colourSelect.setCustomValidity(''); render(); onColourwayChange?.(colourway);
    });
    customer.country.addEventListener('change', () => {
        customer.country.setCustomValidity(''); customer.postcode.setCustomValidity(''); render();
    });
    copy.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(details);
            feedback.textContent = testMode ? "Test enquiry copied. Do not send it." : "Enquiry copied. Paste it into your email and send it when you are ready.";
        } catch {
            draft.focus(); draft.select();
            feedback.textContent = testMode ? "Automatic copy unavailable. The test text is selected. Do not send it." : "Automatic copy unavailable. The enquiry text is selected; copy it and email it to the address above.";
        }
    });
    return {
        product(nextProduct, settings) {
            const sameProduct = product?.id === nextProduct.id;
            product = nextProduct; config = settings || {};
            testMode = new URLSearchParams(window.location.search).get("payment-test") === "forge";
            if (!sameProduct) {
                renderSizeGuide(sizeGuide, product);
                size = null; step = 0;
                reference = `${testMode ? "TEST" : "POG"}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
                form.reset();
                colourway = product.colourways?.find(item => item.id === product.defaultColourway)?.id || product.colourways?.[0]?.id || null;
                colourSelect.replaceChildren(...(product.colourways || []).map(item => {
                    const option = element('option', '', item.label.toUpperCase()); option.value = item.id; return option;
                }));
                colourSelect.value = colourway || ''; colourSelect.setCustomValidity('');
                const placeholder = element('option', '', 'Select delivery country'); placeholder.value = '';
                customer.country.replaceChildren(placeholder, ...DELIVERY_COUNTRIES.filter((country) => quoteFor(product, country.market)).map((country) => {
                    const option = element('option', '', country.name); option.value = country.code; return option;
                }));
                Object.values(customer).forEach((input) => input.setCustomValidity(""));
            }
            colourField.hidden = !product.colourways?.length;
            action.setAttribute("aria-label", "Made-to-order enquiry"); render(); return size;
        },
        size(value) {
            size = value === "fit-help" || product.sizes.includes(value) ? value : null;
            render();
        },
        colourway(value) {
            if (value !== undefined && product.colourways?.some(item => item.id === value)) {
                colourway = value; colourSelect.value = value; colourSelect.setCustomValidity(''); render();
            }
            return colourway;
        },
        focus() { scroll.scrollTop = 0; fitDraft(); titles[step].focus({ preventScroll: true }); }
    };
}
