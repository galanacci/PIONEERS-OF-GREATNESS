# Architecture

## Visitor experience

Ordinary homepage visits start at the PoG.EXE desktop. The shortcut interaction supplies the user gesture needed to initiate audio; preserve this launch step. Existing direct content links and GALANACCI entry routes retain their own behaviour. The shortcut and instruction form one centred, draggable group inside safe desktop margins above the copyright footer. A moved position lasts only for the current page session, survives app open/Exit, and is clamped after resize; a reload starts centred and ignores legacy saved positions. The icon never drifts automatically. The instruction reads DOUBLE-CLICK PoG.EXE TO OPEN for desktop pointers and TAP PoG.EXE TO OPEN for touch, appears on every desktop return, and hides on launch. Its six-second brightness pulse stays readable and becomes static under reduced motion. Drag/cancel never launches; desktop requires double-click, touch requires a stationary tap, and focused Enter remains supported.

- `index.html` contains the semantic shell and room markup.
- `style.css` is the stylesheet entry point.
- `styles/tokens.css` owns visual constants.
- `styles/archive-controls.css` owns Field Notes carousel and UNCUT chapter controls.
- `styles/reading-layout.css` owns the shared room header spacing and type scale, single-scroll Journey/Mission/diary reading layouts, and focused mobile enquiry. Keep reading copy out of headers; use 16px or larger body copy, 14px functional labels, 44px touch targets, and purple focus/selection. Main-menu and image-gallery behaviour remain separate.
- `js/app.js` starts independent modules.
- `js/core/` owns navigation, audio and room lifecycle.
- `js/rooms/` owns room-specific rendering.
- `js/rooms/founder.js` currently owns the preserved GREATNESS POEM opening ritual triggered by BEGIN; `js/rooms/founder-hub.js` separately owns the interactive Founder story state.
- `js/services/` owns the waitlist integration.
- `js/room-registry.js` is the central list of available rooms.

BEGIN emits `pog:start-requested`; first-time visitors receive the full unskippable poem followed by the Greatness Tee image-and-ENTER reveal. Once completed, the persisted CONTINUE state opens the menu directly behind the loading veil. The Origin frame `THE FIRST PHYSICAL EXPRESSION` becomes the only poem replay easter egg and returns visitors to that frame after completion or SKIP. Rooms communicate through separate `pog:*` browser events. A room controller emits `pog:room-opened`, `pog:room-closing` and `pog:room-closed`; media modules use these lifecycle events to clean up playback.

Room-to-menu returns open the menu fully opaque in the same turn, without the initial-launch fade. Keep the desktop and all of its descendants hidden while a room, menu, poem or launch screen is active: the shortcut and hint have explicit visible states that otherwise override inherited visibility. Ordinary first launch and intentional EXIT retain their existing desktop/audio behaviour.

Founder Hub labels, availability, Origin frames and the eight Journey memories live in `data/founder-room.json`. Later Founder stages extend this single content source with principles, notes and the current mission.

Room navigation anchors the top left and identity anchors the top right, with shared top/side spacing. Journey entries keep identity and navigation inside the viewport, with one scrolling story/artwork region between them. Mission uses the room scrollbar; the diary viewer flows from caption into its horizontal gallery. Headers contain identity and supporting labels, never scrollable paragraphs. Video Journal's episode archive keeps its close control and year filter above one scrolling summary/list region; the summary starts collapsed on phones. Its room heading uses a text shadow rather than an opaque backing. Visual selectors and the product carousel retain their separate compositions.

Video Journal is still-first: approved desktop/mobile captures of the settled workspace and calibrated CRT bounds make the video iframe and archive usable before Three.js or the GLB. Background 3D upgrades only after rendering a matching settled screen rectangle, then runs the original entrance zoom with the player tracking the CRT; it never recreates the current iframe or changes its source. Failed, unavailable, timed-out or mismatched 3D keeps the still. Room-close tokens invalidate late work and make the environment inert. See `docs/video-journal-still-first.md` for capture and fallback details.

## Content pipelines

Desktop product close-ups and editorials retain their uncropped, proportional centre photograph. A decorative 2D canvas extends its outermost pixel columns into the side gutters, matching the approved horizontal edge-stretch reference. It redraws only when the active source or frame size changes. Front/back product shots and mobile framing are unchanged; the extension requires no WebGL or additional image downloads.

Collections keeps two product records and expands their `colourways[].model` into grouped showroom entries: jackets together, then vests. Accessible model cards share their measured frames with one WebGL renderer, use the existing garment-specific framing, and open the product with that colourway selected in both gallery and enquiry. A matching grouped photo fallback preserves every colourway when WebGL or a model cannot load; Collections is publicly available.

Product galleries expose a compact colourway selector synchronized with the enquiry. Only the enquiry includes size guides. Jacket and vest share the body measurements confirmed by Francis, with garment-specific diagrams. The enquiry's content scrolls independently of its reserved action row on desktop and phones. Keyboard-focused showroom cards use a purple marker below the silhouette without a surrounding box. Diary entries link to a product only when their caption explicitly identifies one FORGE jacket or vest; general entries and jeans do not acquire unrelated product links.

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

Copy the address bar while viewing a room, Journey chapter, Behind the Scenes entry, Video Journal episode or FORGE colourway. Fragment routes work on the static host and survive refresh and browser Back/Forward. They open content directly without requiring the desktop launch or intro playback; the normal unlinked first visit is unchanged.

- `/#/founder/journey/greatness` — exact Journey chapter (content ID).
- `/#/behind-the-scenes/18122434631318616` — exact archive entry (stable Instagram ID).
- `/#/video-journal/XZ4CM-SnohY` — exact episode (YouTube video ID).
- `/#/collections` — public showroom.
- `/#/collections/forge-denim-jacket/camo` — exact product and colourway. The vest slug is `forge-denim-vest`.

Collections and product routes are public. Existing `preview=collections` links remain compatible, but no preview parameter is required. No enquiry, address or payment details are stored in routes. Existing external-entry query parameters are preserved. Journey Back and Escape return straight to Founder; no group scenery is mounted.


### FORGE product pages and sharing

- `/products/forge-denim-jacket/` and `/products/forge-denim-vest/` serve the existing app with product-specific HTML titles, descriptions, canonical URLs and Open Graph/Twitter images. `?colourway=camo` (or another colourway ID) selects the exact colourway. Existing `/#/collections/...` links remain supported.
- Product navigation uses the History API. Other rooms keep their existing fragment routes. A root base URL keeps assets and data resolving correctly after navigation.
- `npm run build:product-pages` generates both entry pages, the sitemap and 1200×630 share cards from the approved Indigo Blue front/back product images. Run it when product images change. `npm run validate` regenerates the HTML shell; the version-update workflow also regenerates and commits product pages so their shell/version cannot fall behind the homepage.
- Product definitions live in `js/core/product-pages.js`; garment data and imagery remain in `data/collections.json`. The showroom cards expose the public URLs while keeping their current appearance, touch and keyboard behavior.
- These remain enquiries, not on-site checkout. OPEN EMAIL and COPY ENQUIRY are adjacent alternatives; merchant review and manual single-use payment links are unchanged.
