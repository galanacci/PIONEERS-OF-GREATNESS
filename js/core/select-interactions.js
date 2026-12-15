export function initSelectInteractions() {
    // Native selects own their navigation keys. Escape closes an open picker
    // first; a later Escape can dismiss the surrounding drawer or room.
    document.addEventListener('keydown', event => {
        const select = event.target instanceof Element ? event.target.closest('select') : null;
        if (!select) return;
        const navigation = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Enter',' '];
        if (navigation.includes(event.key) || (event.key === 'Escape' && select.matches(':open'))) event.stopPropagation();
    }, true);
}
