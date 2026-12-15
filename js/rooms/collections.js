import { productPath } from "../core/product-pages.js?v=20261210-product-pages";
import { writeLocation } from "../core/location.js?v=20261210-product-pages";
import { initMadeToOrder } from "./made-to-order.js?v=20261213-vest-guide";
import { collectionEntries } from './collection-entries.js';

const ROOM_ID = "collections-room";
const sound = (name) => window.dispatchEvent(new CustomEvent("pog:menu-sound", { detail: { name } }));

export function initCollections() {
    const room = document.getElementById(ROOM_ID);
    const stage = document.getElementById("collections-stage");
    const canvas = document.getElementById("collections-canvas");
    const status = document.getElementById("collections-status");
    const page = document.getElementById("collections-product-sheet");
    const back = room?.querySelector(".room-return");
    const backgroundVideo = room?.querySelector(".collections-background-video");
    let roomActive = false;
    let cardsReady = false;
    let showroomVisible = false;
    const syncBackgroundVideo = () => {
        if (!backgroundVideo) return;
        if (roomActive && cardsReady && showroomVisible && !document.hidden && !room.classList.contains("is-product-open")) {
            if (!backgroundVideo.getAttribute("src")) backgroundVideo.src = backgroundVideo.dataset.src;
            backgroundVideo.play().catch(() => {});
        } else backgroundVideo.pause();
    };
    document.addEventListener("visibilitychange", syncBackgroundVideo);
    backgroundVideo?.addEventListener('playing', () => backgroundVideo.classList.add('is-playing'));
    backgroundVideo?.addEventListener('error', () => backgroundVideo.classList.remove('is-playing'));
    const imagePrevious = page?.querySelector(".collections-image-previous");
    const imageNext = page?.querySelector(".collections-image-next");
    if (!room || !stage || !canvas || !status || !page || !back || !imagePrevious || !imageNext) return;

    const type = document.getElementById("collections-product-type");
    const title = document.getElementById("collections-product-title");
    const price = document.getElementById("collections-product-price");
    const description = document.getElementById("collections-product-description");
    const galleryColourway = document.getElementById('collections-gallery-colourway');
    const galleryColourwayLabel = page.querySelector('.collections-gallery-colourway-label');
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
    const modelGroups = document.createElement('div');
    modelGroups.className = 'collections-model-groups';
    stage.append(modelGroups);
    let orderSettings = {};
    let products = [];
    let entries = [];
    let scene;
    let loading;
    let navigation = 0;
    let showroomUnavailable = false;
    let sceneLoading;
    let focused = 0;
    let selected = -1;
    let hovered = -1;
    let imageIndex = 0;
    let imageCount = productImages.length;
    let openPanel = null;
    let readySent = false;
    let imageSwipe = null;

    const resetEditorialFrame = photo => {
        ['position', 'left', 'top', 'width', 'height', 'object-position'].forEach(property => photo.style.removeProperty(property));
    };
    const setFocalPoint = (photo, asset) => {
        if (asset?.framing === 'editorial' && asset.focalPoint) {
            photo.dataset.focalX = asset.focalPoint.x;
            photo.dataset.focalY = asset.focalPoint.y;
        } else {
            delete photo.dataset.focalX;
            delete photo.dataset.focalY;
            resetEditorialFrame(photo);
        }
    };
    const frameEditorial = () => {
        const photo = productImages[imageIndex]?.querySelector('img[data-focal-x]');
        if (!photo?.naturalWidth) return;
        if (getComputedStyle(photo).objectFit !== 'cover') {
            resetEditorialFrame(photo);
            photo.style.objectPosition = 'center';
            return;
        }
        const frame = photo.parentElement.getBoundingClientRect();
        const {width, height} = frame;
        if (!width || !height) return;
        const x = width / 2;
        const y = Math.max(0, Math.min(height, (back.getBoundingClientRect().bottom + title.getBoundingClientRect().top) / 2 - frame.top));
        const focalX = Number(photo.dataset.focalX), focalY = Number(photo.dataset.focalY);
        // Use the smallest uniform scale that covers the screen while anchoring
        // the garment halfway between the header and product title, without gaps.
        const scale = Math.max(
            width / photo.naturalWidth, height / photo.naturalHeight,
            x / (focalX * photo.naturalWidth), (width - x) / ((1 - focalX) * photo.naturalWidth),
            y / (focalY * photo.naturalHeight), (height - y) / ((1 - focalY) * photo.naturalHeight)
        );
        Object.assign(photo.style, {
            position: 'absolute', width: `${photo.naturalWidth * scale}px`, height: `${photo.naturalHeight * scale}px`,
            left: `${x - focalX * photo.naturalWidth * scale}px`, top: `${y - focalY * photo.naturalHeight * scale}px`,
            objectPosition: 'center'
        });
    };
    const edgeFrameKeys = new WeakMap();
    const frameEdgeExtension = () => {
        const image = productImages[imageIndex];
        const extension = image?.querySelector('.collections-product-edge-extension');
        const photo = image?.querySelector('img');
        if (!extension) return;
        extension.hidden = true;
        if (!window.matchMedia('(min-width:761px)').matches || !photo?.complete || !photo.naturalWidth) return;
        const {width, height} = image.getBoundingClientRect();
        if (!width || !height) return;
        const key = `${photo.currentSrc}:${width}:${height}`;
        if (key === edgeFrameKeys.get(extension)) { extension.hidden = false; return; }
        const context = extension.getContext('2d');
        if (!context) return;
        // Stretch only the outermost pixel columns into the side gutters.
        // The original photograph stays whole, centred and undistorted above it.
        extension.width = Math.ceil(width);
        extension.height = Math.ceil(height);
        const scale = Math.min(width / photo.naturalWidth, height / photo.naturalHeight);
        const drawnWidth = photo.naturalWidth * scale;
        const drawnHeight = photo.naturalHeight * scale;
        const left = (width - drawnWidth) / 2, top = (height - drawnHeight) / 2;
        if (left > 0) {
            context.drawImage(photo, 0, 0, 1, photo.naturalHeight, 0, top, left + 1, drawnHeight);
            context.drawImage(photo, photo.naturalWidth - 1, 0, 1, photo.naturalHeight,
                left + drawnWidth - 1, top, left + 1, drawnHeight);
        }
        edgeFrameKeys.set(extension, key);
        extension.hidden = false;
    };
    const frameGallery = () => { frameEditorial(); frameEdgeExtension(); };
    new ResizeObserver(frameGallery).observe(imageContainer);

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
        frameGallery();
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
    room.addEventListener('click', event => {
        if (!openPanel || event.target.closest('.collections-product-drawer, [data-collections-action], .room-return')) return;
        // The first click outside dismisses the panel without activating the product beneath it.
        event.preventDefault(); event.stopImmediatePropagation();
        dismissPanel();
    }, true);

    const togglePanel = (name) => {
        if (openPanel === name) return dismissPanel();
        openPanel = name;
        room.classList.add('is-panel-open');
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

    const productSlug = product => product.id === "preview-piece-01" ? "forge-denim-jacket" : product.id;
    const publishProduct = () => {
        if (selected >= 0) writeLocation(["collections", productSlug(products[selected]), order.colourway()]);
    };
    const applyColourway = (value) => {
        const colourway = products[selected]?.colourways?.find(item => item.id === value);
        if (!colourway) return;
        galleryColourway.value = value;
        galleryColourwayLabel.textContent = colourway.label.toUpperCase();
        publishProduct();
        colourway.images.forEach((asset, index) => {
            const photo = productImages[index]?.querySelector('img');
            if (photo) { setFocalPoint(photo, asset); photo.src = asset.src; photo.alt = asset.alt; }
        });
        setProductImage(imageIndex > 1 ? 0 : imageIndex);
    };
    const fillProduct = (index, colourway) => {
        const product = products[index];
        type.textContent = product.type;
        title.textContent = product.title;
        const selectedSize = order.product(product, orderSettings);
        if (colourway) order.colourway(colourway);
        galleryColourway.replaceChildren(...(product.colourways || []).map(item => {
            const option = document.createElement('option');
            option.value = item.id; option.textContent = item.label.toUpperCase(); return option;
        }));
        galleryColourway.parentElement.hidden = !product.colourways?.length;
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
                setFocalPoint(content, asset);
                content.addEventListener('load', frameGallery);
                content.addEventListener('error', frameGallery);
            } else {
                content.querySelector("[data-collections-image-title]").textContent = product.title;
            }
            image.replaceChildren(content);
            if (asset?.presentation === 'background') {
                const extension = document.createElement('canvas');
                extension.className = 'collections-product-edge-extension';
                extension.setAttribute('aria-hidden', 'true');
                extension.hidden = true;
                image.prepend(extension);
            }
            image.classList.toggle('is-background', asset?.presentation === 'background');
            image.classList.toggle('is-editorial', asset?.framing === 'editorial');
            image.hidden = itemIndex >= imageCount;
        });
        imageIndicators.forEach((indicator, itemIndex) => { indicator.hidden = itemIndex >= imageCount; });
        imagePrevious.hidden = imageCount < 2;
        imageNext.hidden = imageCount < 2;
        buildSizes(product, selectedSize);
        setProductImage(0);
        applyColourway(order.colourway());
    };

    const revealProduct = (colourway) => {
        modelGroups.inert = true;
        fillProduct(focused, colourway);
        closePanels();
        room.classList.add("is-product-open");
        syncBackgroundVideo();
        page.classList.add("is-visible");
        page.setAttribute("aria-hidden", "false");
        page.inert = false;
        page.scrollTop = 0;
        back.setAttribute("aria-label", "Back to collection");
    };

    const hideProduct = () => {
        modelGroups.inert = false;
        imageSwipe = null;
        closePanels();
        room.classList.remove("is-product-open");
        syncBackgroundVideo();
        room.classList.remove('is-image-background');
        page.classList.remove("is-visible");
        page.setAttribute("aria-hidden", "true");
        page.inert = true;
    };

    const selectProduct = (index, colourway) => {
        if (!products.length) return;
        focused = (index + products.length) % products.length;
        selected = focused;
        revealProduct(colourway);
        publishProduct();
        const entryIndex = entries.findIndex(entry => entry.productIndex === focused && entry.colourway.id === order.colourway());
        scene?.setFocus(Math.max(0,entryIndex), null);
        scene?.setSuspended(true);
    };

    const closeProduct = () => {
        writeLocation(["collections"]);
        selected = -1;
        hideProduct();
        scene?.setSuspended(false);
        scene?.clearSelected();
        if (cardsReady) enhanceShowroom();
        back.setAttribute("aria-label", "Back");
    };

    const buildModelGroups = (container) => {
        container.replaceChildren(...products.map((product, productIndex) => {
            const group = document.createElement('section');
            group.className = 'collections-model-group';
            group.setAttribute('aria-label', `${product.title} colourways`);
            const heading = document.createElement('h2');
            heading.textContent = product.title;
            const cards = document.createElement('div');
            cards.className = 'collections-model-cards';
            entries.forEach((entry, entryIndex) => {
                if (entry.productIndex !== productIndex) return;
                const card = document.createElement('a');
                card.setAttribute('role', 'button'); card.className = 'collections-model-card';
                card.href = `${productPath(productSlug(product))}?colourway=${encodeURIComponent(entry.colourway.id)}`;
                card.dataset.touchFeedback = 'off';
                card.dataset.collectionProduct = product.id;
                card.dataset.colourway = entry.colourway.id;
                card.dataset.collectionEntry = String(entryIndex);
                card.setAttribute('aria-label', `View ${product.title}${entry.colourway.id === product.defaultColourway ? '' : ` in ${entry.colourway.label}`}`);
                card.setAttribute('aria-description', `${entry.colourway.label} colourway`);
                const frame = document.createElement('span');
                frame.className = 'collections-model-frame';
                const image = document.createElement('img');
                image.src = entry.colourway.showroom?.still || `src/collections/showroom/${product.id}-${entry.colourway.id}.webp`;
                image.width = image.height = 768;
                image.alt = ''; image.draggable = false;
                image.decoding = 'async'; image.fetchPriority = 'high';
                const picture = document.createElement('picture');
                const mobileSource = document.createElement('source');
                mobileSource.media = '(max-width:760px)';
                mobileSource.srcset = image.src.replace(/\.webp$/, '-mobile.webp');
                picture.append(mobileSource,image);
                frame.append(picture);
                const label = document.createElement('span');
                label.className = 'collections-model-colour';
                label.textContent = entry.colourway.label.toUpperCase();
                card.append(frame,label);
                const activate = () => { sound('confirm'); selectProduct(productIndex,entry.colourway.id); };
                let touchStart = null, lastTouchActivation = -Infinity;
                card.addEventListener('pointerdown', event => {
                    if (event.pointerType === 'touch' && event.isPrimary) touchStart = {id:event.pointerId,x:event.clientX,y:event.clientY};
                });
                card.addEventListener('pointercancel', () => { touchStart = null; });
                card.addEventListener('pointerup', event => {
                    const start = touchStart; touchStart = null;
                    if (!start || event.pointerType !== 'touch' || event.pointerId !== start.id ||
                        Math.hypot(event.clientX-start.x,event.clientY-start.y)>10) return;
                    event.preventDefault();
                    lastTouchActivation = performance.now();
                    activate();
                });
                card.addEventListener('keydown', event => {
                    if (event.key === ' ') { event.preventDefault(); activate(); }
                });
                card.addEventListener('click', event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    // A compatibility click can follow the touch release; open only once.
                    if (event.detail > 0 && performance.now()-lastTouchActivation < 700) return;
                    activate();
                });
                card.addEventListener('pointerenter', event => {
                    if (event.pointerType === 'touch' || !matchMedia('(hover: hover)').matches) return;
                    scene?.setFocus(entryIndex,null);
                    scene?.setHovered(entryIndex);
                    sound('select');
                });
                card.addEventListener('pointerleave', () => scene?.setHovered(null));
                card.addEventListener('focus', () => {
                    if (!card.matches(':focus-visible')) return;
                    scene?.setFocus(entryIndex,null);
                    scene?.setHovered(entryIndex);
                });
                card.addEventListener('blur', () => scene?.setHovered(null));
                cards.append(card);
            });
            group.append(heading,cards);return group;
        }));
    };

    const showFallback = () => {
        showroomUnavailable = true;
        scene?.detach(); canvas.hidden = true;
        modelGroups.querySelectorAll('.is-live').forEach(frame => frame.classList.remove('is-live'));
    };

    // Start enhancement only after the lightweight room has been painted and is usable.
    const enhanceShowroom = async () => {
        if (!roomActive || !showroomVisible || selected >= 0 || !cardsReady || showroomUnavailable || sceneLoading) return;
        if (scene) { scene.setSuspended(false); return; }
        sceneLoading = true;
        try {
            const module = await import('./collections-scene.js?v=20261206-still-first');
            if (!roomActive || !showroomVisible || selected >= 0) return;
            scene = module.mountCollectionsScene(canvas, products, {
                getItemFrames() {
                    const hostBox = canvas.getBoundingClientRect();
                    return [...modelGroups.querySelectorAll('.collections-model-frame')].map(node => {
                        const box = node.getBoundingClientRect();
                        return {x:box.x-hostBox.x,y:box.y-hostBox.y,width:box.width,height:box.height};
                    });
                },
                onLoaded(index, failed) {
                    if (!failed) modelGroups.querySelectorAll('.collections-model-frame')[index]?.classList.add('is-live');
                },
                onUnavailable: showFallback,
                onHover(index) {
                    const nextHover = Number.isInteger(index) ? index : -1;
                    if (nextHover >= 0 && nextHover !== hovered) sound('select');
                    hovered = nextHover;
                },
                onActivate(index) {
                    const entry = entries[index];
                    if (entry) { sound('confirm'); selectProduct(entry.productIndex,entry.colourway.id); }
                }
            });
            scene.setFocus(focused, null);
            scene.setSuspended(selected >= 0);
        } catch (error) {
            console.warn('Collections 3D unavailable; keeping showroom stills:', error);
            showFallback();
        } finally { sceneLoading = false; }
    };

    const mount = async (route) => {
        const request = ++navigation;
        loading ||= fetch('data/collections.json?v=20261213-vest-guide').then((response) => {
            if (!response.ok) throw new Error('Collections data unavailable');
            return response.json();
        });
        try {
            const data = await loading;
            if (request !== navigation || !room.classList.contains("is-open")) return;
            if (!Array.isArray(data.products) || !data.products.length) throw new Error('No collection products available');
            products = data.products;
            entries = collectionEntries(products);
            scene?.detach();
            scene = null;
            canvas.hidden = showroomUnavailable;
            buildModelGroups(modelGroups);
            orderSettings = data.madeToOrder || {};
            if (!room.classList.contains('is-open')) return;
            if (route) {
                if (route[1]) {
                    const index = products.findIndex(product => productSlug(product) === route[1]);
                    if (index >= 0) selectProduct(index, route[2]);
                    else closeProduct();
                } else closeProduct();
            }
            stage.classList.add('is-ready');
            stage.setAttribute('aria-busy', 'false');
            status.textContent = '';
            if (selected >= 0) sendReady();
            const images = [...modelGroups.querySelectorAll('img')];
            await Promise.all(images.map(image => image.decode().catch(() => {})));
            if (request !== navigation || !roomActive) return;
            cardsReady = true;
            stage.dataset.cardsReady = 'true';
            sendReady();
            const veil = document.getElementById('room-transition');
            if (veil?.classList.contains('is-active')) await new Promise(resolve => {
                const observer = new MutationObserver(() => {
                    if (!veil.classList.contains('is-active')) { observer.disconnect(); resolve(); }
                });
                observer.observe(veil, {attributes:true, attributeFilter:['class']});
            });
            if (veil) await Promise.all(veil.getAnimations().map(animation => animation.finished.catch(() => {})));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            if (request !== navigation || !roomActive) return;
            showroomVisible = true;
            syncBackgroundVideo();
            enhanceShowroom();
            if (!route && selected < 0 && new URLSearchParams(window.location.search).get('payment-test') === 'forge') selectProduct(0);
        } catch (error) {
            console.warn('Collections showroom unavailable:', error);
            if (products.length) {
                showFallback();
                if (!route && selected < 0 && new URLSearchParams(window.location.search).get('payment-test') === 'forge') selectProduct(0);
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
    galleryColourway.addEventListener('change', () => {
        order.colourway(galleryColourway.value);
        applyColourway(galleryColourway.value);
    });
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
        selectProduct(event.detail.index,event.detail.colourway);
    });

    window.addEventListener("pog:room-opened", (event) => {
        if (event.detail?.roomId !== ROOM_ID) return;
        roomActive = true;
        cardsReady = false;
        showroomVisible = false;
        delete stage.dataset.cardsReady;
        syncBackgroundVideo();
        readySent = false;
        mount(event.detail.route);
    });
    window.addEventListener("pog:room-closing", (event) => {
        if (event.detail?.roomId !== ROOM_ID) return;
        roomActive = false;
        showroomVisible = false;
        syncBackgroundVideo();
        scene?.detach();
        scene = null;
        closeProduct();
    });
}
