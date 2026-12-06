const COMPLETION_KEY = "pog:founder-introduction:v2";

export function hasCompletedIntroduction() {
    try {
        return localStorage.getItem(COMPLETION_KEY) === "complete";
    } catch {
        return false;
    }
}

export function rememberCompletion() {
    try {
        localStorage.setItem(COMPLETION_KEY, "complete");
    } catch {
        // Storage may be unavailable; entering the site must still work.
    }
}
