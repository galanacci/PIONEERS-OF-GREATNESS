import { expect, test } from '@playwright/test';

test('FORGE stays front-facing during its swivel and cannot be dragged to its side or back', async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.goto('/?preview=collections');
    const result = await page.evaluate(async () => {
        const { products } = await (await fetch('/data/collections.json')).json();
        const { mountCollectionsScene } = await import('/js/rooms/collections-scene.js');
        const host = document.createElement('div'); host.className = 'collections-canvas';
        host.style.cssText = 'position:fixed;inset:0;background:#151518;z-index:99999;opacity:1';
        document.body.append(host);
        let activations = 0;
        const viewer = await new Promise((resolve) => {
            const scene = mountCollectionsScene(host, products, {
                onLoaded() {}, onHover() {}, onActivate() { activations++; },
                onReady() { resolve(scene); }
            });
        });
        viewer.stop();
        const item = viewer.items[0];
        const angles = [];
        // Sample the full swivel cycle without redrawing 300 GPU frames.
        // Restore a real render before testing the model's native raycast.
        const render = viewer.renderer.render.bind(viewer.renderer);
        viewer.renderer.render = () => {};
        for (let i = 0; i < 300; i++) {
            const now = performance.now(); viewer.last = now - 50; viewer.tick(now); viewer.stop();
            angles.push(item.orientation.rotation.y);
        }
        viewer.renderer.render = render;
        render(viewer.scene, viewer.camera);
        const x = item.group.position.x;
        const rect = viewer.renderer.domElement.getBoundingClientRect();
        const projected = item.group.position.clone().project(viewer.camera);
        const cx = rect.left + (projected.x+1)*rect.width/2, cy = rect.top + (1-projected.y)*rect.height/2;
        const hit = viewer.pick(cx, cy);
        viewer.onPointerDown({ pointerId: 1, clientX: cx, clientY: cy });
        // Small individual moves must accumulate into a drag, not a product click.
        for (let i = 1; i <= 50; i++) viewer.onPointerMove({ pointerId: 1, clientX: cx+i*2, clientY: cy });
        viewer.onPointerUp({ clientX: cx+100, clientY: cy }); viewer.stop();
        const rightLimit = item.orientation.rotation.y;
        viewer.onPointerDown({ pointerId: 1, clientX: cx, clientY: cy });
        viewer.onPointerMove({ pointerId: 1, clientX: cx-1000, clientY: cy });
        viewer.onPointerUp({ clientX: cx-1000, clientY: cy }); viewer.stop();
        const leftLimit = item.orientation.rotation.y;
        item.orientation.rotation.y = 0;
        viewer.renderer.render(viewer.scene, viewer.camera);
        return { count: viewer.items.length, min: Math.min(...angles), max: Math.max(...angles),
            rightLimit, leftLimit, x, hit, activations,
            touchAction: getComputedStyle(viewer.renderer.domElement).touchAction };
    });
    expect(result.count).toBe(8);
    expect(result.x).toBeLessThan(0);
    expect(result.min).toBeLessThan(-.05);
    expect(result.max).toBeGreaterThan(.05);
    expect(result.min).toBeGreaterThanOrEqual(-.12);
    expect(result.max).toBeLessThanOrEqual(.12);
    expect(result.hit).toBe(0);
    expect(result.rightLimit).toBeCloseTo(.16);
    expect(result.leftLimit).toBeCloseTo(-.16);
    expect(result.activations).toBe(0);
    expect(result.touchAction).toBe('none');
    await page.screenshot({ path: testInfo.outputPath('forge-only-preview.png') });
});

test('FORGE loads a volumetric photo-textured garment with registered collar and pockets', async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.goto('/?preview=collections');
    const result = await page.evaluate(async () => {
        const THREE = await import('/js/vendor/three/three.module.js');
        const { GLTFLoader } = await import('/js/vendor/three/GLTFLoader.js');
        const { products } = await (await fetch('/data/collections.json')).json();
        const forge = products.find((p) => p.title === 'FORGE DENIM JACKET');
        const { scene: model } = await new GLTFLoader().loadAsync('/' + forge.model);
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const dimensions = bounds.getSize(new THREE.Vector3());
        const meshes = [], materials = new Set();
        let invalidUVs = 0;
        model.traverse((node) => {
            if (!node.isMesh) return;
            meshes.push(node.name);
            materials.add(node.material.name);
            const uv = node.geometry.attributes.uv;
            if (!uv || !node.geometry.attributes.normal) invalidUVs++;
            for (const value of uv?.array || []) if (!Number.isFinite(value) || value < 0 || value > 1) invalidUVs++;
        });
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x151518);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x111117, 2.8));
        const key = new THREE.DirectionalLight(0xffffff, 3.1); key.position.set(-4, 6, 8); scene.add(key);
        model.position.sub(bounds.getCenter(new THREE.Vector3())); scene.add(model);
        const camera = new THREE.PerspectiveCamera(38, 1, .01, 10); camera.position.set(.25, .03, 1.65); camera.lookAt(0, 0, 0);
        const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.setSize(700, 700); renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
        document.body.replaceChildren(renderer.domElement);
        document.body.style.cssText = 'margin:0;background:#151518;display:grid;place-items:center;min-height:100vh';
        renderer.render(scene, camera);
        window.__forgeQA = { renderer, scene, model, camera };
        return { path: forge.model, dimensions: dimensions.toArray(), meshes, materials: [...materials], invalidUVs };
    });
    expect(result.path).toBe('src/collections/models/forge-denim-jacket.glb');
    expect(result.dimensions[2]).toBeGreaterThan(.1); // Real front-to-back volume in glTF coordinates.
    expect(result.meshes.filter((name) => /collar_leaf/.test(name))).toHaveLength(2);
    expect(result.meshes.filter((name) => /pocket_flap/.test(name))).toHaveLength(2);
    expect(result.materials.some((name) => /front.*actual[ _]denim/.test(name))).toBe(true);
    expect(result.materials.some((name) => /back.*actual[ _]denim/.test(name))).toBe(true);
    expect(result.invalidUVs).toBe(0);
    await page.screenshot({ path: testInfo.outputPath('forge-three-quarter.png') });
    await page.evaluate(() => {
        const qa = window.__forgeQA; qa.model.rotation.y = Math.PI; qa.renderer.render(qa.scene, qa.camera);
    });
    await page.screenshot({ path: testInfo.outputPath('forge-back.png') });
});
