import { workspaceStills } from '../../src/video-journal/workspace-stills.js';

export function insetJournalScreen(rect, width, height) {
    const left = Math.max(0, rect.left), top = Math.max(0, rect.top);
    const clippedWidth = Math.max(0, Math.min(width, rect.left + rect.width) - left);
    const clippedHeight = Math.max(0, Math.min(height, rect.top + rect.height) - top);
    return {
        left: left + clippedWidth * .048,
        top: top + clippedHeight * .03,
        width: clippedWidth * (1 - .048 - .044),
        height: clippedHeight * (1 - .03 - .032)
    };
}

export function journalStillScreen(width, height) {
    const still = workspaceStills[width < 760 ? 'mobile' : 'desktop'];
    // Same centered cover crop as the picture. Capture FOV and camera match 3D.
    const scale = Math.max(width / still.width, height / still.height);
    return insetJournalScreen({
        left: (width - still.width * scale) / 2 + still.screen.left * scale,
        top: (height - still.height * scale) / 2 + still.screen.top * scale,
        width: still.screen.width * scale,
        height: still.screen.height * scale
    }, width, height);
}
