export const SITE_ORIGIN = 'https://pioneersofgreatness.com';
export const HOME_META = {
    title: 'PIONEERS OF GREATNESS',
    description: 'Humanwear shaped by boxing philosophy. Built on discipline, resilience and the pursuit of greatness.',
    url: SITE_ORIGIN + '/', image: SITE_ORIGIN + '/src/POG_SOCIAL_PREVIEW.jpg',
    alt: 'PIONEERS OF GREATNESS — This ripple will be a tsunami'
};
export const PRODUCT_PAGES = {
    'forge-denim-jacket': {
        id: 'preview-piece-01', title: 'FORGE DENIM JACKET',
        description: 'Made-to-order FORGE denim jacket by PIONEERS OF GREATNESS. Heavyweight cotton denim, cropped fit, dagger collar and Signature Fighter PoG Graphic.'
    },
    'forge-denim-vest': {
        id: 'forge-denim-vest', title: 'FORGE DENIM VEST',
        description: 'Made-to-order FORGE denim vest by PIONEERS OF GREATNESS. Heavyweight cotton denim, Mandarin collar and Signature Fighter PoG Graphic.'
    }
};
export function productPath(slug) { return `/products/${slug}/`; }
export function pageMetadata(slug) {
    const product = PRODUCT_PAGES[slug];
    return product ? {...product, title: `${product.title} | PIONEERS OF GREATNESS`, url: SITE_ORIGIN + productPath(slug),
        image: `${SITE_ORIGIN}/src/collections/social/${slug}.jpg`, alt: `${product.title} — Indigo Blue front and back`} : HOME_META;
}
export function updatePageMetadata(slug) {
    const meta = pageMetadata(slug);
    document.title = meta.title;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', meta.url);
    for (const [selector, value] of [
        ['meta[name="description"]',meta.description], ['meta[property="og:title"]',meta.title],
        ['meta[property="og:description"]',meta.description], ['meta[property="og:url"]',meta.url],
        ['meta[property="og:image"]',meta.image], ['meta[property="og:image:secure_url"]',meta.image],
        ['meta[property="og:image:alt"]',meta.alt], ['meta[name="twitter:title"]',meta.title],
        ['meta[name="twitter:description"]',meta.description], ['meta[name="twitter:image"]',meta.image],
        ['meta[name="twitter:image:alt"]',meta.alt]
    ]) document.querySelector(selector)?.setAttribute('content',value);
}
