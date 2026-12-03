# Made-to-order journey

FORGE jacket and vest open in Indigo Blue. Black, Vintage Blue and Camo are selected in the enquiry only. The jacket swaps all six photos: front, back, collar, interior and both Japan editorials. The vest uses its own front/back pairs and supplied Indigo GLB; jacket photographs are not reused as vest photographs. Desktop detail/editorial photographs fill the screen height with `contain` sizing so the complete image remains visible. Mobile uses edge-to-edge `cover` sizing, preserving image proportions while cropping responsively. The header gradient is a persistent layer on the product page, independent of gallery/enquiry visibility. Colourway options display in uppercase; the customer-facing name is Black. Choosing a colour from a reference photograph returns to the front preview. The selected colour is included in review and email draft. Reloading starts with Indigo Blue.

The vest costs £125, with S–XL sizes, the 2–3 week dispatch target and existing country delivery rates. Details include Mandarin Collar and Signature Fighter PoG Graphic. The jacket remains £175. Both products use safe test mode at `?preview=collections&payment-test=forge`; no email handoff is generated for either product in this mode.

1. **Size:** Choose a size or request help. Before entering an address, customers are told the payment email will contain a Monzo bank-transfer payment link. Delivery is not quoted until a country is selected. Aim to make and dispatch FORGE within 2–3 weeks of receiving payment, plus delivery time.
2. **Delivery address:** Choose the delivery country and enter the recipient’s name, address line 1 and town/city/locality. Country alone determines the delivery region and charge; there is no separate region selector or free-text country. Address line 2, county/state/region and notes are optional. A postcode is required for GB/UK delivery; postcode/ZIP is optional for other destinations. The final delivery charge and total update before review. PoG replies to the sender.
3. **Review:** Check the piece, size, delivery address, final costs and enquiry reference. Nothing is due on the website. PoG replies with a single-use payment link for the total shown, including delivery, to pay by bank transfer. Back allows edits and reopening the same piece in the same tab preserves the draft.
4. **Email:** Prepare a prefilled draft with the delivery address, then send it from your own email app. Copy the text if your mail app does not open. The website does not submit the enquiry, store details in browser storage, take payment or confirm an order.

On phones the enquiry replaces the gallery controls with a focused reading screen. The product name and current step remain visible in a sticky identity header; the form has one vertical scrollbar and a sticky next/back action bar. The read-only email preview expands to its full content instead of adding its own scrollbar. Desktop keeps the product drawer. Both popups close using Back, an outside click or Escape. The room Back control first dismisses an open popup, returning to the same product; another Back returns to Collections. Dismissing a popup preserves the enquiry draft and colourway, and restores focus to the tab that opened it. Both use the same validation, prices and safe-test safeguards.

The test URL `/?preview=collections&payment-test=forge` generates a TEST reference and has no email handoff. The FORGE jacket and vest are available in the Collections preview. See [FORGE made to order](../MADE-TO-ORDER.md) for the emailed payment link and fulfilment process. No live link is ever displayed in the enquiry flow.

## Country routing and showroom fallback

`js/rooms/delivery-countries.js` contains English country/territory names and delivery routing derived from Unicode CLDR 49. GB routes to UK; US/CA to USA & Canada; AU/NZ to Australia & New Zealand; CLDR Europe and Asia to their corresponding regions; remaining recognised destinations to Rest of the world. This means, for example, France is Europe, Mexico is Rest of the world, and Türkiye/Cyprus follow CLDR Asia. Change the explicit routing data if the shipping policy changes. Unknown or blank countries are never assigned a default price. Data and license are local; no country/address lookup is sent externally.

Product metadata is loaded independently of the 3D module. If WebGL creation, module/model loading, or the active WebGL context fails, the showroom displays a keyboard/touch-accessible View FORGE image card. A model/module stall also exposes the card after 12 seconds. The same photos, details and enquiry flow work without a renderer. Public preview gates remain unchanged.

## Verification

- `npm run validate`
- `npx playwright test tests/browser/made-to-order.spec.js --workers=2`
- `npx playwright test tests/browser/collections-fallback.spec.js --workers=2`
- `npx playwright test tests/browser/rooms.spec.js --grep "Collections stays|FORGE DENIM" --workers=2`

## Relative showroom scale

The vest uses a uniform model framing scale of 0.818 anchored at its top, leaving its neckline height unchanged while aligning its hem with the jacket body hem (not the sleeve cuffs). The original GLB is unchanged. Paired garments share their depth and vertical float; hover does not change their relative sizes.

Desktop showroom garments scale to fit both 66% of viewport height and their available width, preserving the vest’s relative neckline/hem alignment. The collections-room made-to-order caption is removed.
