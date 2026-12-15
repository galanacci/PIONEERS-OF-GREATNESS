import { runPoGBoot } from "./boot.js?v=local-loading-video-entry";
import { initIdleShortcut } from "./idle-shortcut.js?v=20261215-group-bounce";

const LAUNCH_START_DELAY = 180;
const LOADING_PREVIEW_ENABLED =
    new URLSearchParams(window.location.search).get("preview") === "loading";

if (LOADING_PREVIEW_ENABLED) document.documentElement.classList.add("loading-preview");

const clamp = (value, minimum, maximum) => Math.min(Math.max(value, minimum), maximum);

export function initLauncher() {
    const desktop = document.getElementById("pog-desktop");
    const group = document.getElementById("pog-exe-group");
    const shortcut = document.getElementById("pog-exe-shortcut");
    const hint = document.getElementById("pog-exe-hint");
    const instruction = document.getElementById("pog-exe-instruction");
    const footer = document.querySelector(".copyright");
    if (!desktop || !group || !shortcut || !hint) return;

    const touchLauncher = matchMedia("(hover: none), (pointer: coarse)");
    // Deliberately page-local: no saved position or dismissed-hint preference.
    let position = null, hasMoved = false, drag = null, mouseClicks = 0, launching = false;

    const bounds = () => {
        const style = getComputedStyle(desktop);
        const groupBox = group.getBoundingClientRect();
        const minX = parseFloat(style.paddingLeft), minY = parseFloat(style.paddingTop);
        let bottom = desktop.clientHeight - parseFloat(style.paddingBottom);
        if (footer) bottom = Math.min(bottom, footer.getBoundingClientRect().top - desktop.getBoundingClientRect().top - 16);
        return {
            minX, minY,
            maxX: Math.max(minX, desktop.clientWidth - parseFloat(style.paddingRight) - groupBox.width),
            maxY: Math.max(minY, bottom - groupBox.height)
        };
    };
    const render = () => {
        const {minX, minY, maxX, maxY} = bounds();
        if (!hasMoved || !position) position = {x: (minX + maxX) / 2, y: (minY + maxY) / 2};
        position = {x: clamp(position.x, minX, maxX), y: clamp(position.y, minY, maxY)};
        group.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
    };
    const updateInstruction = () => {
        hint.textContent = touchLauncher.matches ? "TAP PoG.EXE TO OPEN" : "DOUBLE-CLICK PoG.EXE TO OPEN";
        if (instruction) instruction.textContent = touchLauncher.matches
            ? "Tap PoG.EXE or press Enter to enter PIONEERS OF GREATNESS."
            : "Double click PoG.EXE or press Enter to enter PIONEERS OF GREATNESS.";
        shortcut.setAttribute("aria-label", touchLauncher.matches
            ? "PoG.EXE shortcut. Tap to enter."
            : "PoG.EXE shortcut. Double click or press Enter to enter.");
        render();
    };
    const showHint = () => hint.classList.add("is-visible");
    const hideHint = () => hint.classList.remove("is-visible");
    const idle = initIdleShortcut({
        desktop, group, getPosition: () => position, getBounds: bounds,
        setPosition: next => { hasMoved = true; position = next; render(); },
        busy: () => launching || Boolean(drag)
    });
    const launch = async () => {
        if (launching || drag) return;
        idle.reset();
        launching = true;
        mouseClicks = 0;
        hideHint();
        await new Promise(resolve => setTimeout(resolve, LAUNCH_START_DELAY));
        shortcut.classList.remove("is-selected");
        try {
            await runPoGBoot({source: "launcher", preview: LOADING_PREVIEW_ENABLED ? "loading" : null});
        } finally {
            launching = false;
        }
    };

    group.addEventListener("pointerdown", event => {
        if (launching || drag || !event.isPrimary || event.button !== 0) return;
        idle.pause();
        shortcut.classList.add("is-selected");
        shortcut.focus({preventScroll: true});
        window.dispatchEvent(new CustomEvent("pog:menu-sound", {detail: {name: "select"}}));
        drag = {
            id: event.pointerId, x: event.clientX, y: event.clientY,
            origin: {...position}, moved: false,
            onShortcut: shortcut.contains(event.target), type: event.pointerType
        };
        group.setPointerCapture(event.pointerId);
    });
    group.addEventListener("pointermove", event => {
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (!drag.moved) return;
        hasMoved = true;
        position = {x: drag.origin.x + dx, y: drag.origin.y + dy};
        render();
    });
    const finishDrag = (event, cancelled = false) => {
        if (!drag || drag.id !== event.pointerId) return;
        const completed = drag;
        drag = null;
        idle.resume();
        if (group.hasPointerCapture(event.pointerId)) group.releasePointerCapture(event.pointerId);
        if (cancelled || completed.moved || !completed.onShortcut) { mouseClicks = 0; return; }
        if (completed.type === "touch" || completed.type === "pen") launch();
        else mouseClicks++;
    };
    group.addEventListener("pointerup", event => finishDrag(event));
    group.addEventListener("pointercancel", event => finishDrag(event, true));
    group.addEventListener("lostpointercapture", event => finishDrag(event, true));
    group.addEventListener("dblclick", event => {
        event.preventDefault();
        // A drag can produce a click/double-click on release. Require two
        // stationary mouse releases, rather than trusting that synthetic click.
        if (mouseClicks >= 2) launch();
        mouseClicks = 0;
    });
    shortcut.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); launch(); }
    });
    desktop.addEventListener("pointerdown", event => {
        if (event.target === desktop) { shortcut.classList.remove("is-selected"); mouseClicks = 0; }
    });
    ["pog:menu-opened", "pog:room-opened", "pog:start-requested"].forEach(name => window.addEventListener(name, hideHint));
    window.addEventListener("pog:ambience-stop", () => { render(); showHint(); });
    touchLauncher.addEventListener("change", updateInstruction);
    window.addEventListener("resize", render);
    const observer = new ResizeObserver(render);
    [desktop, group, footer].filter(Boolean).forEach(element => observer.observe(element));

    updateInstruction();
    requestAnimationFrame(() => {
        render();
        group.classList.add("is-ready");
        shortcut.classList.add("is-ready");
        showHint();
        idle.resume();
    });
    // Preserve the existing developer-only boot preview.
    if (LOADING_PREVIEW_ENABLED) setTimeout(launch, 0);
}
