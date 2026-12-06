// Render the original approved GLBs using the actual room's card frames and
// perspective camera, not product photography or a newly generated garment.
import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import sharp from "sharp";
const browser = await chromium.launch();
await mkdir("src/collections/showroom", { recursive: true });
for (const mobile of [false, true]) {
  const width = mobile ? 390 : 1440,
    height = mobile ? 844 : 900;
  const layout = await browser.newPage({ viewport: { width, height } });
  await layout.route("**/*.glb", (r) => r.abort());
  await layout.route("**/*.mp4", (r) => r.abort());
  await layout.goto("http://127.0.0.1:4173/#/collections", {
    waitUntil: "domcontentloaded",
  });
  await layout.waitForFunction(
    () => document.querySelectorAll(".collections-model-frame").length === 8,
  );
  const frames = await layout
    .locator(".collections-model-frame")
    .evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    );
  await layout.close();
  const page = await browser.newPage();
  await page.route("**/__collections-render", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html></html>",
    }),
  );
  await page.goto("http://127.0.0.1:4173/__collections-render");
  const renders = await page.evaluate(
    async ({ mobile, width, height, frames }) => {
      const THREE = await import("/js/vendor/three/three.module.js");
      const { GLTFLoader } = await import("/js/vendor/three/GLTFLoader.js");
      const { products } = await (await fetch("/data/collections.json")).json();
      const output = [];
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(768, 768);
      renderer.setClearColor(0, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      const z = mobile ? 7.6 : 10.6;
      camera.position.set(0, 0, z);
      camera.lookAt(0, 0, 0);
      const vh = 2 * Math.tan(THREE.MathUtils.degToRad(19)) * z,
        vw = (vh * width) / height;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x111117, 2.8));
      const key = new THREE.DirectionalLight(0xffffff, 3.1);
      key.position.set(-4, 6, 8);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x8e70c9, 1.15);
      rim.position.set(5, 1, -4);
      scene.add(rim);
      const loader = new GLTFLoader();
      let index = 0;
      for (const product of products)
        for (const colour of product.colourways) {
          const frame = frames[index++],
            { scene: model } = await loader.loadAsync(
              "/" + (colour.model || product.model),
            );
          model.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(model),
            size = box.getSize(new THREE.Vector3()),
            centre = box.getCenter(new THREE.Vector3()),
            longest = Math.max(size.x, size.y, size.z);
          model.position.sub(centre);
          const normalised = new THREE.Group();
          normalised.add(model);
          const relative = product.modelFraming?.scale || 1;
          normalised.scale.setScalar((2.35 / longest) * relative);
          if (product.modelFraming?.anchor === "top")
            normalised.position.y =
              (((box.max.y - centre.y) * 2.35) / longest) * (1 - relative);
          const group = new THREE.Group();
          group.add(normalised);
          const scale =
            (Math.min(
              (frame.width / width) * vw * 0.88,
              (frame.height / height) * vh * 0.92,
            ) /
              2.35) *
            (mobile ? 1.05 : 1);
          group.scale.setScalar(scale);
          group.position.set(
            ((frame.x + frame.width / 2) / width - 0.5) * vw,
            (0.5 - (frame.y + frame.height / 2) / height) * vh,
            0,
          );
          scene.add(group);
          const side =
            ((Math.min(frame.width * 0.88, frame.height * 0.92) * 2.8) / 2.35) *
            (mobile ? 1.05 : 1);
          camera.setViewOffset(
            width,
            height,
            frame.x + frame.width / 2 - side / 2,
            frame.y + frame.height / 2 - side / 2,
            side,
            side,
          );
          renderer.render(scene, camera);
          output.push({
            name: product.id + "-" + colour.id + (mobile ? "-mobile" : ""),
            data: renderer.domElement.toDataURL("image/png"),
          });
          scene.remove(group);
        }
      renderer.dispose();
      return output;
    },
    { mobile, width, height, frames },
  );
  for (const { name, data } of renders)
    await sharp(Buffer.from(data.split(",")[1], "base64"))
      .webp({ quality: 88, alphaQuality: 100 })
      .toFile(`src/collections/showroom/${name}.webp`);
  await page.close();
  console.log("Rendered", mobile ? "mobile" : "desktop", renders.length);
}
await browser.close();
// FFmpeg is needed only for rebuilding this matching first-frame poster.
const poster = execFileSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    "src/BACKGROUND_VIDEO1.mp4",
    "-frames:v",
    "1",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "pipe:1",
  ],
  { maxBuffer: 8 * 1024 * 1024 },
);
await sharp(poster)
  .webp({ quality: 83 })
  .toFile("src/collections/showroom/background-poster.webp");
