// Measurements are garment dimensions, not recommended body measurements.
export function renderSizeGuide(container, product) {
    const guide = product.sizeGuide;
    container.replaceChildren();
    container.open = false;
    container.hidden = !guide;
    if (!guide) return;

    const summary = document.createElement('summary');
    summary.textContent = 'SIZE GUIDE';
    const image = document.createElement('img');
    image.src = guide.image;
    image.alt = guide.imageAlt || `${product.title} diagram showing front length from shoulder to hem and chest width across the body`;
    image.width = 1000; image.height = 600;
    image.loading = 'lazy';
    const table = document.createElement('table');
    const caption = table.createCaption();
    caption.textContent = `${product.title} · CM`;
    const header = table.createTHead().insertRow();
    for (const label of ['SIZE', ...guide.measurements.map(row => row.size)]) {
        const cell = document.createElement('th');
        cell.scope = 'col'; cell.textContent = label; header.append(cell);
    }
    const body = table.createTBody();
    for (const [key, label] of [['frontLength', 'Front Length'], ['chestWidth', 'Chest Width']]) {
        const row = body.insertRow();
        const heading = document.createElement('th');
        heading.scope = 'row'; heading.textContent = label; row.append(heading);
        for (const measurement of guide.measurements) {
            row.insertCell().textContent = measurement[key].toFixed(1);
        }
    }
    const note = document.createElement('p');
    note.className = 'collections-order-note';
    note.textContent = 'Garment measurements in centimetres, calculated from the sewing pattern with the front closed. Chest width is half the chest circumference. Front length runs vertically from the shoulder–neck junction to the hem, excluding the collar. Compare with a similar garment you own laid flat.';
    container.append(summary, image, table, note);
}
