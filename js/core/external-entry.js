import { ENTRY_CONTEXT } from "./entry-context.js";
import { runPoGBoot } from "./boot.js";
import { hasCompletedIntroduction } from "./introduction-state.js";

let started = false;

export function initSiteEntry() {
    if (started) return;
    const ready = () => document.documentElement.classList.remove("site-entry-pending");
    // The launcher owns the existing loading-preview route.
    if (new URLSearchParams(location.search).get("preview") === "loading" && !ENTRY_CONTEXT.bypassDesktop) {
        ready();
        return;
    }

    started = true;

    if (!ENTRY_CONTEXT.bypassDesktop && !hasCompletedIntroduction()) {
        window.dispatchEvent(new CustomEvent("pog:start-requested", { detail: { source: "site" } }));
        ready();
        return;
    }

    void runPoGBoot({
        source: ENTRY_CONTEXT.bypassDesktop ? ENTRY_CONTEXT.source : "site",
        destination: ENTRY_CONTEXT.destination
    }).finally(() => {
        started = false;
        ready();
    });
}
