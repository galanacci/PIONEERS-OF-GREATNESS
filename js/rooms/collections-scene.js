import * as THREE from "../vendor/three/three.module.js";
import { GLTFLoader } from "../vendor/three/GLTFLoader.js";
import { collectionEntries } from './collection-entries.js';

let retainedShowroom;
const FRONT_SWIVEL_LIMIT = 0.16;

export function mountCollectionsScene(host, products, hooks) {
    retainedShowroom ||= new CollectionsScene(products);
    retainedShowroom.attach(host, hooks);
    return retainedShowroom;
}

class CollectionsScene {
    constructor(products) {
        this.products = products;
        this.entries = collectionEntries(products);
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
        this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(max-width:760px)').matches ? 1.25 : 1.5));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.18;
        this.renderer.domElement.className = "collections-renderer";
        this.renderer.domElement.style.touchAction = "none";
        this.renderer.domElement.setAttribute("aria-hidden", "true");
        this.loader = new GLTFLoader();
        this.geometryLoads = new Map();
        this.materialLoads = new Map();
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.target = new THREE.Vector3();
        this.mobile = matchMedia("(max-width: 760px)");
        this.items = [];
        this.focused = 0;
        this.selected = null;
        this.hovered = null;
        this.elapsed = 0;
        this.frame = 0;
        this.last = 0;
        this.pointerDown = null;

        this.scene.add(new THREE.HemisphereLight(0xffffff, 0x111117, 2.8));
        const key = new THREE.DirectionalLight(0xffffff, 3.1);
        key.position.set(-4, 6, 8);
        this.scene.add(key);
        const rim = new THREE.DirectionalLight(0x8e70c9, 1.15);
        rim.position.set(5, 1, -4);
        this.scene.add(rim);

        this.entries.forEach((entry, index) => this.createItem(entry, index));
        this.inFlight = 0;
        this.tick = this.tick.bind(this);
        this.onPointerMove = this.onPointerMove.bind(this);
        this.onPointerDown = this.onPointerDown.bind(this);
        this.onPointerUp = this.onPointerUp.bind(this);
        this.onPointerLeave = this.onPointerLeave.bind(this);
        this.onVisibility = () => { if (document.hidden) this.stop(); else { this.pump(); this.start(); } };
        this.onContextLost = (event) => {
            event.preventDefault(); this.stop(); this.hooks?.onUnavailable?.();
        };
    }

    createItem(entry, index) {
        const {product} = entry;
        const group = new THREE.Group();
        group.userData.collectionIndex = index;
        const orientation = new THREE.Group();
        group.add(orientation);
        this.scene.add(group);
        const item = {
            ...entry, group, orientation, materials: [], loaded: false,
            // Independent timing, with the same fixed swivel angle for every piece.
            phase: Math.random() * Math.PI * 2, swivelSpeed: 0.45 + Math.random() * 0.4, baseYaw: 0,
            floatPhase: Math.random() * Math.PI * 2, floatSpeed: 0.65 + Math.random() * 0.3
        };
        this.items.push(item);
        orientation.rotation.y = item.baseYaw;
    }

    pump() {
        if (!this.host || this.suspended || document.hidden) return;
        while (this.inFlight < 2) {
            const pending = this.items.filter(item => !item.requested);
            const visible = item => {
                const frame = this.itemFrames?.[this.items.indexOf(item)];
                return frame && frame.y < this.height && frame.y + frame.height > 0 && frame.x < this.width && frame.x + frame.width > 0;
            };
            pending.sort((a,b) => Number(visible(b)) - Number(visible(a)) || Number(b.colourIndex === 0) - Number(a.colourIndex === 0));
            const item = pending.find(item => this.items.indexOf(item) === this.hovered) || pending[0];
            if (!item) break;
            item.requested = true;
            this.inFlight++;
            this.loadProduct(item);
        }
    }

    cachedLoad(cache, url, read) {
        if (!cache.has(url)) cache.set(url, read().catch(error => { cache.delete(url); throw error; }));
        return cache.get(url);
    }

