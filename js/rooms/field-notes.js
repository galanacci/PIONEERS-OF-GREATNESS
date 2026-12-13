import { writeLocation } from "../core/location.js?v=20261210-product-pages";
import { diaryProduct } from './diary-product.js';
function formatDate(timestamp) {
    return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(timestamp)).toUpperCase();
}

const thumbnailFor = (source) => source.replace(/\/[^/]+$/, "/thumb.webp");

function createNote(note, openEntry) {
    const article = document.createElement("article");
    article.className = "field-note";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "field-note-card";
    button.setAttribute("aria-label", `Open ${note.entry}`);
    const media = document.createElement("span");
    media.className = "field-note-media";
    const image = document.createElement("img");
    const coverSource = note.images[0];
    image.src = thumbnailFor(coverSource);
    image.addEventListener("error", () => {
        if (image.src.endsWith("/thumb.webp")) image.src = coverSource;
    }, { once: true });
    image.alt = `Cover image for ${note.entry}`;
    image.loading = "lazy";
    image.decoding = "async";
    const entry = document.createElement("span");
    entry.className = "field-note-grid-entry";
    entry.textContent = note.entry;
    media.append(image, entry);
    button.append(media);
    button.addEventListener("click", () => openEntry(note, button));
    article.append(button);
    return article;
}

