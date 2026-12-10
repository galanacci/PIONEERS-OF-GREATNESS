import { PRODUCT_PAGES, productPath, updatePageMetadata } from "./product-pages.js?v=20261210-product-pages";
import { isKnownRoom } from "../room-registry.js?v=20261203-collections-launch";

const rooms = { founder: "founder-room", "behind-the-scenes": "field-notes-room", "video-journal": "documentary-room", collections: "collections-room" };
let restoring = false;
let activeRoom = null;
let last = window.location.href;
export function readLocation() {
    try {
        const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
        if (parts.length && (parts[0] === "menu" || Object.hasOwn(rooms, parts[0]))) return parts;
        const match = window.location.pathname.match(/^\/products\/([^/]+)\/?$/);
        if (match && Object.hasOwn(PRODUCT_PAGES, match[1])) {
            return ['collections', match[1], new URLSearchParams(window.location.search).get('colourway') || 'indigo-blue'];
        }
        return null;
    } catch { return null; }
}
export function writeLocation(parts) {
    if (restoring || rooms[parts[0]] !== activeRoom || !document.getElementById(activeRoom)?.classList.contains("is-open")) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('colourway');
    if (parts[0] === 'collections' && Object.hasOwn(PRODUCT_PAGES, parts[1])) {
        url.pathname = productPath(parts[1]); url.hash = '';
        if (parts[2]) url.searchParams.set('colourway', parts[2]);
        updatePageMetadata(parts[1]);
    } else {
        url.pathname = '/'; url.hash = '#/' + parts.map(encodeURIComponent).join('/');
        updatePageMetadata();
    }
    if (window.location.href !== url.href) history.pushState(null, "", url);
    last = window.location.href;
}
export function initLocations() {
    const restore = () => {
        const route = readLocation();
        if (!route) return false;
        updatePageMetadata(route[0] === "collections" ? route[1] : undefined);
        const roomId = rooms[route[0]];
        restoring = true;
        // Direct content links never depend on the launch animation or media playback.
        window.dispatchEvent(new CustomEvent("pog:opening-complete"));
        if (roomId && isKnownRoom(roomId)) {
            activeRoom = roomId;
            window.dispatchEvent(new CustomEvent("pog:open-room", { detail: { roomId, route } }));
        } else {
            window.dispatchEvent(new CustomEvent("pog:close-room"));
            restoring = false;
        }
        return true;
    };
    window.addEventListener("pog:room-opened", event => {
        activeRoom = event.detail.roomId;
        if (!event.detail.route) restoring = false;
        if (!event.detail.route) writeLocation([Object.keys(rooms).find(key => rooms[key] === activeRoom)]);
    });
    window.addEventListener("pog:room-ready", event => {
        if (event.detail.roomId === activeRoom) restoring = false;
    });
    window.addEventListener("pog:room-closed", () => {
        activeRoom = null;
        if (!restoring) {
            const url = new URL(window.location.href);
            url.pathname = '/'; url.hash = '#/menu'; url.searchParams.delete('colourway');
            if (url.href !== window.location.href) history.pushState(null, '', url);
            updatePageMetadata();
        }
        last = window.location.href;
    });
    // popstate also fires for fragment history; hashchange covers manually edited links.
    const changed = () => {
        if (last === window.location.href) return;
        last = window.location.href;
        if (!readLocation()) {
            restoring = true;
            window.dispatchEvent(new CustomEvent("pog:close-room"));
            restoring = false;
            return;
        }
        restore();
    };
    window.addEventListener("popstate", changed);
    window.addEventListener("hashchange", changed);
    return restore();
}
