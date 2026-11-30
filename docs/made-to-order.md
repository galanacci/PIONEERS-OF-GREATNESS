# Made-to-order journey

FORGE is the working example. Open `/?preview=collections&payment-test=forge` and enter Collections to run the full preview. For the real enquiry flow without simulated payment, use `/?preview=collections`. Collections remains locked on the public menu.

## Customer journey

1. Open the piece and select **Made to order enquiry**.
2. Choose S–XL and the delivery region. UK is £175 including delivery. Other regions show £175 plus clearly marked delivery estimates.
3. Enter name, contact email, delivery address, city, postcode where applicable, country and optional fit questions.
4. Review the piece, size, delivery details, cost, production time and unique reference. Back allows edits without losing the draft. Reopening the same piece in the same tab preserves it; changing pieces clears it.
5. If confirmed bank details, production time and a final delivery price are configured, payment instructions appear here. The customer may enquire before paying or indicate that a transfer was sent. That statement is explicitly unverified.
6. Prepare the enquiry, then open the prefilled email to **service@pioneersofgreatness.com**. The customer must press Send in their own email app. A copyable draft is available if mailto or clipboard access fails.
7. P°G replies confirming availability, delivery cost and production time. Only after payment is verified does P°G confirm the order and begin production. Dispatch details follow by email.

The website does not submit orders to a database, send email automatically, verify bank transfers or track production. The final screen says the enquiry is prepared, not sent or confirmed. Customer details are kept in page memory only, not browser storage. References identify enquiries; they are not evidence that P°G received one.

## Placeholders and launch settings

Edit `data/collections.json`:

- `madeToOrder.enquiryEmail`: the receiving inbox.
- `madeToOrder.bank`: real account name, bank, sort code and account number. International transfers require IBAN and BIC.
- `products[0].madeToOrder.leadTime`: approved customer-facing production time.
- `products[0].madeToOrder.markets`: approved delivery prices. `shippingEstimate: true` deliberately withholds transfer instructions until P°G confirms the quote. Change to false only when the rate is approved as final.
- FORGE description/specification: final fabric, fit and construction information is still to be supplied.

Missing payment settings do not prevent enquiries. They show “To be provided by P°G — do not transfer money yet.” Missing enquiry email prevents progression. Preview-only products remain unavailable for enquiries.

The `payment-test=forge` preview always hides real banking details and email actions, even if production settings exist. It uses TEST references and clearly labels the draft as a simulation.

Before opening real orders, finalise the delivery rates, production time, product/size information and customer policies. Do not replace missing bank details with invented account numbers. Any future automated submission needs a receiving service, delivery/error handling and appropriate privacy information; changing the completion wording alone does not implement it.

## Validation

`npm run validate`

`npx playwright test tests/browser/made-to-order.spec.js --workers=2`

`npx playwright test tests/browser/rooms.spec.js --grep "Collections stays|FORGE DENIM" --workers=2`
