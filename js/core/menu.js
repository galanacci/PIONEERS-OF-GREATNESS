import { isKnownRoom } from "../room-registry.js?v=20261203-collections-launch";
import { ENTRY_CONTEXT, exitToEntrySource } from "./entry-context.js";
import { initMenuInfo } from "./menu-info.js?v=20261207-menu-info";

export function initMenu() {
    document.addEventListener('keydown', event => {
        if (['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) document.documentElement.classList.add('is-keyboard-input');
    }, true);
    const pointerInput = () => document.documentElement.classList.remove('is-keyboard-input');
    document.addEventListener('pointerdown', pointerInput, true);
    document.addEventListener('pointermove', pointerInput, true);
    const toggle = document.querySelector(".menu-toggle");
    const overlay = document.getElementById("menu-overlay");
    const panel = overlay?.querySelector(".menu-panel");
    const list = panel?.querySelector(".menu-list");
    const waitlist = panel?.querySelector(".menu-waitlist");
    const audio = panel?.querySelector(".audio-toggle");
    const backgroundVideo = overlay?.querySelector(".background-video");
    const items = [...(panel?.querySelectorAll(".menu-item") || [])];
    const form = document.getElementById("email-form");
    const status = document.getElementById("status");
    const waitlistHome = form?.parentElement;
    const regions = document.querySelectorAll(".menu-infrastructure, .copyright, #pog-desktop");
    if (!toggle || !overlay || !panel || !list || !waitlist || !form || !status || !waitlistHome || !items.length) return;
    const info = initMenuInfo(overlay);
    let selected = Math.max(0, items.findIndex((item) => item.classList.contains("is-selected")));
    let waitlistOpen = false;
    let pageWaitlist = null;
    let openingTimer = null;
    let pendingVideoStart = false;
    const randomizeVideoStart = () => {
        if (!pendingVideoStart || !backgroundVideo || !Number.isFinite(backgroundVideo.duration) || backgroundVideo.duration <= 0) return;
        // Leave enough footage before the loop so a new launch never starts on the final frame.
        backgroundVideo.currentTime = Math.random() * Math.max(0, backgroundVideo.duration - 5);
        pendingVideoStart = false;
    };
    backgroundVideo?.addEventListener("loadedmetadata", randomizeVideoStart);
    const sound = (name) => window.dispatchEvent(new CustomEvent("pog:menu-sound", { detail: { name } }));
    const select = (index, withSound = false) => {
        const next = (index + items.length) % items.length;
        if (withSound && next !== selected) sound("select");
        selected = next;
        items.forEach((item, i) => {
            const active = i === selected;
            item.classList.toggle("is-selected", active);
            item.classList.remove("is-activated");
            item.tabIndex = active ? 0 : -1;
            item.toggleAttribute("aria-current", active);
        });
    };
    const showOverlay = ({ animate = true } = {}) => {
        window.clearTimeout(openingTimer);
        overlay.classList.toggle("is-opening", animate);
        if (animate) void overlay.offsetWidth;
        overlay.classList.add("is-open");
        overlay.setAttribute("aria-hidden", "false");
        if (animate) openingTimer = window.setTimeout(() => {
            openingTimer = null;
            overlay.classList.remove("is-opening");
        }, 220);
    };
    const hideOverlay = () => {
        info?.close(false);
        pendingVideoStart = false;
        window.clearTimeout(openingTimer);
        openingTimer = null;
        overlay.classList.remove("is-opening", "is-open");
        overlay.setAttribute("aria-hidden", "true");
    };
    const open = ({ randomize = false, animate = true } = {}) => {
        showOverlay({ animate });
        if (randomize) {
            pendingVideoStart = true;
            randomizeVideoStart();
        }
        backgroundVideo?.play().catch(() => {});
        toggle.setAttribute("aria-expanded", "true");
        regions.forEach((region) => { region.inert = true; });
        list.classList.remove("is-keyboard-nav"); select(selected); items[selected].focus();
        window.dispatchEvent(new CustomEvent("pog:menu-opened"));
    };
    const hideWaitlist = (focusMenu = true) => {
        if (!waitlistOpen) return;
        waitlistOpen = false;
        overlay.classList.remove("is-waitlist-open");
        waitlistHome.append(form, status);
        waitlist.hidden = true;
        list.inert = false;
        window.dispatchEvent(new CustomEvent("pog:waitlist-dismissed"));
        if(pageWaitlist){
            const saved=pageWaitlist;pageWaitlist=null;
            hideOverlay();
            backgroundVideo?.pause();
            overlay.style.removeProperty('z-index');overlay.inert=saved.overlayInert;
            saved.room.inert=saved.roomInert;
            saved.focus?.focus({preventScroll:true});
            return;
        }
        if (focusMenu) items[selected].focus();
    };
    const showWaitlist = () => {
        info?.close(false);
        waitlistOpen = true;
        overlay.classList.add("is-waitlist-open");
        waitlist.hidden = false;
        waitlist.prepend(form);
        waitlist.append(status);
        list.inert = true;
        window.dispatchEvent(new CustomEvent("pog:waitlist-requested", { detail: { source: "menu" } }));
        document.getElementById("email")?.focus();
    };
    const close = (focusToggle = true, keepAmbience = false) => {
        hideWaitlist(false);
        hideOverlay();
        backgroundVideo?.pause();
        toggle.setAttribute("aria-expanded", "false");
        regions.forEach((region) => { region.inert = false; });
        if (!keepAmbience) window.dispatchEvent(new CustomEvent("pog:ambience-stop"));
        if (focusToggle) toggle.focus();
    };
    const exitExperience = () => {
        if (ENTRY_CONTEXT.returnUrl) {
            // Keep the PoG menu on screen until navigation commits so an
            // externally launched session never flashes the hidden PoG desktop.
            backgroundVideo?.pause();
            window.dispatchEvent(new CustomEvent("pog:ambience-stop"));
            exitToEntrySource();
            return;
        }

        close();
    };
    const activate = (item) => {
        select(items.indexOf(item));
        if (item.getAttribute("aria-disabled") === "true") {
            sound("locked");
            return;
        }
        sound(item.dataset.menuAction === "exit" ? "shutdown" : "confirm");
        item.classList.add("is-activated");
        if (item.dataset.menuAction === "waitlist") {
            showWaitlist();
        }
        else if (item.dataset.menuAction === "founder") {
            close(false, true);
            window.dispatchEvent(new CustomEvent("pog:open-room", { detail: { roomId: "founder-room" } }));
        }
        else if (item.dataset.menuAction === "room" && isKnownRoom(item.dataset.roomTarget)) {
            close(false, true);
            window.dispatchEvent(new CustomEvent("pog:open-room", { detail: { roomId: item.dataset.roomTarget } }));
        } else if (item.dataset.menuAction === "exit") exitExperience();
    };
    window.addEventListener("pog:open-room", () => close(false, true));
    select(selected);
    window.addEventListener('pog:page-waitlist',event=>{
        const room=document.querySelector('.world-room.is-open');
        if(!room||pageWaitlist)return;
        pageWaitlist={room,roomInert:room.inert,overlayInert:overlay.inert,focus:event.detail?.returnFocus};
        room.inert=true;overlay.inert=false;
        overlay.style.zIndex='2100';showOverlay();
        showWaitlist();
    });
    toggle.addEventListener("click", () => {
        if (!overlay.classList.contains("is-open")) {
            window.dispatchEvent(new CustomEvent("pog:start-requested"));
        }
    });
    window.addEventListener("pog:opening-complete", () => open({ randomize: true }));
    // Room returns replace an opaque room: fading the menu from transparent
    // exposes the desktop behind both layers during their overlapping fades.
    window.addEventListener("pog:return-to-menu", () => open({ animate: false }));
    window.addEventListener("pog:waitlist-complete", () => hideWaitlist());
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) backgroundVideo?.pause();
        else if (overlay.classList.contains("is-open")) backgroundVideo?.play().catch(() => {});
    });
    overlay.addEventListener("click", (event) => {
        if (!waitlistOpen || event.target.closest("#email-form, .audio-toggle, .menu-item")) return;
        hideWaitlist();
    });
    panel.addEventListener("click", (event) => { const item = event.target.closest(".menu-item"); if (item) activate(item); });
    panel.addEventListener("pointerover", (event) => {
        if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
        list.classList.remove("is-keyboard-nav");
        const item = event.target.closest(".menu-item");
        if (item) select(items.indexOf(item), true);
    });
    panel.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "touch") return;
        list.classList.remove("is-keyboard-nav");
        const item = event.target.closest(".menu-item");
        if (item) select(items.indexOf(item), true);
    });
    // Roving selection remembers where keys resume, but is only painted when
    // keyboard navigation is actually being used. Pointer hover paints itself.
    overlay.addEventListener("pointermove", () => list.classList.remove("is-keyboard-nav"));
    document.addEventListener("keydown", (event) => {
        if (!overlay.classList.contains("is-open")) return;
        if (info?.isOpen()) return;
        if (waitlistOpen) {
            if (event.key === "Escape") {
                event.preventDefault();
                hideWaitlist();
            }
            return;
        }
        if (["ArrowUp", "ArrowDown"].includes(event.key)) list.classList.add("is-keyboard-nav");
        if (event.key === "Tab") {
            event.preventDefault();
            const controls = [items[selected], audio, info?.button].filter(Boolean);
            const index = controls.indexOf(document.activeElement);
            const next = controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length];
            list.classList.toggle("is-keyboard-nav", next === items[selected]);
            next.focus();
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault(); select(selected + (event.key === "ArrowDown" ? 1 : -1), true); items[selected].focus();
        } else if (event.key === "Enter") {
            if (document.activeElement === info?.button || document.activeElement === audio) return;
            event.preventDefault(); activate(items[selected]);
        }
        else if (event.key === "Escape") {
            event.preventDefault();
            if (ENTRY_CONTEXT.returnUrl) exitExperience();
            else close();
        }
    });
}
