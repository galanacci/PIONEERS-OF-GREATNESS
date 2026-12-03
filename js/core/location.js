import { isKnownRoom } from "../room-registry.js?v=20261203-collections-launch";

const rooms = { founder: "founder-room", "behind-the-scenes": "field-notes-room", "video-journal": "documentary-room", collections: "collections-room" };
let restoring = false;
let activeRoom = null;
let last = window.location.href;
export function readLocation() {
    try {
        const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
        return parts.length && (parts[0] === "menu" || Object.hasOwn(rooms, parts[0])) ? parts : null;
    } catch { return null; }
}
export function writeLocation(parts) {
    if (restoring || rooms[parts[0]] !== activeRoom || !document.getElementById(activeRoom)?.classList.contains("is-open")) return;
    const hash = "#/" + parts.map(encodeURIComponent).join("/");
    if (window.location.hash !== hash) history.pushState(null, "", hash);
    last = window.location.href;
}
export function initLocations() {
    const restore = () => {
        const route = readLocation();
        if (!route) return false;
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
        if (!restoring && window.location.hash !== "#/menu") history.pushState(null, "", "#/menu");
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
