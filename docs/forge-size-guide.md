# FORGE denim jacket and vest size guides

The expandable guide in the enquiry uses `products[].sizeGuide` in `data/collections.json`. The diagram uses the approved SIZE GUIDE illustration, with CHEST WIDTH corrected to match the table; the old chart is excluded. Keep the illustration white on transparent so the existing dark surface supplies the background.

Measurements are pattern-derived garment dimensions in centimetres, rounded to one decimal. They are not body-size recommendations or measurements of a sewn sample. Francis confirmed on 13 December 2026 that the vest shares the jacket’s body dimensions in every size. The vest therefore uses the same measurement values, with its own sleeveless mandarin-collar diagram.

## Source and construction

Rhino document: `FORGE_DENIM_JACKET_PATTERNS 3.3dm`, millimetres. Small body geometry comes from `S::10_PATTERN - CURRENT::10_NO_SEAM_ALLOWANCE_REFERENCE`; Medium, Large and Extra Large come from their current `02_BACK` and `03_FRONT` seam curves. Exclude seam allowance, archived patterns and custom Small sleeve copies.

Front length is the vertical distance from the front shoulder/neck junction to the hem seam line, excluding the collar.

Francis confirmed that the raw 10 cm placket (excluding seam allowance) becomes 5 cm when sewn, with 5 cm overlap when closed. Each front therefore loses 5 cm to its fold; the two fronts together lose another 5 cm to their shared closing overlap. The body side seams are vertical, so the body widths at the underarm and hem agree.

`chest circumference = back body width + 2 × (raw front body width − 5 cm fold) − 5 cm overlap`

`chest width = chest circumference ÷ 2`

| Size | Raw Front Width | Back Width | Front Length | Closed Chest Width |
| --- | --- | --- | --- | --- |
| S | 35.6206 | 56.0000 | 56.2 | 56.1 |
| M | 37.1206 | 58.9960 | 58.7 | 59.1 |
| L | 38.6206 | 61.9920 | 61.2 | 62.1 |
| XL | 40.1206 | 64.9879 | 63.7 | 65.1 |

Recheck the guide if the hem, body seams, placket fold or closing overlap changes. Opening or closing the guide must preserve the customer's size and colourway. The enquiry has one scrolling content region (`.collections-order-scroll`) and a separate, always-visible action row inside the drawer, so controls cannot overlap the content.
