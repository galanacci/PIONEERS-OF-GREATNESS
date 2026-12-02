# Made-to-order journey

1. **Size & delivery:** Choose a size or request help; choose a delivery region. UK delivery is included. International delivery is estimated until PoG confirms the final total. Aim to make and dispatch FORGE within 2–3 weeks of receiving payment, plus delivery time.
2. **Your details:** Enter a name and delivery country. Postcode/ZIP and notes are optional. No full address or separate email field is needed for the first enquiry. PoG replies to the sender.
3. **Review:** Check the piece, size, destination, costs and enquiry reference. Nothing is due on the website. PoG replies with the confirmed total and a single-use Monzo link to pay by bank transfer. Back allows edits and reopening the same piece in the same tab preserves the draft.
4. **Email:** Prepare a prefilled draft, then send it from your own email app. Copy the text if your mail app does not open. The website does not submit the enquiry, store details in browser storage, take payment or confirm an order.

The test URL `/?preview=collections&payment-test=forge` generates a TEST reference and has no email handoff. Only FORGE is available to enquire about in the Collections preview. See [FORGE made to order](../MADE-TO-ORDER.md) for the manual quote, emailed payment link and fulfilment process. No live link is ever displayed in the enquiry flow.

## Verification

- `npm run validate`
- `npx playwright test tests/browser/made-to-order.spec.js --workers=2`
- `npx playwright test tests/browser/rooms.spec.js --grep "Collections stays|FORGE DENIM" --workers=2`
