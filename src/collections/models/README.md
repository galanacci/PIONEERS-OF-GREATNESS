# FORGE showroom model

`forge-denim-jacket.glb` replaces the unrelated scanned denim jacket for FORGE.
The existing front/back product JPGs supply its embedded colour textures.
The mesh follows the photographed silhouette and has curved front/back body
surfaces, volumetric sleeves, separate long collar leaves, neck lining and raised
chest pockets/flaps. The back yoke is registered to the actual back photograph.
Side and shoulder bridges sample a clean denim area, avoiding photo backgrounds.

Rebuild from the repository root with Blender 5 or newer:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --python scripts/build-forge-model.py
```

The script writes the GLB here and four review renders plus a Blender working file
to `../tmp/forge-final` (override with `FORGE_RENDER_DIR`). Export occurs before
studio lights/cameras are added. No external texture requests are needed at run time.

This is a photographic visual reconstruction, not a dimensionally verified fit or
manufacturing model. Hidden surfaces are approximated from the two views. Keep
the product gallery as the authoritative source for fabric and construction details.
