const TOUCH_QUERY = "(hover: none), (pointer: coarse)";
const PERSISTENT_STATE = ".is-selected, .is-current, .is-active, [aria-current='true'], [aria-expanded='true'], [aria-disabled='true']";

export function initTouchFeedback() {
    if (!window.matchMedia(TOUCH_QUERY).matches) return;
    const held = new Map();
    const timers = new WeakMap();

    const interactive = (target) => target instanceof Element
        ? target.closest("button, a[href], [role='button'], [role='menuitem'], [role='option']")
        : null;

    document.addEventListener("pointerdown", (event) => {
        if (event.pointerType && event.pointerType !== "touch") return;
        const control = interactive(event.target);
        if (!control || control.closest('[data-touch-feedback="off"]') || control.matches(':disabled,[aria-disabled="true"]')) return;
        clearTimeout(timers.get(control));
        held.set(event.pointerId, control);
        control.classList.remove("is-touch-resting");
        control.classList.add("is-touch-feedback");
    }, { capture: true });
    const release = event => {
        const control = held.get(event.pointerId);
        held.delete(event.pointerId);
        if (!control || [...held.values()].includes(control)) return;
        // Keep a held press visible; begin the brief release feedback only
        // once the finger lifts (or the browser cancels a scrolling gesture).
        timers.set(control, window.setTimeout(() => {
            control.classList.remove("is-touch-feedback");
            if (!control.matches(PERSISTENT_STATE)) control.classList.add("is-touch-resting");
        }, 170));
    };
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', () => {
        for (const pointerId of [...held.keys()]) release({pointerId});
    });
}
