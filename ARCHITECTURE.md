# Architecture

## Visitor experience

- `index.html` contains the semantic shell and room markup.
- `style.css` is the stylesheet entry point.
- `styles/tokens.css` owns visual constants.
- `styles/archive-controls.css` owns Field Notes carousel and UNCUT chapter controls.
- `styles/reading-layout.css` owns the shared room header spacing and type scale, single-scroll Journey/Mission/diary reading layouts, and focused mobile enquiry. Keep reading copy out of headers; use 16px or larger body copy, 14px functional labels, 44px touch targets, and purple focus/selection. Main-menu and image-gallery behaviour remain separate.
- `js/app.js` starts independent modules.
- `js/core/` owns navigation, audio and room lifecycle.
- `js/rooms/` owns room-specific rendering.
- `js/rooms/founder.js` currently owns the preserved GREATNESS POEM first-visit opening ritual; `js/rooms/founder-hub.js` separately owns the interactive Founder story state.
- `js/services/` owns the waitlist integration.
- `js/room-registry.js` is the central list of available rooms.

Normal first visits emit `pog:start-requested` automatically and show the preserved poem, with its existing delayed SKIP and menu entry. Once completed, the existing persisted introduction state sends subsequent visits through loading straight to the menu. The Origin frame `THE FIRST PHYSICAL EXPRESSION` becomes the only poem replay easter egg and returns visitors to that frame after completion or SKIP. Rooms communicate through separate `pog:*` browser events. A room controller emits `pog:room-opened`, `pog:room-closing` and `pog:room-closed`; media modules use these lifecycle events to clean up playback.

Founder Hub labels, availability, Origin frames and the eight Journey memories live in `data/founder-room.json`. Later Founder stages extend this single content source with principles, notes and the current mission.

Room navigation anchors the top left and identity anchors the top right, with shared top/side spacing. Journey entries keep identity and navigation inside the viewport, with one scrolling story/artwork region between them. Mission uses the room scrollbar; the diary viewer flows from caption into its horizontal gallery. Headers contain identity and supporting labels, never scrollable paragraphs. Video Journal's episode archive keeps its close control and year filter above one scrolling summary/list region; the summary starts collapsed on phones. Its room heading uses a text shadow rather than an opaque backing. Visual selectors and the product carousel retain their separate compositions.

## Content pipelines

Collections keeps two product records and expands their `colourways[].model` into grouped showroom entries: jackets together, then vests. Accessible model cards share their measured frames with one WebGL renderer, use the existing garment-specific framing, and open the product with that colourway selected in both gallery and enquiry. A matching grouped photo fallback preserves every colourway when WebGL or a model cannot load; Collections is publicly available.

- Instagram regular posts generate `data/field-notes.json` and optimized WebP assets.
- The UNCUT playlist generates `data/documentary.json`.
- Both syncs validate non-empty, structurally sound output before writing.
- JSON schemas document the content contract; `npm run validate` verifies live data and local media.
- Scheduled workflows propose changes to `dev` through pull requests.

## Release flow

1. Build and review on `dev`.
2. Merge `dev` into `main` to deploy.
3. Immediately merge `main` back into `dev` and push it.
4. Confirm `git rev-list --left-right --count origin/main...origin/dev` reports no production-only commits.

This resynchronisation step is mandatory after every production release.


### Content links

Copy the address bar while viewing a room, Journey chapter, Behind the Scenes entry, Video Journal episode or FORGE colourway. Fragment routes work on the static host and survive refresh and browser Back/Forward. They open content directly without requiring the desktop launch or intro playback; normal unlinked visits follow the launch flow below.

- `/#/founder/journey/greatness` — exact Journey chapter (content ID).
- `/#/behind-the-scenes/18122434631318616` — exact archive entry (stable Instagram ID).
- `/#/video-journal/XZ4CM-SnohY` — exact episode (YouTube video ID).
- `/#/collections` — public showroom.
- `/#/collections/forge-denim-jacket/camo` — exact product and colourway. The vest slug is `forge-denim-vest`.

Collections and product routes are public. Existing `preview=collections` links remain compatible, but no preview parameter is required. No enquiry, address or payment details are stored in routes. Existing external-entry query parameters are preserved. Journey Back and Escape return straight to Founder; no group scenery is mounted.

### Site launch and desktop return

Ordinary visits launch PoG directly: new visitors enter the existing first-visit poem, while visitors with the existing completed-introduction marker see the loading screen and then the menu. EXIT (or Escape from the menu) returns to the original PoG desktop, with the shortcut ready to launch again; it does not automatically boot a second time. Reloading the root URL starts the normal visit flow again. Direct room/product/entry fragment links keep their exact destination. GALANACCI-launched sessions preserve their existing return to GALANACCI, and the loading-preview route remains available.
