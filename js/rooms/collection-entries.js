// Products retain one enquiry/gallery state; the showroom exposes each colourway.
export function collectionEntries(products) {
    return products.flatMap((product, productIndex) => {
        const colours = product.colourways?.length ? product.colourways : [{id: null, label: '', model: product.model}];
        return colours.map((colourway, colourIndex) => ({
            product, productIndex, colourway, colourIndex,
            model: colourway.model || product.model
        }));
    });
}
