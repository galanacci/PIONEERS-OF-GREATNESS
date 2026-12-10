import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { PRODUCT_PAGES, SITE_ORIGIN, pageMetadata, productPath } from '../js/core/product-pages.js';
const template = await readFile('index.html','utf8');
const {products} = JSON.parse(await readFile('data/collections.json','utf8'));
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const [slug, definition] of Object.entries(PRODUCT_PAGES)) {
    const product = products.find(item => item.id === definition.id);
    if (!product) throw new Error(`Missing product ${slug}`);
    const meta = pageMetadata(slug);
    let html = template;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escape(meta.title)}</title>`)
        .replace(/(<link rel="canonical" href=")[^"]+/, `$1${meta.url}`);
    const values = {description:meta.description,'og:title':meta.title,'og:description':meta.description,'og:url':meta.url,
        'og:image':meta.image,'og:image:secure_url':meta.image,'og:image:alt':meta.alt,
        'twitter:title':meta.title,'twitter:description':meta.description,'twitter:image':meta.image,'twitter:image:alt':meta.alt};
    html = html.replace(/<meta (name|property)="([^"]+)" content="([^"]*)">/g,(tag,type,key) =>
        Object.hasOwn(values,key) ? `<meta ${type}="${key}" content="${escape(values[key])}">` : tag);
    const fallback = `<noscript><main><h1>${escape(definition.title)}</h1><p>${escape(meta.description)}</p><img src="/${product.images[0].src}" alt="${escape(product.images[0].alt)}" width="400"><p>Made to order. Nothing is due now. Aim to make and dispatch within 2–3 weeks of receiving payment; transit is separate. International delivery is calculated from your country. Duties and taxes may apply separately.</p><p>Enable JavaScript to choose your colourway and size and prepare an enquiry.</p><a href="/">PIONEERS OF GREATNESS</a></main></noscript>`;
    html = html.replace(/<!-- product-discovery:start -->[\s\S]*?<!-- product-discovery:end -->/,fallback);
    const directory = `products/${slug}`;
    await mkdir(directory,{recursive:true});
    await writeFile(`${directory}/index.html`,html);
    if (process.argv.includes('--images')) {
        const {default:sharp} = await import('sharp');
        const layers = await Promise.all(product.images.slice(0,2).map(async (image,index) => ({
            input: await sharp(image.src).resize(480,480,{fit:'contain',background:'#000000'}).png().toBuffer(),left:60+index*600,top:30
        })));
        const caption = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><text x="600" y="558" text-anchor="middle" fill="white" font-family="Georgia,serif" font-size="30" letter-spacing="3">${escape(definition.title)}</text><text x="600" y="598" text-anchor="middle" fill="#bdbdbd" font-family="Georgia,serif" font-size="17" letter-spacing="3">PIONEERS OF GREATNESS · MADE TO ORDER</text></svg>`);
        await mkdir('src/collections/social',{recursive:true});
        await sharp({create:{width:1200,height:630,channels:3,background:'#000000'}}).composite([...layers,{input:caption}]).jpeg({quality:92}).toFile(`src/collections/social/${slug}.jpg`);
    }
}
await writeFile('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/',...Object.keys(PRODUCT_PAGES).map(productPath)].map(path=>`  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log('Generated both FORGE public product pages and sitemap.');
