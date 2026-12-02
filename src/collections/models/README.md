# FORGE photo projection on the original mesh

`forge-denim-jacket-projected.glb` uses the original
`../placeholders/GLN_DENIM_JACKET.glb` mesh without reconstruction or reshaping.
Its vertices, triangles, UV coordinates and node transforms are unchanged.

The existing front/back product photographs are projected from opposing cameras
and baked into the original UV atlas. The original geometry's depth determines
which photograph reaches each surface. Transparent photo backgrounds are excluded.
Only the base-colour texture is replaced. The original normal and occlusion
textures are preserved to retain the original model's surface shading.

Rebuild with Node and Blender 5+:

```powershell
node scripts/project-forge-textures.mjs
```

Set `BLENDER_PATH` if Blender is installed elsewhere. The Node helper decodes the
existing WebP photographs into a temporary directory and removes only that
directory when finished. Blender supplies NumPy/image encoding, but does not
import, recreate or re-export the mesh. The Python baker copies the original GLB
binary unchanged and appends the new texture; it verifies geometry metadata and
the original binary before finishing. Browser tests independently compare the
source and projected mesh data.

Photo seams follow the projection while the original model's physical folds,
collar and pockets retain their existing shapes. No attempt is made to rebuild
them to match the photographs.
