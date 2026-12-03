import { COLLECTIONS_PREVIEW_ENABLED } from "../room-registry.js";
import { initMadeToOrder } from "./made-to-order.js";

const ROOM_ID = "collections-room";
const sound = (name) => window.dispatchEvent(new CustomEvent("pog:menu-sound", { detail: { name } }));

export function initCollections() {
    if (!COLLECTIONS_PREVIEW_ENABLED) return;
    const room = document.getElementById(ROOM_ID);
    const stage = document.getElementById("collections-stage");
    const canvas = document.getElementById("collections-canvas");
    const status = document.getElementById("collections-status");
    const page = document.getElementById("collections-product-sheet");
    const back = room?.querySelector(".room-return");
    const imagePrevious = page?.querySelector(".collections-image-previous");
    const imageNext = page?.querySelector(".collections-image-next");
    if (!room || !stage || !canvas || !status || !page || !back || !imagePrevious || !imageNext) return;

    const type = document.getElementById("collections-product-type");
    const title = document.getElementById("collections-product-title");
    const price = document.getElementById("collections-product-price");
    const description = document.getElementById("collections-product-description");
    const drawer = document.getElementById("collections-product-drawer");
    const sizeOptions = document.getElementById("collections-size-options");
    const sizeFeedback = document.getElementById("collections-size-feedback");
    const imageContainer = page.querySelector(".collections-product-images");
    const indicatorContainer = page.querySelector(".collections-image-indicators");
    const imageStatus = page.querySelector(".collections-image-status");
    const productImages = [...page.querySelectorAll("[data-collections-product-image]")];
    const placeholderTemplates = productImages.map((image) => image.firstElementChild.cloneNode(true));
    const imageIndicators = [...page.querySelectorAll(".collections-image-indicators span")];
    const actionButtons = [...page.querySelectorAll("[data-collections-action]")];
    const panels = [...page.querySelectorAll("[data-collections-panel]")];
    if (!type || !title || !price || !description || !drawer || !sizeOptions || !sizeFeedback || !imageContainer || !indicatorContainer || !imageStatus) return;

    const order = initMadeToOrder(page, { onColourwayChange: value => applyColourway(value) });
    const panelClose = document.createElement('button');
    panelClose.type = 'button'; panelClose.className = 'collections-panel-close';
    panelClose.textContent = 'CLOSE'; panelClose.hidden = true;
    page.append(panelClose);
    const colourPicker = document.createElement('label');
    colourPicker.className = 'collections-colourway-picker';
    const colourCaption = document.createElement('span');
    colourCaption.id = 'collections-colourway-caption';
    colourCaption.textContent = 'COLOURWAY';
    const colourSelect = document.createElement('select');
    colourSelect.setAttribute('aria-label', 'Product colourway');
    colourSelect.id = 'collections-gallery-colourway'; colourPicker.htmlFor = colourSelect.id;
    colourPicker.append(colourCaption, colourSelect); description.before(colourPicker);
    const fallback = document.createElement('div');
    fallback.className = 'collections-fallback'; fallback.hidden = true;
    stage.append(fallback);
    let orderSettings = {};
    let products = [];
    let scene;
    let loading;
    let showroomUnavailable = false;
    let showroomTimeout;
    let focused = 0;
    let selected = -1;
    let hovered = -1;
    let imageIndex = 0;
    let imageCount = productImages.length;
    let openPanel = null;
    let readySent = false;
    let imageSwipe = null;

    const sendReady = () => {
        if (readySent) return;
        readySent = true;
        window.dispatchEvent(new CustomEvent("pog:room-ready", { detail: { roomId: ROOM_ID } }));
    };

    const setProductImage = (index) => {
        imageIndex = (index + imageCount) % imageCount;
        room.classList.toggle('is-image-background', products[selected]?.images?.[imageIndex]?.presentation === 'background');
        productImages.forEach((image, itemIndex) => {
            const active = itemIndex === imageIndex;
            image.classList.toggle("is-active", active);
            image.setAttribute("aria-hidden", String(!active));
        });
        imageIndicators.forEach((indicator, itemIndex) => indicator.classList.toggle("is-active", itemIndex === imageIndex));
        const description = productImages[imageIndex]?.querySelector('img')?.alt || products[selected]?.images?.[imageIndex]?.alt;
        const announcement = `Image ${imageIndex + 1} of ${imageCount}${description ? `: ${description}` : ""}`;
        if (imageStatus.textContent !== announcement) imageStatus.textContent = announcement;
    };

    const ensureImageSlots = (count) => {
        while (productImages.length < count) {
            const image = document.createElement("figure");
            image.className = "collections-product-image";
            image.dataset.collectionsProductImage = "";
            image.hidden = true;
            imageContainer.append(image);
            productImages.push(image);

            const indicator = document.createElement("span");
            indicator.hidden = true;
            indicatorContainer.append(indicator);
            imageIndicators.push(indicator);
        }
    };

    const closePanels = () => {
        openPanel = null;
        room.classList.remove('is-enquiry-open', 'is-panel-open');
        panelClose.hidden = true;
        if (selected >= 0) back.setAttribute('aria-label', 'Back to collection');
        drawer.classList.remove("is-open");
        drawer.setAttribute("aria-hidden", "true");
        drawer.inert = true;
        panels.forEach((panel) => { panel.hidden = true; });
        actionButtons.forEach((button) => {
            button.classList.remove("is-active");
            button.setAttribute("aria-expanded", "false");
        });
    };

    const dismissPanel = () => {
        const trigger = actionButtons.find(button => button.dataset.collectionsAction === openPanel);
        closePanels();
        trigger?.focus({ preventScroll: true });
    };
    panelClose.addEventListener('click', dismissPanel);
    room.addEventListener('click', event => {
        if (!openPanel || event.target.closest('.collections-product-drawer, [data-collections-action], .collections-panel-close, .room-return')) return;
        // The first click outside dismisses the panel without activating the product beneath it.
        event.preventDefault(); event.stopImmediatePropagation();
        dismissPanel();
    }, true);

    const togglePanel = (name) => {
        if (openPanel === name) return dismissPanel();
        openPanel = name;
        room.classList.add('is-panel-open');
        panelClose.hidden = false;
        panelClose.setAttribute('aria-label', `Close ${name === 'enquiry' ? 'enquiry' : 'details'}`);
        back.setAttribute('aria-label', 'Back to product');
        room.classList.toggle('is-enquiry-open', name === 'enquiry');
        drawer.classList.add("is-open");
        drawer.setAttribute("aria-hidden", "false");
        drawer.inert = false;
        panels.forEach((panel) => { panel.hidden = panel.dataset.collectionsPanel !== name; });
        actionButtons.forEach((button) => {
            const active = button.dataset.collectionsAction === name;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-expanded", String(active));
        });
    };

    const buildSizes = (product, selectedSize) => {
        const sizes = product.madeToOrder?.enabled ? [...product.sizes, "fit-help"] : product.sizes;
        const sizeLabel = (value) => value === "fit-help" ? "HELP ME CHOOSE" : `SIZE ${value} SELECTED`;
        sizeOptions.replaceChildren(...sizes.map((value) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = value === "fit-help" ? "HELP ME CHOOSE" : value;
            button.setAttribute("aria-label", value === "fit-help" ? "Help me choose a size" : `Select size ${value}`);
            button.setAttribute("aria-pressed", String(value === selectedSize));
            button.addEventListener("click", () => {
                sizeOptions.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
                sizeFeedback.textContent = sizeLabel(value);
                order.size(value);
                sound("confirm");
            });
            return button;
        }));
        sizeFeedback.textContent = selectedSize ? sizeLabel(selectedSize) : "CHOOSE YOUR SIZE";
    };

    const applyColourway = (value) => {
        const colourway = products[selected]?.colourways?.find(item => item.id === value);
        if (!colourway) return;
        colourSelect.value = value;
        colourway.images.slice(0, 2).forEach((asset, index) => {
            const photo = productImages[index]?.querySelector('img');
            if (photo) { photo.src = asset.src; photo.alt = asset.alt; }
        });
        setProductImage(imageIndex);
    };
    colourSelect.addEventListener('change', () => {
        order.colourway(colourSelect.value); applyColourway(colourSelect.value);
        if (imageIndex > 1) setProductImage(0);
        sound('confirm');
    });

    const fillProduct = (index) => {
        const product = products[index];
        type.textContent = product.type;
        title.textContent = product.title;
        const selectedSize = order.product(product, orderSettings);
        description.textContent = (product.details || []).join(' · ');
        imageCount = product.images?.length || placeholderTemplates.length;
        ensureImageSlots(imageCount);
        productImages.forEach((image, itemIndex) => {
            const asset = product.images?.[itemIndex];
            const content = asset ? document.createElement("img") : (placeholderTemplates[itemIndex] || placeholderTemplates.at(-1)).cloneNode(true);
            if (asset) {
                content.className = "collections-product-photo";
                content.src = asset.src;
                content.alt = asset.alt;
                content.decoding = "async";
                content.draggable = false;
            } else {
                content.querySelector("[data-collections-image-title]").textContent = product.title;
            }
            image.replaceChildren(content);
            image.classList.toggle('is-background', asset?.presentation === 'background');
            image.hidden = itemIndex >= imageCount;
        });
        imageIndicators.forEach((indicator, itemIndex) => { indicator.hidden = itemIndex >= imageCount; });
        imagePrevious.hidden = imageCount < 2;
        imageNext.hidden = imageCount < 2;
        buildSizes(product, selectedSize);
        setProductImage(0);
        colourPicker.hidden = !product.colourways?.length;
        colourSelect.replaceChildren(...(product.colourways || []).map(item => {
            const option = document.createElement('option'); option.value = item.id; option.textContent = item.label; return option;
        }));
        applyColourway(order.colourway());
    };

    const revealProduct = () => {
        fallback.inert = true;
        fillProduct(focused);
        closePanels();
        room.classList.add("is-product-open");
        page.classList.add("is-visible");
        page.setAttribute("aria-hidden", "false");
        page.inert = false;
        page.scrollTop = 0;
        back.setAttribute("aria-label", "Back to collection");
    };

    const hideProduct = () => {
        fallback.inert = false;
        imageSwipe = null;
        closePanels();
        room.classList.remove("is-product-open");
        room.classList.remove('is-image-background');
        page.classList.remove("is-visible");
        page.setAttribute("aria-hidden", "true");
        page.inert = true;
    };

    const selectProduct = (index) => {
        if (!products.length) return;
        focused = (index + products.length) % products.length;
        selected = focused;
        revealProduct();
        scene?.setFocus(focused, null);
        scene?.setSuspended(true);
    };

    const closeProduct = () => {
        selected = -1;
        hideProduct();
        scene?.setSuspended(false);
        scene?.clearSelected();
        back.setAttribute("aria-label", "Back");
    };

    const showFallback = () => {
        clearTimeout(showroomTimeout);
        showroomUnavailable = true;
        scene?.detach(); canvas.hidden = true;
        fallback.replaceChildren(...products.map((product, index) => {
            const card = document.createElement('button');
            card.type = 'button'; card.className = 'collections-fallback-card';
            card.setAttribute('aria-label', `View ${product.title}`);
            if (product.images?.[0]) {
                const image = document.createElement('img');
                image.src = product.images[0].src; image.alt = ''; image.draggable = false;
                card.append(image);
            }
            const label = document.createElement('span');
            label.textContent = product.id === 'preview-piece-01' ? 'VIEW FORGE' : `VIEW ${product.title}`;
            card.append(label); card.addEventListener('click', () => selectProduct(index));
            return card;
        }));
        fallback.hidden = false;
        stage.classList.add('is-ready'); stage.setAttribute('aria-busy', 'false');
        status.textContent = ''; sendReady();
    };

    const mount = async () => {
        loading ||= fetch('data/collections.json').then((response) => {
            if (!response.ok) throw new Error('Collections data unavailable');
            return response.json();
        });
        try {
            const data = await loading;
            if (!Array.isArray(data.products) || !data.products.length) throw new Error('No collection products available');
            products = data.products;
            orderSettings = data.madeToOrder || {};
            if (!room.classList.contains('is-open')) return;
            if (showroomUnavailable) {
                showFallback();
                if (selected < 0 && new URLSearchParams(window.location.search).get('payment-test') === 'forge') selectProduct(0);
                return;
            }
            clearTimeout(showroomTimeout);
            showroomTimeout = setTimeout(showFallback, 12000);
            const module = await import('./collections-scene.js');
            if (!room.classList.contains('is-open') || showroomUnavailable) return;
            scene = module.mountCollectionsScene(canvas, products, {
                onLoaded(index, failed) {
                    if (failed) showFallback();
                },
                onUnavailable: showFallback,
                onReady() {
                    clearTimeout(showroomTimeout);
                    stage.classList.add("is-ready");
                    stage.setAttribute("aria-busy", "false");
                    status.textContent = "";
                    sendReady();
                },
                onHover(index) {
                    const nextHover = Number.isInteger(index) ? index : -1;
                    if (nextHover >= 0 && nextHover !== hovered) sound("select");
                    hovered = nextHover;
                },
                onActivate(index) {
                    if (!Number.isInteger(index)) return;
                    sound("confirm");
                    selectProduct(index);
                }
            });
            scene.setFocus(focused, null);
            if (selected < 0 && new URLSearchParams(window.location.search).get("payment-test") === "forge") selectProduct(0);
        } catch (error) {
            clearTimeout(showroomTimeout);
            console.warn('Collections showroom unavailable:', error);
            if (products.length) {
                showFallback();
                if (selected < 0 && new URLSearchParams(window.location.search).get('payment-test') === 'forge') selectProduct(0);
                return;
            }
            status.textContent = "COLLECTIONS COULD NOT LOAD. PLEASE TRY AGAIN.";
            loading = null;
            stage.setAttribute("aria-busy", "false");
            sendReady();
        }
    };

    const stepImage = (direction) => {
        if (selected < 0 || openPanel || imageCount < 2) return;
        setProductImage(imageIndex + direction);
    };
    imagePrevious.addEventListener("click", () => stepImage(-1));
    imageNext.addEventListener("click", () => stepImage(1));
    imageContainer.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || selected < 0 || openPanel || imageCount < 2) return;
        imageSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
        imageContainer.setPointerCapture(event.pointerId);
    });
    imageContainer.addEventListener("pointerup", (event) => {
        const gesture = imageSwipe;
        imageSwipe = null;
        if (!gesture || gesture.id !== event.pointerId || selected < 0 || openPanel) return;
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
        stepImage(dx < 0 ? 1 : -1);
    });
    imageContainer.addEventListener("pointercancel", () => { imageSwipe = null; });
    imageContainer.addEventListener("lostpointercapture", () => { imageSwipe = null; });
    actionButtons.forEach((button) => button.addEventListener("click", () => {
        const name = button.dataset.collectionsAction;
        togglePanel(name);
        if (openPanel === "enquiry") {
            drawer.scrollTop = 0;
            order.focus();
        }
    }));
    back.addEventListener("click", (event) => {
        if (selected < 0) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (openPanel) dismissPanel();
        else {
            closeProduct();
            back.focus();
        }
    }, true);

    room.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            if (selected < 0 || openPanel || imageCount < 2 || event.target.closest("input, select, textarea")) return;
            event.preventDefault();
            stepImage(event.key === "ArrowLeft" ? -1 : 1);
        } else if (event.key === "Escape") {
            if (openPanel) {
                event.stopPropagation();
                dismissPanel();
            } else if (selected >= 0) {
                event.stopPropagation();
                closeProduct();
                back.focus({ preventScroll: true });
            }
        }
    });

    window.addEventListener("pog:collections-open-product", (event) => {
        if (!Number.isInteger(event.detail?.index)) return;
        selectProduct(event.detail.index);
    });

    window.addEventListener("pog:room-opened", (event) => {
        if (event.detail?.roomId !== ROOM_ID) return;
        readySent = false;
        sendReady();
        mount();
    });
    window.addEventListener("pog:room-closed", (event) => {
        if (event.detail?.roomId !== ROOM_ID) return;
        clearTimeout(showroomTimeout);
        scene?.detach();
        closeProduct();
    });
}
