import { initLocations } from "./core/location.js?v=20261210-product-pages";
import { initAudio } from "./core/audio.js";
import { initPageTemplate } from "./rooms/page-template.js?v=20261206-founder-menu-return";
import { initScrollingHeaders } from "./rooms/scrolling-headers.js";
import { initMenu } from "./core/menu.js?v=20261215-unified-controls";
import { initMenuSound } from "./core/menu-sound.js";
import { initPresentationLock } from "./core/presentation-lock.js?v=20261216-mobile-hold";
import { initRoomController } from "./core/room-controller.js?v=20261204-room-entry";
import { initDocumentary } from "./rooms/documentary.js?v=20261213-journal-entrance";
import { initFieldNotes } from "./rooms/field-notes.js?v=20261215-no-product-links";
import { initCollections } from "./rooms/collections.js?v=20261215-edge-extension";
import { initOpening } from "./rooms/founder.js?v=20260919-loading-preview";
import { initFounderHub } from "./rooms/founder-hub.js?v=20261210-product-pages";
import { initFounderMission } from "./rooms/founder-mission.js";
import { initWaitlist } from "./services/waitlist.js";
import { initLauncher } from "./core/launcher.js?v=20261215-click-entry";
import { initStartScreen } from "./core/start-screen.js?v=20261215-entry-fade";
import { initExternalEntry } from "./core/external-entry.js?v=20261215-click-entry";
import { initTouchFeedback } from "./core/touch-feedback.js?v=20261215-held-press";
import { initSelectInteractions } from "./core/select-interactions.js?v=20261215-purple-pickers";
import { initPerformanceTier } from "./core/performance-tier.js";
import { initOrientationGuard } from "./core/orientation-guard.js";

initPerformanceTier();
initOrientationGuard();
initWaitlist();
initPageTemplate();
initScrollingHeaders();
initAudio();
initMenuSound();
initMenu();
initLauncher();
initStartScreen();
initTouchFeedback();
initSelectInteractions();
initPresentationLock();
initRoomController();
initOpening();
initFounderHub();
initFounderMission();
initFieldNotes();
initDocumentary();
initCollections();

// Run external-entry routing only after the normal PoG controllers/listeners
// are mounted. Ordinary visits wait on the click-to-enter loading screen.
if (!initLocations()) initExternalEntry();
document.documentElement.classList.remove('start-entry-pending');
