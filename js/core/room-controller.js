import { isKnownRoom } from "../room-registry.js?v=20261203-collections-launch";

export function initRoomController() {
    const rooms = [...document.querySelectorAll(".world-room")];
    const transition = document.getElementById("room-transition");
    const background = document.querySelectorAll(".menu-infrastructure, .copyright, #menu-overlay, #pog-desktop");
    if (!rooms.length || !transition) return;
    let activeRoom = null;
    let timers = [];
    let transitionEntry = null;
    let entrySequence = 0;
    // The veil stays for at least one second, and remains until the destination
    // has built its first visible state. The fallback prevents a failed room
    // from trapping a visitor behind LOADING forever.
    const minimumEntryDelay = 1000;
    const maximumEntryDelay = 6000;
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
    const inert = (value) => background.forEach((region) => { region.inert = value; });
    const showTransition = () => {
        transition.classList.add("is-active");
        transition.setAttribute("aria-hidden", "false");
    };
    const hideTransition = () => { transition.classList.remove("is-active"); transition.setAttribute("aria-hidden", "true"); };
    const revealRoom = (next, roomId, route) => {
        if (activeRoom && activeRoom !== next) {
            activeRoom.classList.remove("is-open");
            window.dispatchEvent(new CustomEvent("pog:room-closing", { detail: { roomId: activeRoom.id } }));
        }
        rooms.forEach((room) => {
            const open = room === next;
            room.classList.toggle("is-open", open);
            room.setAttribute("aria-hidden", String(!open));
        });
        activeRoom = next;
        // Announce the destination without selecting its Back control on entry.
        // Keyboard navigation still reaches Back as the first tab stop.
        activeRoom.tabIndex = -1;
        activeRoom.focus({ preventScroll: true });
        window.dispatchEvent(new CustomEvent("pog:room-opened", { detail: { roomId, route } }));
    };
    const openRoom = (roomId, { skipTransition = false, route } = {}) => {
        if (!isKnownRoom(roomId)) return;
        const next = rooms.find((room) => room.id === roomId);
        if (!next) return;
        clearTimers();
        entrySequence += 1;
        transitionEntry = null;
        inert(true);
        if (skipTransition) {
            hideTransition();
            revealRoom(next, roomId, route);
            return;
        }
        showTransition();
        const token = entrySequence;
        const startedAt = performance.now();
        let completed = false;
        const complete = () => {
            if (completed || token !== entrySequence) return;
            completed = true;
            const remaining = Math.max(0, minimumEntryDelay - (performance.now() - startedAt));
            timers.push(setTimeout(() => {
                if (token === entrySequence) hideTransition();
            }, remaining));
        };
        transitionEntry = { roomId, token, complete };
        timers.push(setTimeout(complete, maximumEntryDelay));
        // Build the destination underneath the loading veil immediately.
        revealRoom(next, roomId, route);
    };
    const closeRoom = () => {
        if (!activeRoom) return;
        const room = activeRoom;
        clearTimers();
        entrySequence += 1;
        transitionEntry = null;
        hideTransition();
        room.classList.remove("is-open");
        window.dispatchEvent(new CustomEvent("pog:room-closing", { detail: { roomId: room.id } }));
        room.setAttribute("aria-hidden", "true"); activeRoom = null;
        inert(false);
        window.dispatchEvent(new CustomEvent("pog:room-closed", { detail: { roomId: room.id } }));
        window.dispatchEvent(new CustomEvent("pog:return-to-menu"));
    };
    window.addEventListener("pog:open-room", (event) => openRoom(event.detail?.roomId, {
        skipTransition: event.detail?.skipTransition === true, route: event.detail?.route
    }));
    window.addEventListener("pog:close-room", closeRoom);
    window.addEventListener("pog:room-ready", (event) => {
        if (event.detail?.roomId === transitionEntry?.roomId) transitionEntry.complete();
    });
    window.addEventListener("pog:show-transition", showTransition);
    window.addEventListener("pog:hide-transition", hideTransition);
    rooms.forEach((room) => {
        room.querySelectorAll("[data-room-close]").forEach((button) => button.addEventListener("click", () => {
            if (button.dataset.roomClose === "founder" || button.dataset.roomClose === "journey") return;
            closeRoom();
        }));
    });
    document.addEventListener("keydown", (event) => {
        if (!activeRoom || activeRoom.inert || event.defaultPrevented) return;
        if (event.key === "Escape") { event.preventDefault(); closeRoom(); return; }
        if (event.key !== "Tab") return;
        const focusable = [...activeRoom.querySelectorAll("button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), textarea:not([disabled])")]
            .filter((element) => !element.closest("[hidden], [inert], [aria-hidden=true]") && element.getClientRects().length);
        if (!focusable.length) return;
        const first = focusable[0]; const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
}
