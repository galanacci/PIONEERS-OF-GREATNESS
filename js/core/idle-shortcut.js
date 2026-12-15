const IDLE_DELAY = 10000;
const SPEED = 22; // Pixels per second; keep the shortcut easy to catch.

export function initIdleShortcut({desktop, group, getPosition, setPosition, getBounds, busy}) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const angle = Math.PI / 6 + Math.random() * Math.PI / 6;
    let vx = Math.cos(angle) * SPEED * (Math.random() < .5 ? -1 : 1);
    let vy = Math.sin(angle) * SPEED * (Math.random() < .5 ? -1 : 1);
    let timer = null, frame = 0, last = 0, deadline = null, catchUntil = 0;
    const allowed = () => getPosition() && !busy() && !document.hidden && !reducedMotion.matches
        && !desktop.inert && getComputedStyle(desktop).visibility === 'visible';
    const clear = () => {
        clearTimeout(timer); timer = null;
        cancelAnimationFrame(frame); frame = 0;
        group.classList.remove('is-idle-drifting');
    };
    const pause = () => {
        clear();
        // Hold still between the two clicks, and throughout a drag.
        catchUntil = performance.now() + 400;
    };
    const reset = () => { clear(); deadline = null; catchUntil = 0; };
    const tick = now => {
        frame = 0;
        if (!allowed()) { clear(); return; }
        const dt = Math.max(0, Math.min((now - last) / 1000, .05));
        last = now;
        const current = getPosition(), bounds = getBounds();
        let x = current.x + vx * dt, y = current.y + vy * dt;
        if (x <= bounds.minX) { x = bounds.minX; vx = Math.abs(vx); }
        else if (x >= bounds.maxX) { x = bounds.maxX; vx = -Math.abs(vx); }
        if (y <= bounds.minY) { y = bounds.minY; vy = Math.abs(vy); }
        else if (y >= bounds.maxY) { y = bounds.maxY; vy = -Math.abs(vy); }
        setPosition({x, y});
        frame = requestAnimationFrame(tick);
    };
    const resume = () => {
        clear();
        if (!allowed()) return;
        deadline ??= performance.now() + IDLE_DELAY;
        timer = setTimeout(() => {
            timer = null;
            if (!allowed()) return;
            last = performance.now();
            group.classList.add('is-idle-drifting');
            frame = requestAnimationFrame(tick);
        }, Math.max(0, deadline - performance.now(), catchUntil - performance.now()));
    };
    // Hovering or moving the mouse must not postpone the ten-second start.
    document.addEventListener('visibilitychange', () => document.hidden ? clear() : resume());
    reducedMotion.addEventListener('change', resume);
    ['pog:menu-opened', 'pog:room-opened', 'pog:start-requested'].forEach(name => window.addEventListener(name, reset));
    window.addEventListener('pog:ambience-stop', () => { reset(); resume(); });
    return {pause, resume, reset};
}
