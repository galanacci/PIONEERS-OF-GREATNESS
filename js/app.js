import { initLocations } from "./core/location.js?v=20261203-collections-launch";
import { initAudio } from "./core/audio.js";
import { initPageTemplate } from "./rooms/page-template.js";
import { initScrollingHeaders } from "./rooms/scrolling-headers.js";
import { initMenu } from "./core/menu.js?v=20261206-direct-boot";
import { initMenuSound } from "./core/menu-sound.js";
import { initPresentationLock } from "./core/presentation-lock.js";
import { initRoomController } from "./core/room-controller.js?v=20261204-room-entry";
import { initDocumentary } from "./rooms/documentary.js?v=20261203-collections-launch";
import { initFieldNotes } from "./rooms/field-notes.js?v=20261206-entry-header-link";
import { initCollections } from "./rooms/collections.js?v=20261205-editorial-stage-centre";
import { initOpening } from "./rooms/founder.js?v=20261206-direct-boot";
import { initFounderHub } from "./rooms/founder-hub.js?v=20261205-select-chapter";
import { initFounderMission } from "./rooms/founder-mission.js";
import { initWaitlist } from "./services/waitlist.js";
import { initLauncher } from "./core/launcher.js?v=20260919-entry-context";
import { initSiteEntry } from "./core/external-entry.js?v=20261206-direct-boot";
import { initTouchFeedback } from "./core/touch-feedback.js";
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
initTouchFeedback();
initPresentationLock();
initRoomController();
initOpening();
initFounderHub();
initFounderMission();
initFieldNotes();
initDocumentary();
initCollections();

// Content links keep their direct destination; ordinary visits launch PoG.
// Mount every controller first so the first-visit poem/menu events are handled.
if (initLocations()) document.documentElement.classList.remove("site-entry-pending");
else initSiteEntry();
