export function initPresentationLock() {
    const desktopPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const touchPointer = window.matchMedia("(pointer: coarse)");
    const anyTouchPointer = window.matchMedia("(any-pointer: coarse)");
    const isEditableEvent = (event) => event.composedPath().some((node) => (
        node instanceof Element && (node.matches('input, textarea, select') || node.isContentEditable)
    ));

    document.addEventListener("contextmenu", (event) => {
        if (desktopPointer.matches || (anyTouchPointer.matches && !isEditableEvent(event))) {
            event.preventDefault();
        }
    }, { capture: true });

    // Block native image/link dragging, not the site's pointer-driven swipe or
    // draggable desktop shortcut. Inspect composed paths for 3D shadow content.
    document.addEventListener("dragstart", (event) => {
        if (anyTouchPointer.matches && !isEditableEvent(event)) event.preventDefault();
    }, { capture: true });

    const blockMultiTouch = (event) => {
        if (touchPointer.matches && event.touches?.length > 1) event.preventDefault();
    };
    const blockGesture = (event) => {
        if (touchPointer.matches) event.preventDefault();
    };

    document.addEventListener("touchstart", blockMultiTouch, { passive: false });
    document.addEventListener("touchmove", blockMultiTouch, { passive: false });
    document.addEventListener("gesturestart", blockGesture, { passive: false });
    document.addEventListener("gesturechange", blockGesture, { passive: false });
}