function createEntryViewer(room) {
    const viewer = document.createElement('section');
    viewer.className = 'field-note-viewer';
    viewer.hidden = true;
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.setAttribute('aria-label', 'Behind The Scenes diary entry');
    const background = document.createElement('img');
    background.className = 'field-note-viewer-background';
    background.alt = '';
    background.draggable = false;
    const overlay = document.createElement('div');
    overlay.className = 'field-note-viewer-shade';
    overlay.setAttribute('aria-hidden', 'true');
    const windowElement = document.createElement('div');
    windowElement.className = 'field-note-viewer-window';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'room-return field-note-viewer-back';
    close.setAttribute('aria-label', 'Return to Behind The Scenes entries');
    const header = document.createElement('header');
    header.className = 'field-note-viewer-header archive-heading-right';
    const meta = document.createElement('div');
    meta.className = 'field-note-viewer-meta';
    const entry = document.createElement('a');
    entry.className = 'field-note-viewer-link';
    entry.target = '_blank';
    entry.rel = 'noopener noreferrer';
    const date = document.createElement('time');
    const links = document.createElement('div');
    links.className = 'field-note-viewer-entry-links';
    const piece = document.createElement('a');
    piece.className = 'field-note-viewer-piece';
    piece.textContent = 'VIEW THE PIECE';
    piece.hidden = true;
    links.append(entry, piece);
    meta.append(links, date);
    header.append(close, meta);
    const details = document.createElement('div');
    details.className = 'field-note-viewer-details';
    const caption = document.createElement('p');
    caption.className = 'field-note-viewer-caption';
    details.append(caption);
    const textScrollHint = document.createElement('span');
    textScrollHint.className = 'field-note-viewer-scroll-hint is-text';
    textScrollHint.setAttribute('aria-hidden', 'true');
    const controls = document.createElement('nav');
    controls.className = 'field-note-background-controls';
    controls.setAttribute('aria-label', 'Entry image navigation');
    const previous = document.createElement('button');
    previous.type = 'button';
    previous.className = 'field-note-background-step is-previous';
    previous.setAttribute('aria-label', 'Previous entry image');
    previous.textContent = '‹';
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'field-note-background-step is-next';
    next.setAttribute('aria-label', 'Next entry image');
    next.textContent = '›';
    const indicators = document.createElement('div');
    indicators.className = 'field-note-background-indicators';
    const count = document.createElement('p');
    count.className = 'field-note-background-count';
    count.setAttribute('role', 'status');
    count.setAttribute('aria-live', 'polite');
    count.setAttribute('aria-atomic', 'true');
    controls.append(previous, indicators, next, count);
    windowElement.append(details, textScrollHint, controls);
    viewer.append(background, overlay, windowElement, header);
    room.append(viewer);

    const archive = room.querySelector('.field-notes-content');
    let archiveWasInert = false;
    let activeNote = null;
    let imageIndex = 0;
    let imageRequest = 0;
    let pointer = null;
    let returnFocus = null;
    let returnAnimationTimer;
    const updateScrollHints = () => {
        const scrollable = details.scrollHeight > details.clientHeight + 2;
        textScrollHint.hidden = !scrollable;
        textScrollHint.dataset.direction = details.scrollTop + details.clientHeight >= details.scrollHeight - 2 ? 'up' : 'down';
    };
    const showImage = (index, first = false) => {
        if (!activeNote?.images?.length) return;
        const note = activeNote;
        imageIndex = (index + note.images.length) % note.images.length;
        const request = ++imageRequest;
        const source = note.images[imageIndex];
        const alt = `${note.entry}, image ${imageIndex + 1} of ${note.images.length}`;
        count.textContent = `${imageIndex + 1} / ${note.images.length}`;
        background.setAttribute('aria-busy', 'true');
        const dots = [...indicators.children];
        dots.forEach((dot, i) => {
            dot.classList.toggle('is-active', i === imageIndex);
            if (i === imageIndex) dot.setAttribute('aria-current', 'true');
            else dot.removeAttribute('aria-current');
        });
        const selectedDot = dots[imageIndex];
        if (selectedDot) {
            indicators.scrollLeft = selectedDot.offsetLeft - indicators.clientWidth / 2 + selectedDot.offsetWidth / 2;
            if (indicators.contains(document.activeElement)) selectedDot.focus({preventScroll:true});
        }
        if (first) {
            background.src = thumbnailFor(source);
            background.alt = alt;
            background.onerror = () => {
                if (request === imageRequest) { background.onerror = null; background.src = source; }
            };
        }
        // Decode off-screen so slow image requests never replace the current
        // photograph with a blank frame. Ignore late responses after navigation.
        const candidate = new Image();
        candidate.decoding = 'async';
        candidate.src = source;
        candidate.decode().then(() => {
            if (request !== imageRequest || activeNote !== note || viewer.hidden) return;
            background.onerror = null;
            background.src = source;
            background.alt = alt;
            background.dataset.imageIndex = String(imageIndex);
            background.setAttribute('aria-busy', 'false');
            if (note.images.length > 1) [-1, 1].forEach(offset => {
                const preload = new Image();
                preload.src = note.images[(imageIndex + offset + note.images.length) % note.images.length];
            });
        }).catch(() => {
            if (request !== imageRequest || viewer.hidden) return;
            background.setAttribute('aria-busy', 'false');
            count.textContent = `${imageIndex + 1} / ${note.images.length} — image unavailable`;
        });
    };
    const navigateImage = direction => {
        if (activeNote?.images.length > 1) showImage(imageIndex + direction);
    };
    const closeViewer = () => {
        if (viewer.hidden) return;
        viewer.hidden = true;
        imageRequest++;
        activeNote = null;
        pointer = null;
        if (archive) archive.inert = archiveWasInert;
        writeLocation(['behind-the-scenes']);
        room.classList.remove('is-entry-open');
        returnFocus?.focus({preventScroll:true});
    };
    const animateReturn = () => {
        window.clearTimeout(returnAnimationTimer);
        close.classList.add('is-emblem-pressed');
        returnAnimationTimer = window.setTimeout(() => close.classList.remove('is-emblem-pressed'), 260);
    };
    const openViewer = (note, trigger) => {
        if (viewer.hidden && archive) archiveWasInert = archive.inert;
        activeNote = note;
        returnFocus = trigger;
        writeLocation(['behind-the-scenes', note.id]);
        entry.textContent = `OPEN ${note.entry}`;
        entry.href = note.instagramUrl;
        const product = diaryProduct(note);
        piece.hidden = !product;
        if (product) { piece.href = product.href; piece.setAttribute('aria-label', `View ${product.title}`); }
        else { piece.removeAttribute('href'); piece.removeAttribute('aria-label'); }
        date.dateTime = note.timestamp;
        date.textContent = formatDate(note.timestamp);
        caption.textContent = note.caption || 'UNTITLED ENTRY';
        const multiple = note.images.length > 1;
        controls.hidden = !multiple;
        viewer.classList.toggle('has-multiple-images', multiple);
        indicators.replaceChildren(...note.images.map((source, index) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'field-note-background-indicator';
            dot.setAttribute('aria-label', `Show entry image ${index + 1} of ${note.images.length}`);
            dot.addEventListener('click', () => showImage(index));
            return dot;
        }));
        viewer.hidden = false;
        if (archive) archive.inert = true;
        room.classList.add('is-entry-open');
        details.scrollTop = 0;
        viewer.scrollTop = 0;
        showImage(0, true);
        requestAnimationFrame(updateScrollHints);
        close.focus({preventScroll:true});
    };
    details.addEventListener('scroll', updateScrollHints, {passive:true});
    new ResizeObserver(updateScrollHints).observe(details);
    previous.addEventListener('click', () => navigateImage(-1));
    next.addEventListener('click', () => navigateImage(1));
    close.addEventListener('pointerdown', animateReturn);
    close.addEventListener('pointercancel', () => close.classList.remove('is-emblem-pressed'));
    close.addEventListener('click', () => { animateReturn(); window.setTimeout(closeViewer, 180); });
    viewer.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button > 0 || event.target.closest('button, a, input, textarea, select')) return;
        pointer = {id:event.pointerId, x:event.clientX, y:event.clientY};
    }, {passive:true});
    viewer.addEventListener('pointerup', event => {
        const start = pointer;
        pointer = null;
        if (!start || start.id !== event.pointerId || !window.getSelection()?.isCollapsed) return;
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) navigateImage(dx < 0 ? 1 : -1);
    });
    viewer.addEventListener('pointercancel', () => { pointer = null; });
    viewer.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            closeViewer();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            navigateImage(event.key === 'ArrowRight' ? 1 : -1);
        }
    });
    window.addEventListener('pog:room-closing', event => {
        if (event.detail?.roomId === 'field-notes-room') closeViewer();
    });
    return {open:openViewer, close:closeViewer};
}