    async loadModel(item) {
        const assets = item.colourway.showroom;
        if (!assets) return this.loader.loadAsync(item.model);
        const [base, materials] = await Promise.all([
            this.cachedLoad(this.geometryLoads, assets.geometry, async () => {
                const gltf = await this.loader.loadAsync(assets.geometry);
                gltf.scene.traverse(node => {
                    if (!node.isMesh) return;
                    node.userData.showroomMaterialSlots = [].concat(node.material).map(material => {
                        const slot = gltf.parser.associations.get(material)?.materials;
                        if (!Number.isInteger(slot)) throw new Error('Unmapped showroom material');
                        return slot;
                    });
                });
                return gltf.scene;
            }),
            this.cachedLoad(this.materialLoads, assets.materials, async () => {
                const gltf = await this.loader.loadAsync(assets.materials);
                return gltf.parser.getDependencies('material');
            })
        ]);
        // clone shares immutable BufferGeometry; each colourway keeps its own materials.
        const scene = base.clone(true);
        scene.traverse(node => {
            if (!node.isMesh) return;
            const assigned = node.userData.showroomMaterialSlots.map(index => materials[index]);
            if (assigned.some(material => !material)) throw new Error('Missing showroom material');
            node.material = Array.isArray(node.material) ? assigned : assigned[0];
        });
        return {scene};
    }

