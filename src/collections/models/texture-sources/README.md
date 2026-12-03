# FORGE vest texture registration

The existing 31-mesh vest is retained. Only the front/back photo textures and their UV registration were updated from the supplied refined Indigo Blue references. Gallery assets, geometry, normals, indices, scene transforms, materials, armholes, Mandarin collar and showroom scale are unchanged.

`forge-vest-remap.audit.json` records the original and output SHA-256 checksums and the byte comparison of all 104 protected geometry/normal/index accessors.

To reproduce, extract the original model from commit `db04239dee5d1a334363391953cd1e6931d3a404`, save it separately, then run from the repository root:

```powershell
node scripts/remap-forge-vest-textures.mjs ORIGINAL_VEST.glb src/collections/models/texture-sources/forge-vest-refined-front.webp src/collections/models/texture-sources/forge-vest-refined-back.webp OUTPUT_VEST.glb
```

Review the output before replacing the served model. Registration is calibrated to the original vest's 1024 × 1536 image coordinates and the supplied 1792 × 2390 references. The script rejects already-remapped models and verifies protected data before writing.
