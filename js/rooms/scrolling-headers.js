const headerSelector = '.founder-hub-header,.founder-origin-frame-header,.founder-journey-entry-header,.founder-code-header,.founder-mission-entry-header,.collections-header,.field-notes-header,.documentary-environment-header';

export function initScrollingHeaders() {
    document.querySelectorAll('.world-room').forEach(room => {
        let header, spacer, frame;
        const measure = () => {
            if (header) room.style.setProperty('--scroll-header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
        };
        const resize = new ResizeObserver(measure);
        const update = () => {
            frame = 0;
            const scrolls = room.classList.contains('is-open')
                && ['auto', 'scroll'].includes(getComputedStyle(room).overflowY)
                && room.scrollHeight > room.clientHeight + 1;
            const next = scrolls ? [...room.querySelectorAll(headerSelector)].find(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden') : null;
            if (next === header) return;
            resize.disconnect();
            header?.classList.remove('is-pinned-room-header');
            spacer?.remove();
            header = next;
            room.classList.toggle('has-scrolling-header', Boolean(header));
            if (!header) return;
            spacer = document.createElement('div');
            spacer.className = 'room-scroll-header-spacer';
            spacer.setAttribute('aria-hidden', 'true');
            measure();
            header.before(spacer);
            header.classList.add('is-pinned-room-header');
            resize.observe(header);
            measure();
        };
        const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
        new MutationObserver(schedule).observe(room, {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden']});
        new ResizeObserver(schedule).observe(room);
        window.addEventListener('resize', schedule, {passive: true});
        schedule();
    });
}
