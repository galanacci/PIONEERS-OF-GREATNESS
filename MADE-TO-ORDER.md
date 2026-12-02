# FORGE made to order

FORGE is an enquiry, not a checkout. Customers choose S–XL (or **Help me choose**) and enter their full delivery address. The address country automatically determines the delivery charge: £175 including UK delivery, or a final total including the configured international delivery charge. Customers do not choose a separate delivery region. They can add fit questions, review the details, and send a prefilled email themselves. There is also a copy option. Before address entry, the site explains that payment is made by bank transfer through a Monzo payment link sent by email.

## Handling an enquiry

1. Match the email to its enquiry reference. Confirm the size, delivery destination and dispatch estimate. FORGE is made to order; there is no stock check. Use the address provided to confirm delivery and follow up in the same email thread if anything is unclear.
2. Use the GBP total shown in the enquiry, including delivery. UK: £175 including delivery. For other destinations, add the configured regional delivery charge. Those charges are final; do not re-quote delivery or request an additional delivery payment.
3. Create a single-use Monzo bank-transfer link for the final total. Put the exact POG enquiry reference in the request’s reference or description. Check the amount and reference, then reply to the original enquiry with the final total, dispatch estimate and payment link. No separate acceptance email is needed. Never use an example link or reuse a previous link. Keep live links and bank details out of the website, repository and test fixtures.
4. Check the payment provider for receipt of the full amount and match it to the enquiry reference before confirming the order or starting production. Aim to make and dispatch FORGE within 2–3 weeks of receiving payment. Delivery time is additional. Email dispatch details when ready.

## Configuration and preview

- In `data/collections.json`, set the receiving `madeToOrder.enquiryEmail`, the FORGE base price, supported markets and delivery prices. FORGE delivery charges are final, with `shippingEstimate: false`. FORGE’s `leadTime` remains an estimated time to dispatch from receipt of payment, separate from delivery time.
- Country-to-market routing is local in `js/rooms/delivery-countries.js`; see the journey notes for the routing policy and Unicode data attribution. Never trust a manually entered region for pricing.
- Normal preview: `/?preview=collections`. Test mode: `/?preview=collections&payment-test=forge&entry=galanacci`. Test mode generates a clearly marked test draft with no email action or recipient address. The original query name is retained for existing links.
- Collections remains locked on the public menu. Before making it public, verify the inbox, rates, production time, fit info and customer policies, and use the usual dev → main release process.
- If the 3D showroom is unavailable, a View FORGE card opens the same product and enquiry without WebGL.

See [journey and verification notes](docs/made-to-order.md).
