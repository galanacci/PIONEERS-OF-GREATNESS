# Video Journal: still-first CRT

The Journal remains usable independently of WebGL, while preserving its original 3D entrance zoom whenever the scene is available. Its archive data, selected episode iframe, Episodes/Previous/Next and Back are prepared before any 3D work. Room readiness is based on the archive/player, not the model. The still is the existing workspace scan rendered at the settled camera with its CRT blank; it is not generated or redesigned artwork.

## Assets and framing

- `src/video-journal/workspace-still-desktop.webp`: 2560 × 1080, 90,764 bytes.
- `src/video-journal/workspace-still-mobile.webp`: 758 × 844, 33,280 bytes.
- `src/video-journal/workspace-stills.js`: screen bounds measured from those captures.
- `js/rooms/journal-framing.js`: matches the centered cover crop, clips the screen to the viewport, and applies the same glass inset as live 3D.

The captures include extra horizontal room for responsive cropping. The mobile camera switches below 760 CSS pixels, matching the scene. Narrow-phone controls retain their existing separate 44-pixel targets and episode archive layout.

To recapture after an approved model/camera change, run the local test server and then `node scripts/capture-journal-stills.mjs`. The script uses Playwright to render the actual `video-journal-scene.js` and Sharp only for WebP encoding. It records both images and their bounds together. Recheck desktop and mobile alignment before changing the approved scene.

## Optional 3D upgrade

After the room is revealed and the still decoded, the Journal imports the scene in the background. It has eight seconds to load and render a valid CRT rectangle. Upgrade only occurs after a rendered frame and when its screen differs from the still by no more than two CSS pixels on each edge/dimension. Once the settled bounds are validated, the original 3.4-second camera entrance/zoom runs. The player tracks the projected CRT bounds throughout, using the same iframe; the captured still is only the loading/failure fallback.

The iframe is never moved in the DOM, recreated, or given a new source during upgrade. Episode identity and the embedded player's playback state therefore remain intact. A mismatched crop defers the upgrade for that visit. Import/model errors, no WebGL, timeout or context loss keep/restore the still without disabling the iframe or archive. Leaving invalidates outstanding work, stops rendering and removes the player. A later visit can attach the retained scene if it has finished. Direct episode links and browser history continue through the existing location system.

The external video provider still requires network access and may apply its own availability, consent or embedding restrictions. Automated playback-state checks use an explicitly mocked embedded player; real iframe URLs and the original CRT switching are also checked separately.

## Review verification (13 December 2026)

Reviewed on `feat/video-journal-still-first-20261213`; Francis approved publication on 13 December 2026. Preview: `http://localhost:4173/#/video-journal/XZ4CM-SnohY` with the local server running.

Passed across focused runs:

- 24 distinct desktop/Chromium-phone cases, including existing CRT summary/switching, direct-link refresh and return-to-menu regressions.
- 8 Safari/WebKit-phone cases. The long history/navigation test uses 90 seconds of test-runner allowance because Windows WebKit input instrumentation is slower; its first 45-second run exhausted the test budget. No product delay was added.
- Disabled WebGL, scene import failure, GLB failure, eight-second scene timeout and context loss all retain a usable still/player.
- Episodes archive, Previous/Next, direct episode selection, browser Back, one-tap return-to-menu, and leaving/re-entering during model loading.
- Upgrade and context-loss tests retain the exact iframe node, its episode URL and a mocked playback position of 37 seconds. Mismatched crops defer upgrade until a later visit. Lost contexts cannot reappear as a blank scene on the next visit.
- Narrow 320 × 640 phone layout, 390 × 844 phone layout and normal desktop framing. After the normal entrance zoom settles, player bounds match the fallback within two CSS pixels. The iframe remains intact while its bounds animate with the CRT.
- Cold-cache Chromium network test at 150 ms latency / 1.6 Mbps: usable still/player/controls in about 9.3 seconds desktop and 9.0 seconds phone, while geometry was still downloading. The unrelated main-menu movie was excluded from this Journal-specific connection test.
- Separately checked the real YouTube embed with WebGL disabled: the requested video loaded, its Play control worked, and playback time advanced (`paused: false`, `readyState: 4`). Automated seek-position assertions use the deterministic mocked player, not a claim to inspect YouTube's cross-origin internal state in site code.
- Content validation, generated product shells, JavaScript syntax and `git diff --check`.

No physical iPhone was connected; mobile Safari coverage used its WebKit engine. The Chromium-only throttling case and desktop-only crop case are intentionally skipped in that phone project. No enquiry, signup or email was submitted.

Collections and Behind the Scenes modules/content were not edited. A later requested shared Back-hover change makes the emblem and BACK text purple together on desktop hover, with the emblem white at rest. Generated product HTML shells carry the shared Journal markup and asset revisions so entering the Journal after a product visit uses the same implementation; product behaviour is unchanged.

## Approved entrance and Back-hover refinement

Working WebGL now retains the approved 3.4-second camera entrance/zoom. Its first rendered settled bounds are checked against the still before the entrance starts, and the same iframe follows the CRT throughout the animation. The still remains the loading/failure fallback. Re-entering resets any abandoned camera entrance safely.

The follow-up checks passed: six desktop/Chromium-phone fallback/entrance/re-entry cases, the same entrance/playback check in WebKit, and two shared-header checks covering purple emblem plus BACK hover and white emblem at rest. Camera trajectory is sampled during rendering rather than relying on a single mobile screenshot, where the screen width can be clipped by the viewport. These checks were completed locally before publication approval.