export async function initFieldNotes() {
    const room = document.getElementById("field-notes-room");
    const list = document.getElementById("field-notes-list");
    if (!room || !list) return;
    const viewer = createEntryViewer(room);
    let initialized = false;
    let pendingLoad;
    let navigation = 0;
    let notes = [];
    const waitForFirstImage = async () => {
        const image = list.querySelector(".field-note-media img");
        if (!image || image.complete) return;
        await Promise.race([
            new Promise((resolve) => {
                image.addEventListener("load", resolve, { once: true });
                image.addEventListener("error", resolve, { once: true });
            }),
            new Promise((resolve) => window.setTimeout(resolve, 4000))
        ]);
    };
    const showState = (message) => { const state = document.createElement("p"); state.className = "field-notes-state"; state.textContent = message; list.replaceChildren(state); };
    const load = async () => {
        if (initialized) return;
        initialized = true;
        showState("OPENING ARCHIVE...");
        try {
            const response = await fetch("data/field-notes.json", { cache: "no-cache" });
            if (!response.ok) throw new Error(`Field Notes request failed: ${response.status}`);
            const payload = await response.json();
            if (!Array.isArray(payload.notes) || !payload.notes.length) { showState("ARCHIVE SYNC PENDING"); return; }
            const chapter = document.createElement("div");
            chapter.className = "field-notes-chapter";
            notes = [...payload.notes].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            chapter.replaceChildren(...notes.map((note) => createNote(note, viewer.open)));
            list.replaceChildren(chapter);
        } catch (error) {
            initialized = false;
            console.error("Field Notes could not be loaded.", error);
            showState("ARCHIVE TEMPORARILY UNAVAILABLE");
        }
    };
    window.addEventListener("pog:room-opened", async (event) => {
        if (event.detail?.roomId !== "field-notes-room") return;
        const request = ++navigation;
        pendingLoad ||= load().finally(() => { pendingLoad = null; });
        await pendingLoad;
        if (request !== navigation || !room.classList.contains("is-open")) return;
        viewer.close();
        const note = notes.find(note => note.id === event.detail.route?.[1]);
        if (note) viewer.open(note, list.querySelector("button"));
        await waitForFirstImage();
        window.dispatchEvent(new CustomEvent("pog:room-ready", { detail: { roomId: "field-notes-room" } }));
    });
}
