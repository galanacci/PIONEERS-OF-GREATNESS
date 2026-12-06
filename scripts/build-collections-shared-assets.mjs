// Lossless asset split: geometry is shared only after all accessor bytes, node
// transforms, primitive/material assignments and UVs compare identically.
import fs from "node:fs/promises";
import crypto from "node:crypto";
const root = "src/collections/showroom";
await fs.mkdir(root, { recursive: true });
const data = JSON.parse(await fs.readFile("data/collections.json", "utf8"));
const report = [];
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
function parse(b) {
  const n = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + n)), bin: b.subarray(28 + n) };
}
function signature({ json: j, bin }) {
  return JSON.stringify({
    nodes: j.nodes,
    scenes: j.scenes,
    meshes: j.meshes.map((m) => ({
      ...m,
      primitives: m.primitives.map((q) => ({
        ...q,
        attributes: Object.fromEntries(
          Object.entries(q.attributes).map(([k, v]) => [k, accessor(v)]),
        ),
        indices: accessor(q.indices),
      })),
    })),
  });
  function accessor(i) {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView];
    return {
      ...a,
      bufferView: undefined,
      data: hash(
        bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength),
      ),
    };
  }
}
function glb(j, bin) {
  let json = Buffer.from(JSON.stringify(j));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  const b = Buffer.alloc(28 + json.length + bin.length);
  b.writeUInt32LE(0x46546c67, 0);
  b.writeUInt32LE(2, 4);
  b.writeUInt32LE(b.length, 8);
  b.writeUInt32LE(json.length, 12);
  b.writeUInt32LE(0x4e4f534a, 16);
  json.copy(b, 20);
  b.writeUInt32LE(bin.length, 20 + json.length);
  b.writeUInt32LE(0x004e4942, 24 + json.length);
  bin.copy(b, 28 + json.length);
  return b;
}
for (const product of data.products) {
  let baseSignature, geometry;
  const rows = [];
  for (const colour of product.colourways) {
    const source = await fs.readFile(colour.model || product.model),
      parsed = parse(source),
      j = parsed.json,
      bin = parsed.bin;
    const sig = signature(parsed);
    if (baseSignature && sig !== baseSignature)
      throw new Error("Geometry or UV mismatch: " + colour.id);
    baseSignature = sig;
    const stem = product.id + "-" + colour.id;
    const material = {
      asset: j.asset,
      scene: 0,
      scenes: [{ nodes: [] }],
      nodes: [],
      materials: j.materials,
      textures: j.textures,
      samplers: j.samplers,
      images: [],
    };
    for (const [i, image] of j.images.entries()) {
      if (image.bufferView === undefined)
        throw new Error("Unexpected external source image");
      const view = j.bufferViews[image.bufferView],
        bytes = bin.subarray(
          view.byteOffset || 0,
          (view.byteOffset || 0) + view.byteLength,
        );
      const name =
        hash(bytes).slice(0, 20) +
        (image.mimeType === "image/png" ? ".png" : ".jpg");
      await fs.writeFile(root + "/" + name, bytes);
      material.images.push({ ...image, bufferView: undefined, uri: name });
    }
    await fs.writeFile(root + "/" + stem + ".gltf", JSON.stringify(material));
    if (!geometry) {
      const copy = structuredClone(j),
        used = [...new Set(copy.accessors.map((a) => a.bufferView))].sort(
          (a, b) => a - b,
        ),
        chunks = [],
        map = new Map();
      let offset = 0;
      copy.bufferViews = used.map((index) => {
        const old = j.bufferViews[index],
          bytes = bin.subarray(
            old.byteOffset || 0,
            (old.byteOffset || 0) + old.byteLength,
          );
        map.set(index, map.size);
        const view = { ...old, buffer: 0, byteOffset: offset };
        const padded = Buffer.concat([
          bytes,
          Buffer.alloc((4 - (bytes.length % 4)) % 4),
        ]);
        chunks.push(padded);
        offset += padded.length;
        return view;
      });
      copy.accessors.forEach((a) => (a.bufferView = map.get(a.bufferView)));
      copy.materials = copy.materials.map((m) => ({
        ...m,
        pbrMetallicRoughness: {
          ...m.pbrMetallicRoughness,
          baseColorTexture: undefined,
        },
      }));
      delete copy.images;
      delete copy.textures;
      delete copy.samplers;
      copy.buffers = [{ byteLength: offset }];
      geometry = product.id + "-geometry.glb";
      await fs.writeFile(
        root + "/" + geometry,
        glb(copy, Buffer.concat(chunks)),
      );
    }
    colour.showroom = {
      geometry: root + "/" + geometry,
      materials: root + "/" + stem + ".gltf",
      still: root + "/" + stem + ".webp",
    };
    rows.push({
      colour: colour.id,
      sourceBytes: source.length,
      geometryFingerprint: hash(sig),
    });
  }
  report.push({ garment: product.title, geometry, colourways: rows });
}
await fs.writeFile(
  "data/collections.json",
  JSON.stringify(data, null, 2) + "\n",
);
await fs.writeFile(
  root + "/asset-audit.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  report.map((r) => ({
    garment: r.garment,
    shared: r.colourways.length,
    fingerprint: r.colourways[0].geometryFingerprint,
  })),
);
