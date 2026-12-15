import { runPoGBoot } from './boot.js?v=local-loading-entry';
import { readLocation } from './location.js?v=20261210-product-pages';
import { ENTRY_CONTEXT } from './entry-context.js';

export function initStartScreen() {
    const loading = document.getElementById('pog-launch-loading');
    const start = document.getElementById('pog-launch-start');
    const progress = document.getElementById('pog-launch-progress');
    if (!loading || !start || !progress) return;
    let waiting = false;
    let starting = false;

    const dismiss = () => {
        if (!waiting) return;
        waiting = false;
        start.hidden = true;
        progress.hidden = false;
        loading.hidden = true;
        loading.classList.remove('is-awaiting-start', 'is-open');
        loading.setAttribute('aria-hidden', 'true');
    };
    // Existing direct content and external launch routes own their entry path.
    ['pog:opening-complete','pog:room-opened','pog:start-requested'].forEach(name => window.addEventListener(name, dismiss));

    const show = () => {
        waiting = true;
        loading.hidden = false;
        loading.setAttribute('aria-hidden', 'false');
        loading.setAttribute('aria-label', 'Enter PIONEERS OF GREATNESS');
        loading.classList.remove('is-blackout', 'is-exiting');
        loading.classList.add('is-open', 'is-awaiting-start');
        start.hidden = false;
        start.disabled = false;
        progress.hidden = true;
    };
    start.addEventListener('click', async () => {
        if (starting || !waiting) return;
        starting = true;
        waiting = false;
        start.disabled = true;
        // Prime the shared audio path synchronously inside the real click/tap.
        window.dispatchEvent(new CustomEvent('pog:ambience-prime'));
        try {
            await runPoGBoot({source: 'launcher'});
        } catch (error) {
            console.warn('PoG boot could not finish; the start control is available to retry.', error);
            loading.querySelector('video')?.pause();
            show();
            start.focus({preventScroll: true});
        } finally {
            starting = false;
        }
    });

    if (!readLocation() && !ENTRY_CONTEXT.bypassDesktop
        && new URLSearchParams(location.search).get('preview') !== 'loading') show();
}
