import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

function glbParts(bytes) {
    const length = bytes.readUInt32LE(12);
    const doc = JSON.parse(bytes.subarray(20, 20+length).toString());
    const binStart = 28+length;
    return { doc, binary: bytes.subarray(binStart, binStart+bytes.readUInt32LE(20+length)) };
}

test('photo projection preserves the original jacket geometry, UVs and transforms exactly', async () => {
    const source = glbParts(await readFile('src/collections/placeholders/GLN_DENIM_JACKET.glb'));
    const projected = glbParts(await readFile('src/collections/models/forge-denim-jacket-projected.glb'));
    for (const key of ['nodes', 'meshes', 'accessors', 'scenes']) expect(projected.doc[key]).toEqual(source.doc[key]);
    expect(projected.binary.subarray(0, source.binary.length).equals(source.binary)).toBe(true);
    expect(projected.doc.buffers.slice(1)).toEqual(source.doc.buffers.slice(1));
    expect(projected.doc.bufferViews.slice(0, source.doc.bufferViews.length)).toEqual(source.doc.bufferViews);
    expect(projected.doc.materials[0].normalTexture).toEqual(source.doc.materials[0].normalTexture);
    expect(projected.doc.materials[0].occlusionTexture).toEqual(source.doc.materials[0].occlusionTexture);
    expect(projected.doc.materials[0].pbrMetallicRoughness.baseColorTexture.index).toBeGreaterThan(2);
});

test('the single FORGE preview is centred, spins continuously and supports faster dragging', async ({ page }, testInfo) => {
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
        const before = item.orientation.rotation.y;
        for (let i = 0; i < 20; i++) {
            const now = performance.now(); viewer.last = now - 50; viewer.tick(now); viewer.stop();
        }
        const automatic = item.orientation.rotation.y - before;
        const x = item.group.position.x;
        const rect = viewer.renderer.domElement.getBoundingClientRect();
        const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
        const hit = viewer.pick(cx, cy);
        const dragBefore = item.orientation.rotation.y;
        viewer.onPointerDown({ pointerId: 1, clientX: cx, clientY: cy });
        // Small individual moves must accumulate into a drag, not a product click.
        for (let i = 1; i <= 50; i++) viewer.onPointerMove({ pointerId: 1, clientX: cx+i*2, clientY: cy });
        viewer.onPointerUp({ clientX: cx+100, clientY: cy }); viewer.stop();
        const drag = item.orientation.rotation.y - dragBefore;
        item.orientation.rotation.y = before + .3;
        viewer.renderer.render(viewer.scene, viewer.camera);
        return { count: viewer.items.length, automatic, drag, x, hit, activations,
            touchAction: getComputedStyle(viewer.renderer.domElement).touchAction };
    });
    expect(result.count).toBe(1);
    expect(result.x).toBeCloseTo(0);
    expect(result.automatic).toBeCloseTo(.38);
    expect(result.hit).toBe(0);
    expect(result.drag).toBeCloseTo(1.6);
    expect(result.activations).toBe(0);
    expect(result.touchAction).toBe('none');
    await page.screenshot({ path: testInfo.outputPath('forge-only-preview.png') });
});

test('FORGE loads the original jacket with its front and back photo projection', async ({ page }, testInfo) => {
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
            if (!uv) invalidUVs++;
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
    expect(result.path).toBe('src/collections/models/forge-denim-jacket-projected.glb');
    expect(result.dimensions[2]).toBeGreaterThan(.1); // Real front-to-back volume in glTF coordinates.
    expect(result.meshes).toHaveLength(1);
    expect(result.materials).toEqual(['FORGE actual front and back photo projection']);
    expect(result.invalidUVs).toBe(0);
    await page.screenshot({ path: testInfo.outputPath('forge-three-quarter.png') });
    await page.evaluate(() => {
        const qa = window.__forgeQA; qa.model.rotation.y = Math.PI; qa.renderer.render(qa.scene, qa.camera);
    });
    await page.screenshot({ path: testInfo.outputPath('forge-back.png') });
});
