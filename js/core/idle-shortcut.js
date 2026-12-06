const IDLE_DELAY = 10000;
const SPEED = 22; // Pixels per second: slow enough to catch and open.

export function initIdleShortcut({desktop, shortcut, getPosition, setPosition, getBounds, save, busy}) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const angle = Math.PI / 6 + Math.random() * Math.PI / 6;
    let vx = Math.cos(angle) * SPEED * (Math.random() < .5 ? -1 : 1);
    let vy = Math.sin(angle) * SPEED * (Math.random() < .5 ? -1 : 1);
    let timer = null, frame = 0, last = 0;
    let lastPointer = null;

    const allowed = () => getPosition() && !busy() && !document.hidden && !reducedMotion.matches
        && !desktop.inert && getComputedStyle(desktop).visibility === 'visible'
        && !(document.activeElement === shortcut && shortcut.matches(':focus-visible'));

    const pause = () => {
        clearTimeout(timer); timer = null;
        cancelAnimationFrame(frame); frame = 0;
        if (shortcut.classList.contains('is-idle-drifting')) save();
        shortcut.classList.remove('is-idle-drifting');
    };
    const tick = now => {
        frame = 0;
        if (!allowed()) { pause(); return; }
        const dt = Math.max(0, Math.min((now - last) / 1000, .05));
        last = now;
        const current = getPosition(), bounds = getBounds();
        let x = current.x + vx * dt, y = current.y + vy * dt;
        if (x <= bounds.minX) { x = bounds.minX + (bounds.minX - x); vx = Math.abs(vx); }
        else if (x >= bounds.x) { x = bounds.x - (x - bounds.x); vx = -Math.abs(vx); }
        if (y <= bounds.minY) { y = bounds.minY + (bounds.minY - y); vy = Math.abs(vy); }
        else if (y >= bounds.y) { y = bounds.y - (y - bounds.y); vy = -Math.abs(vy); }
        setPosition({x, y});
        frame = requestAnimationFrame(tick);
    };
    const resume = () => {
        pause();
        if (!allowed()) return;
        timer = setTimeout(() => {
            timer = null;
            if (!allowed()) return;
            last = performance.now();
            shortcut.classList.add('is-idle-drifting');
            frame = requestAnimationFrame(tick);
        }, IDLE_DELAY);
    };

    // Pointer focus and a parked cursor must not permanently disable the
    // screensaver. Real activity restarts its ten-second timer; keyboard focus
    // keeps the shortcut still so it remains easy to activate.
    document.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        if (lastPointer?.x === event.clientX && lastPointer?.y === event.clientY) return;
        lastPointer = {x:event.clientX, y:event.clientY};
        resume();
    }, {passive:true});
    document.addEventListener('keydown', resume);
    shortcut.addEventListener('focus', resume);
    shortcut.addEventListener('blur', resume);
    document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
    reducedMotion.addEventListener('change', resume);
    ['pog:menu-opened', 'pog:room-opened', 'pog:start-requested'].forEach(name => window.addEventListener(name, pause));
    window.addEventListener('pog:ambience-stop', resume);
    return {pause, resume};
}
