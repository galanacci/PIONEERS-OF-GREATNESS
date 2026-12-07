export function initMenuInfo(overlay) {
    const button = overlay?.querySelector('.menu-info-trigger');
    const dialog = overlay?.querySelector('#menu-info-dialog');
    const closeButton = dialog?.querySelector('.menu-info-close');
    if (!button || !dialog || !closeButton) return null;

    const close = (restoreFocus = true) => {
        if (!dialog.open) return;
        dialog.close();
        button.setAttribute('aria-expanded', 'false');
        if (restoreFocus && overlay.classList.contains('is-open')) button.focus({preventScroll:true});
    };
    button.addEventListener('click', () => {
        if (!overlay.classList.contains('is-open') || overlay.classList.contains('is-waitlist-open') || dialog.open) return;
        dialog.showModal();
        button.setAttribute('aria-expanded', 'true');
        closeButton.focus({preventScroll:true});
    });
    closeButton.addEventListener('click', () => close());
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button, a[href]')];
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault(); first.focus();
        }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('close', () => button.setAttribute('aria-expanded', 'false'));
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    });
    return {button, close, isOpen: () => dialog.open};
}
