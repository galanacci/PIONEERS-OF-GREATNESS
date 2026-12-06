import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const data = JSON.parse(await fs.readFile("data/collections.json", "utf8"));
const parse = (b) => {
  const n = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + n)), bin: b.subarray(28 + n) };
};
let originalBytes = 0;
const used = new Set();
function accessor(g, index) {
  const a = g.json.accessors[index],
    v = g.json.bufferViews[a.bufferView];
  return {
    ...a,
    bufferView: undefined,
    bytes: g.bin
      .subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)
      .toString("base64"),
  };
}
for (const product of data.products)
  for (const colour of product.colourways) {
    const source = await fs.readFile(colour.model || product.model);
    originalBytes += source.length;
    const original = parse(source),
      shared = parse(await fs.readFile(colour.showroom.geometry));
    used.add(colour.showroom.geometry);
    used.add(colour.showroom.materials);
    assert.deepEqual(shared.json.nodes, original.json.nodes);
    assert.deepEqual(shared.json.scenes, original.json.scenes);
    assert.equal(shared.json.accessors.length, original.json.accessors.length);
    for (let i = 0; i < original.json.accessors.length; i++)
      assert.deepEqual(accessor(shared, i), accessor(original, i));
    assert.deepEqual(shared.json.meshes, original.json.meshes);
    const material = JSON.parse(
      await fs.readFile(colour.showroom.materials, "utf8"),
    );
    for (const key of ["materials", "samplers", "textures"])
      assert.deepEqual(material[key], original.json[key]);
    for (let i = 0; i < material.images.length; i++) {
      const file = path.posix.join(
        path.posix.dirname(colour.showroom.materials),
        material.images[i].uri,
      );
      used.add(file);
      const view =
        original.json.bufferViews[original.json.images[i].bufferView];
      assert.deepEqual(
        await fs.readFile(file),
        original.bin.subarray(
          view.byteOffset || 0,
          (view.byteOffset || 0) + view.byteLength,
        ),
      );
    }
  }
let sharedBytes = 0;
for (const file of used) sharedBytes += (await fs.stat(file)).size;
console.log(
  JSON.stringify(
    {
      verified:
        "All 8: geometry, UVs, indices, transforms, material properties and original image bytes identical",
      originalBytes,
      sharedBytes,
      reductionPercent:
        Math.round((1 - sharedBytes / originalBytes) * 1000) / 10,
    },
    null,
    2,
  ),
);
