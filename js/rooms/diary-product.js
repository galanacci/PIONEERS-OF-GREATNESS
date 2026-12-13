import { productPath } from '../core/product-pages.js?v=20261210-product-pages';

// Only explicit FORGE jacket/vest references qualify; prototypes or jeans alone
// must not be silently linked to a different product. Quote punctuation is common
// in older captions, so normalize it before matching the product name.
export function diaryProduct(note) {
    const caption = (note.caption || '').replace(/[“”"'‘’]/g, '').toLowerCase();
    const garments = new Set([...caption.matchAll(/\bforge\s+(?:denim\s+)?(jacket|vest)\b/g)].map(match => match[1]));
    if (garments.size !== 1) return null;
    const garment = [...garments][0];
    return { href: productPath(`forge-denim-${garment}`), title: `FORGE DENIM ${garment.toUpperCase()}` };
}