    async loadProduct(item) {
        const {product, orientation} = item;
        try {
            const {scene} = await this.loadModel(item);
            scene.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(scene);
            const size = box.getSize(new THREE.Vector3());
            const centre = box.getCenter(new THREE.Vector3());
            const longest = Math.max(size.x, size.y, size.z);
            if (!Number.isFinite(longest) || longest <= 0) return this.fail(item);
            scene.position.sub(centre);
            const normalised = new THREE.Group();
            normalised.add(scene);
            const framing = product.modelFraming;
            const relativeScale = Number.isFinite(framing?.scale) && framing.scale > 0 ? framing.scale : 1;
            normalised.scale.setScalar((2.35 / longest) * relativeScale);
            if (framing?.anchor === 'top') {
                normalised.position.y = (box.max.y - centre.y) * (2.35 / longest) * (1 - relativeScale);
            }
            orientation.add(normalised);
            const unique = new Set();
            scene.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = false;
                    node.receiveShadow = false;
                }
                for (const material of [].concat(node.material || [])) {
                    if (unique.has(material)) continue;
                    unique.add(material);
                    if (material.color) item.materials.push({ material, colour: material.color.clone() });
                }
            });
            item.loaded = true;
            item.liveStart = this.elapsed;
            this.inFlight--;
            this.pump();
            this.start();
        } catch (error) { this.fail(item); }
    }

    fail(item) {
        item.failed = true;
        this.inFlight--;
        this.hooks?.onLoaded(this.items.indexOf(item), true);
        this.pump();
    }

    attach(host, hooks) {
        this.detach();
        this.host = host;
        this.hooks = hooks;
        host.prepend(this.renderer.domElement);
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(host);
        const canvas = this.renderer.domElement;
        canvas.addEventListener("pointermove", this.onPointerMove);
        canvas.addEventListener("pointerdown", this.onPointerDown);
        canvas.addEventListener("pointerup", this.onPointerUp);
        canvas.addEventListener("pointercancel", this.onPointerLeave);
        canvas.addEventListener("pointerleave", this.onPointerLeave);
        canvas.addEventListener('webglcontextlost', this.onContextLost);
        document.addEventListener("visibilitychange", this.onVisibility);
        this.resize();
        this.items.forEach(item => {
            item.displayed = false;
            item.liveStart = this.elapsed;
            item.orientation.rotation.y = item.baseYaw;
        });
        this.pump();
        this.start();
    }

    detach() {
        this.stop();
        this.observer?.disconnect();
        document.removeEventListener("visibilitychange", this.onVisibility);
        const canvas = this.renderer.domElement;
        canvas.removeEventListener("pointermove", this.onPointerMove);
        canvas.removeEventListener("pointerdown", this.onPointerDown);
        canvas.removeEventListener("pointerup", this.onPointerUp);
        canvas.removeEventListener("pointercancel", this.onPointerLeave);
        canvas.removeEventListener("pointerleave", this.onPointerLeave);
        canvas.removeEventListener('webglcontextlost', this.onContextLost);
        canvas.remove();
        this.host = null;
        this.hooks = null;
    }

    resize() {
        if (!this.host) return;
        const { width, height } = this.host.getBoundingClientRect();
        if (width < 1 || height < 1) return;
        this.width = width;
        this.height = height;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.itemFrames = this.hooks?.getItemFrames?.();
        this.start();
    }

    setFocus(index, selected = this.selected) {
        this.focused = (index + this.items.length) % this.items.length;
        this.selected = selected;
        if (this.mobile.matches && selected !== null) this.items[this.focused]?.group.position.setX(0);
        this.start();
    }

    setSelected(index) {
        this.setFocus(index, index);
    }

    setHovered(index) {
        this.hovered = Number.isInteger(index) ? index : null;
        this.pump();
        this.start();
    }

    clearSelected() {
        this.selected = null;
        this.start();
    }

    setSuspended(value) {
        this.suspended = value;
        if (value) this.stop(); else { this.pump(); this.start(); }
    }

    start() {
        if (this.suspended || this.frame || !this.host?.isConnected || document.hidden) return;
        this.last = performance.now();
        this.frame = requestAnimationFrame(this.tick);
    }

    stop() {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
    }

    tick(now) {
        this.frame = 0;
        if (this.suspended || !this.host?.isConnected || document.hidden) return;
        const dt = Math.min((now - this.last) / 1000, 0.05);
        this.last = now;
        this.elapsed += dt;
        const mobile = this.mobile.matches;
        const cameraZ = mobile ? 7.6 : 10.6;
        this.camera.position.set(0, 0, cameraZ);
        this.camera.lookAt(0, 0, 0);

        const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * cameraZ;
        const visibleWidth = visibleHeight * this.camera.aspect;
        this.items.forEach((item, index) => {
            const active = index === this.selected;
            item.group.visible = this.selected === null || active;
            if (!item.group.visible) return;
            // Match the accessible DOM cards, so labels and hit targets stay with
            // their models through resize, including the two-column phone layout.
            const columns = mobile ? 2 : 4;
            const groupHeight = Math.max(1,(this.height - 184) / this.products.length);
            const rows = Math.ceil((item.product.colourways?.length || 1) / columns);
            const cellHeight = (groupHeight - 28) / rows;
            const frame = this.itemFrames?.[index] || {
                x: 18 + (item.colourIndex % columns) * (this.width - 36) / columns,
                y: 112 + item.productIndex * groupHeight + Math.floor(item.colourIndex / columns) * cellHeight,
                width: (this.width - 36) / columns, height: Math.max(1,cellHeight - 24)
            };
            let x = ((frame.x + frame.width / 2) / this.width - .5) * visibleWidth;
            let layoutY = (.5 - (frame.y + frame.height / 2) / this.height) * visibleHeight;
            const cardScale = Math.min(frame.width / this.width * visibleWidth * .88, frame.height / this.height * visibleHeight * .92) / 2.35;
            if (active) {
                const visibleHalfWidth = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * cameraZ * this.camera.aspect;
                const panelRatio = Math.min(window.innerWidth * 0.34, 440) / window.innerWidth;
                x = mobile ? 0 : -visibleHalfWidth * panelRatio;
                layoutY = mobile ? 1.58 : 0.04;
            }
            // Independent gentle bobbing, scaled with each card so it stays in frame.
            const motionWeight = item.loaded ? Math.min(1, Math.max(0, this.elapsed - item.liveStart)) : 0;
            const floatY = active ? 0 : Math.sin(this.elapsed * item.floatSpeed + item.floatPhase) * cardScale * .085 * motionWeight;
            const y = layoutY + floatY;
            const z = active ? 0.5 : 0;
            this.target.set(x, y, z);
            if (!item.displayed) item.group.position.copy(this.target);
            else item.group.position.lerp(this.target, 1 - Math.exp(-dt * 5.5));
            const baseScale = active
                ? (mobile ? 0.55 : 1.55)
                : cardScale;
            const scale = baseScale * (mobile ? 1.05 : 1) * (!active && index === this.hovered ? 1.15 : 1);
            if (!item.displayed) item.group.scale.setScalar(scale);
            else item.group.scale.lerp(this.target.setScalar(scale), 1 - Math.exp(-dt * 5.5));
            if (!active && this.pointerDown?.index !== index) {
                const swivel = item.baseYaw + Math.sin(this.elapsed * item.swivelSpeed + item.phase) * 0.12 * motionWeight;
                item.orientation.rotation.y = THREE.MathUtils.lerp(
                    item.orientation.rotation.y, swivel, 1 - Math.exp(-dt * 3)
                );
            }
            item.orientation.rotation.y = THREE.MathUtils.clamp(
                item.orientation.rotation.y, -FRONT_SWIVEL_LIMIT, FRONT_SWIVEL_LIMIT
            );
            const dim = this.selected !== null && !active ? 0.16 : 1;
            if (item.dim !== dim) {
                item.materials.forEach(({ material, colour }) => material.color.copy(colour).multiplyScalar(dim));
                item.dim = dim;
            }
        });

        this.renderer.render(this.scene, this.camera);
        this.items.forEach((item, index) => {
            if (item.loaded && !item.displayed) {
                item.displayed = true;
                this.hooks?.onLoaded(index, false);
            }
        });
        this.frame = requestAnimationFrame(this.tick);
    }

    pick(clientX, clientY) {
        if (!this.host) return null;
        const rect = this.host.getBoundingClientRect();
        this.pointer.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.items.filter((item) => item.group.visible).map((item) => item.group), true);
        for (const hit of hits) {
            let node = hit.object;
            while (node) {
                if (Number.isInteger(node.userData.collectionIndex)) return node.userData.collectionIndex;
                node = node.parent;
            }
        }
        return null;
    }

    onPointerMove(event) {
        if (this.pointerDown && this.pointerDown.index !== null && event.pointerId === this.pointerDown.id) {
            const dx = event.clientX - this.pointerDown.x;
            if (Math.abs(event.clientX - this.pointerDown.startX) > 3) this.pointerDown.moved = true;
            const orientation = this.items[this.pointerDown.index].orientation;
            orientation.rotation.y = THREE.MathUtils.clamp(
                orientation.rotation.y + dx * 0.016, -FRONT_SWIVEL_LIMIT, FRONT_SWIVEL_LIMIT
            );
            this.pointerDown.x = event.clientX;
            this.start();
            return;
        }
        const next = this.pick(event.clientX, event.clientY);
        if (next !== this.hovered) {
            this.hovered = next;
            this.renderer.domElement.style.cursor = next === null ? "default" : "pointer";
            this.hooks?.onHover(next);
            this.start();
        }
    }

    onPointerDown(event) {
        this.pointerDown = {
            id: event.pointerId, x: event.clientX, startX: event.clientX, y: event.clientY, moved: false,
            index: this.selected ?? this.pick(event.clientX, event.clientY)
        };
        this.renderer.domElement.setPointerCapture?.(event.pointerId);
    }

    onPointerUp(event) {
        const gesture = this.pointerDown;
        this.pointerDown = null;
        if (!gesture || gesture.moved) return;
        const index = this.pick(event.clientX, event.clientY);
        this.hooks?.onActivate(index);
    }

    onPointerLeave() {
        this.pointerDown = null;
        if (this.hovered !== null) {
            this.hovered = null;
            this.hooks?.onHover(null);
            this.start();
        }
    }

}
