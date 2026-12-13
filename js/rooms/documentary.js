import { writeLocation } from "../core/location.js?v=20261210-product-pages";
const formatDate = (timestamp) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(timestamp)).toUpperCase();
const sound = (name) => window.dispatchEvent(new CustomEvent("pog:menu-sound", { detail: { name } }));
const crtAudio = (action, detail = {}) => window.dispatchEvent(new CustomEvent("pog:crt-audio", { detail: { action, ...detail } }));

export async function initDocumentary() {
    const room = document.getElementById("documentary-room");
    const environment = document.getElementById("documentary-environment");
    const sceneHost = document.getElementById("documentary-scene");
    const sceneStatus = document.getElementById("documentary-scene-status");
    const crtPlayer = document.getElementById("documentary-crt-player");
    const crtControls = document.getElementById("documentary-crt-controls");
    const crtPrevious = document.getElementById("documentary-crt-previous");
    const crtNext = document.getElementById("documentary-crt-next");
    const crtArchiveToggle = document.getElementById("documentary-crt-archive-toggle");
    const crtArchiveMenu = document.getElementById("documentary-crt-archive-menu");
    const roomTransition = document.getElementById("room-transition");
    if (!room || !environment || !sceneHost || !sceneStatus || !crtPlayer || !crtControls || !crtPrevious || !crtNext || !crtArchiveToggle || !crtArchiveMenu) return;
    let episodes = [];
    let selected = 0;
    let initialized = false;
    let pendingLoad;
    let navigation = 0;
    let booting = false;
    let crtPlaying = false;
    let scene;
    let sceneLoading;
    let crtArchiveYear = "";
    let tuning = false;
    let tuneSequence = 0;
    let entranceSequence = 0;
    const wait = (duration) => new Promise((resolve) => window.setTimeout(resolve, duration));
    const waitForRoomReveal = () => {
        if (!roomTransition?.classList.contains("is-active")) return Promise.resolve();
        return new Promise((resolve) => {
            const observer = new MutationObserver(() => {
                if (roomTransition.classList.contains("is-active")) return;
                observer.disconnect();
                resolve();
            });
            observer.observe(roomTransition, { attributes: true, attributeFilter: ["class"] });
        });
    };

    const stopCrtPlayback = () => {
        crtPlaying = false;
        crtPlayer.classList.remove("is-playing");
        crtPlayer.setAttribute("aria-hidden", "true");
        crtPlayer.replaceChildren();
    };
    const episodeNumber = (episode, index = 0) => {
        const parsed = Number(String(episode?.episode || "").match(/\d+/)?.[0]);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : episodes.length - index;
    };
    const updateCrtArchiveNowPlaying = () => {
        const episode = episodes[selected] || episodes[0];
        const panel = crtArchiveMenu.querySelector(".documentary-crt-now-playing");
        if (!episode || !panel) return;
        panel.querySelector("span").textContent = `NOW PLAYING · EPISODE ${String(episodeNumber(episode, selected)).padStart(3, "0")}`;
        panel.querySelector("h3").textContent = episode.title;
        panel.querySelector("p").textContent = episode.summary || "An uncut entry from the ongoing PIONEERS OF GREATNESS journey.";
    };
    const updateCrtArchiveSelection = () => {
        crtArchiveMenu.querySelectorAll(".documentary-crt-episode-option").forEach((button) => {
            const current = Number(button.dataset.episodeIndex) === selected;
            button.classList.toggle("is-current", current);
            button.setAttribute("aria-pressed", String(current));
        });
    };
    const updateCrtMetadata = () => {
        const episode = episodes[selected] || episodes[0];
        if (!episode) return;
        const currentNumber = episodeNumber(episode, selected);
        crtArchiveToggle.setAttribute("aria-label", `Episodes, current episode ${currentNumber}`);
        crtPrevious.disabled = tuning || selected >= episodes.length - 1;
        crtNext.disabled = tuning || selected <= 0;
        crtArchiveToggle.disabled = tuning;
        updateCrtArchiveNowPlaying();
        updateCrtArchiveSelection();
    };
    const closeCrtArchive = (restoreFocus = false) => {
        crtArchiveMenu.classList.remove("is-open");
        crtArchiveMenu.setAttribute("aria-hidden", "true");
        crtArchiveMenu.inert = true;
        crtArchiveToggle.setAttribute("aria-expanded", "false");
        if (restoreFocus) crtArchiveToggle.focus();
    };
    const chooseCrtEpisode = (index) => {
        changeCrtEpisode(index);
    };
    const renderCrtArchiveEpisodes = () => {
        const list = crtArchiveMenu.querySelector(".documentary-crt-episode-list");
        if (!list) return;
        const indexes = episodes
            .map((episode, index) => ({ episode, index }))
            .filter(({ episode }) => String(new Date(episode.publishedAt).getFullYear()) === crtArchiveYear);
        list.replaceChildren(...indexes.map(({ episode, index }) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "documentary-crt-episode-option";
            button.dataset.crtSound = "";
            button.dataset.episodeIndex = String(index);
            button.classList.toggle("is-current", index === selected);
            button.setAttribute("aria-pressed", String(index === selected));
            const number = document.createElement("span");
            number.textContent = String(episodeNumber(episode, index)).padStart(3, "0");
            const title = document.createElement("strong");
            title.textContent = episode.title;
            const date = document.createElement("time");
            date.dateTime = episode.publishedAt;
            date.textContent = formatDate(episode.publishedAt);
            button.append(number, title, date);
            button.addEventListener("click", () => chooseCrtEpisode(index));
            return button;
        }));
    };
    const buildCrtArchive = () => {
        const years = [...new Set(episodes.map((episode) => String(new Date(episode.publishedAt).getFullYear())))].sort((a, b) => Number(b) - Number(a));
        crtArchiveYear = years[0] || "";
        const header = document.createElement("header");
        const label = document.createElement("p");
        label.textContent = "EPISODE ARCHIVE";
        const year = document.createElement("select");
        year.className = "documentary-crt-year-filter";
        year.setAttribute("aria-label", "Filter Video Journal episodes by year");
        years.forEach((value) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            year.append(option);
        });
        year.addEventListener("change", () => {
            crtArchiveYear = year.value;
            renderCrtArchiveEpisodes();
        });
        const yearControl = document.createElement("div");
        yearControl.className = "documentary-crt-year-control";
        yearControl.append(year);
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'documentary-crt-archive-close';
        close.setAttribute('aria-label', 'Close episodes');
        close.textContent = '×';
        close.addEventListener('click', () => closeCrtArchive(true));
        header.append(label, yearControl, close);
        const nowPlaying = document.createElement("details");
        nowPlaying.className = "documentary-crt-now-playing";
        nowPlaying.setAttribute("aria-live", "polite");
        nowPlaying.open = !window.matchMedia('(max-width: 680px)').matches;
        const summary = document.createElement('summary');
        summary.append(document.createElement('span'), document.createElement('h3'));
        nowPlaying.append(summary, document.createElement('p'));
        const list = document.createElement("div");
        list.className = "documentary-crt-episode-list";
        const content = document.createElement('div');
        content.className = 'documentary-crt-archive-content';
        content.append(nowPlaying, list);
        crtArchiveMenu.replaceChildren(header, content);
        updateCrtArchiveNowPlaying();
        renderCrtArchiveEpisodes();
    };
    const startCrtPlayback = (autoplay = false) => {
        const episode = episodes[selected] || episodes[0];
        if (!episode) return;
        const iframe = document.createElement("iframe");
        iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(episode.videoId)}?playsinline=1&rel=0&modestbranding=1${autoplay ? "&autoplay=1" : ""}`;
        iframe.title = `Playing on the workspace CRT: ${episode.title}`;
        iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.allowFullscreen = true;
        iframe.addEventListener("load", () => {
            window.requestAnimationFrame(() => iframe.classList.add("is-signal-ready"));
        }, { once: true });
        crtPlayer.replaceChildren(iframe);
        updateCrtMetadata();
        return iframe;
    };
    const changeCrtEpisode = async (index) => {
        if (!episodes.length || !crtPlaying || tuning || index === selected) return;
        tuning = true;
        const token = ++tuneSequence;
        updateCrtMetadata();
        crtAudio("tune");
        crtPlayer.classList.add("is-tuning");
        scene?.beginChannelBlackout();
        await wait(150);
        if (token !== tuneSequence) return;
        scene?.beginChannelLine();
        await wait(360);
        if (token !== tuneSequence) return;
        selected = index;
        writeLocation(["video-journal", episodes[selected].videoId]);
        scene?.beginChannelStatic();
        crtAudio("static-start", { duration: 1200 });
        const iframe = startCrtPlayback(true);
        const loaded = iframe
            ? new Promise((resolve) => iframe.addEventListener("load", resolve, { once: true }))
            : Promise.resolve();
        await Promise.all([
            wait(520),
            Promise.race([loaded, wait(1200)])
        ]);
        if (token !== tuneSequence) return;
        crtAudio("static-stop");
        scene?.beginChannelTracking();
        await wait(340);
        if (token !== tuneSequence) return;
        scene?.beginPlayback();
        crtPlayer.classList.remove("is-tuning");
        tuning = false;
        updateCrtMetadata();
    };
    const moveCrtEpisode = (step) => {
        if (!episodes.length || !crtPlaying || tuning) return;
        const next = Math.max(0, Math.min(episodes.length - 1, selected + step));
        changeCrtEpisode(next);
    };
    const load = async () => {
        if (initialized) return;
        initialized = true;
        try {
            const response = await fetch("data/documentary.json", { cache: "no-cache" });
            if (!response.ok) throw new Error(`Documentary request failed: ${response.status}`);
            const payload = await response.json();
            episodes = Array.isArray(payload.episodes)
                ? [...payload.episodes].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
                : [];
            if (!episodes.length) throw new Error("Documentary archive is empty.");
            buildCrtArchive();
        } catch (error) {
            initialized = false;
            console.error("Documentary could not be loaded.", error);
            sceneStatus.textContent = "VIDEO JOURNAL TEMPORARILY UNAVAILABLE";
        }
    };

    const showEnvironment = () => {
        booting = false;
        environment.setAttribute("aria-hidden", "false");
        environment.inert = false;
        crtControls.hidden = true;
        closeCrtArchive();
        stopCrtPlayback();
        scene?.reset();
    };

    const powerOn = async () => {
        if (booting || crtPlaying || !room.classList.contains("is-open")) return;
        const token = entranceSequence;
        booting = true;
        updateCrtMetadata();
        startCrtPlayback();
        try {
            await scene?.boot();
            // Back may be pressed while the CRT startup animation is pending.
            // A stale startup must never restore an invisible player over the menu.
            if (token !== entranceSequence || !room.classList.contains("is-open")) return;
            scene?.beginPlayback();
            crtPlaying = true;
            crtPlayer.classList.add("is-playing");
            crtPlayer.setAttribute("aria-hidden", "false");
            updateCrtMetadata();
        } finally {
            if (token === entranceSequence) booting = false;
        }
    };

    const beginVisibleCrtExperience = async () => {
        if (!scene?.loaded || crtPlaying || booting) return;
        const token = ++entranceSequence;
        await waitForRoomReveal();
        if (token !== entranceSequence || !room.classList.contains("is-open")) return;
        scene.beginEntrance?.();
        powerOn();
    };

    const sceneHooks = {
        onReady() {
            sceneHost.classList.add("is-ready");
            sceneStatus.textContent = "";
            window.dispatchEvent(new CustomEvent("pog:room-ready", { detail: { roomId: "documentary-room" } }));
            if (room.classList.contains("is-open")) beginVisibleCrtExperience();
        },
        onCrtPower() {
            if (!room.classList.contains("is-open")) return;
            crtControls.hidden = false;
            crtAudio("power");
        },
        onCrtStaticStart(duration) {
            crtAudio("static-start", { duration });
        },
        onCrtStaticEnd() {
            crtAudio("static-stop");
        },
        onScreenRect(rect) {
            const insetLeft = rect.width * .048;
            const insetRight = rect.width * .044;
            const insetTop = rect.height * .03;
            const insetBottom = rect.height * .032;
            environment.style.setProperty("--crt-left", `${rect.left + insetLeft}px`);
            environment.style.setProperty("--crt-top", `${rect.top + insetTop}px`);
            environment.style.setProperty("--crt-width", `${Math.max(0, rect.width - insetLeft - insetRight)}px`);
            environment.style.setProperty("--crt-height", `${Math.max(0, rect.height - insetTop - insetBottom)}px`);
        },
        onError() {
            sceneStatus.textContent = "WORKSPACE RECONSTRUCTION UNAVAILABLE";
            window.dispatchEvent(new CustomEvent("pog:room-ready", { detail: { roomId: "documentary-room" } }));
        }
    };

    const mountScene = () => {
        if (scene) {
            scene.attach(sceneHost, sceneHooks);
            return Promise.resolve(scene);
        }
        sceneLoading ||= import("./video-journal-scene.js").then(({ mountVideoJournalScene }) => {
            scene = mountVideoJournalScene(sceneHost, sceneHooks);
            return scene;
        });
        return sceneLoading;
    };

    crtPrevious.addEventListener("click", () => moveCrtEpisode(1));
    crtNext.addEventListener("click", () => moveCrtEpisode(-1));
    crtArchiveToggle.addEventListener("click", () => {
        const open = crtArchiveToggle.getAttribute("aria-expanded") !== "true";
        crtArchiveMenu.classList.toggle("is-open", open);
        crtArchiveMenu.setAttribute("aria-hidden", String(!open));
        crtArchiveMenu.inert = !open;
        crtArchiveToggle.setAttribute("aria-expanded", String(open));
        if (open) {
            renderCrtArchiveEpisodes();
            crtArchiveMenu.querySelector('.documentary-crt-archive-content').scrollTop = 0;
            crtArchiveMenu.querySelector('.documentary-crt-archive-close').focus({preventScroll:true});
        }
    });
    document.addEventListener("pointerdown", (event) => {
        if (crtArchiveMenu.classList.contains("is-open") && !crtArchiveMenu.contains(event.target) && !crtArchiveToggle.contains(event.target)) closeCrtArchive();
    });
    crtArchiveMenu.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        closeCrtArchive(true);
    });
    window.addEventListener("pog:room-closing", (event) => {
        if (event.detail?.roomId !== "documentary-room") return;
        entranceSequence += 1;
        navigation += 1;
        booting = false;
        environment.inert = true;
        crtControls.hidden = true;
        closeCrtArchive();
        tuneSequence += 1;
        tuning = false;
        crtPlayer.classList.remove("is-tuning");
        stopCrtPlayback();
        crtAudio("stop");
        scene?.detach();
    });
    window.addEventListener("pog:room-opened", async (event) => {
        if (event.detail?.roomId !== "documentary-room") return;
        showEnvironment();
        const request = ++navigation;
        pendingLoad ||= load().finally(() => { pendingLoad = null; });
        await pendingLoad;
        if (request !== navigation || !room.classList.contains("is-open")) return;
        if (event.detail.route) selected = Math.max(0, episodes.findIndex(episode => episode.videoId === event.detail.route[1]));
        updateCrtMetadata();
        if (episodes[selected]) writeLocation(["video-journal", episodes[selected].videoId]);
        await mountScene();
        if (scene?.loaded && !crtPlaying) beginVisibleCrtExperience();
    });
}
