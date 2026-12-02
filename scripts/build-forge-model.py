"""Bake front/back photographs onto the ORIGINAL GLB, without editing geometry.

Run through `node scripts/project-forge-textures.mjs`. Blender supplies NumPy
and image encoding only: no mesh import, reconstruction, remeshing or export.
The original GLB binary chunk is copied verbatim; a new colour atlas is appended.
"""
import base64
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT/'src/collections/placeholders/GLN_DENIM_JACKET.glb'
DEST = ROOT/'src/collections/models/forge-denim-jacket-projected.glb'
SIZE = 3072


def read_glb(path):
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+length])
    start = 20+length
    count = struct.unpack_from('<I', data, start)[0]
    return doc, data[start+8:start+8+count]


def accessor(doc, binary, index):
    a = doc['accessors'][index]; view = doc['bufferViews'][a['bufferView']]
    uri = doc['buffers'][view['buffer']].get('uri')
    if uri:
        binary = base64.b64decode(uri.split(',', 1)[1])
    dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    components = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    offset = view.get('byteOffset', 0)+a.get('byteOffset', 0)
    stride = view.get('byteStride', np.dtype(dtype).itemsize*components)
    return np.ndarray((a['count'], components), dtype=dtype, buffer=binary,
                      offset=offset, strides=(stride, np.dtype(dtype).itemsize)).copy()


def raster_triangle(points, size):
    low = np.maximum(np.floor(points.min(axis=0)).astype(int), 0)
    high = np.minimum(np.ceil(points.max(axis=0)).astype(int), size-1)
    if np.any(high < low): return None
    matrix = np.stack([points[1]-points[0], points[2]-points[0]], axis=1)
    if abs(np.linalg.det(matrix)) < 1e-10: return None
    xx, yy = np.meshgrid(np.arange(low[0], high[0]+1), np.arange(low[1], high[1]+1))
    q = np.stack([xx.ravel(), yy.ravel()], axis=1)
    b = (q-points[0])@np.linalg.inv(matrix).T
    valid = (b[:, 0] >= -1e-5)&(b[:, 1] >= -1e-5)&(b.sum(axis=1) <= 1.00001)
    return q[valid], b[valid]


def sample(photo, x, y):
    h, w = photo.shape[:2]
    x = np.clip(x, 0, w-2); y = np.clip(y, 0, h-2)
    ix, iy = x.astype(int), y.astype(int)
    fx, fy = (x-ix)[:, None], (y-iy)[:, None]
    colour = ((photo[iy, ix]*(1-fx)+photo[iy, ix+1]*fx)*(1-fy)
              +(photo[iy+1, ix]*(1-fx)+photo[iy+1, ix+1]*fx)*fy)
    # Only the absent/background pixels use a quiet denim swatch. Never project
    # the white studio backdrop onto the preserved garment edges or hanger.
    missing = colour[:, 3] < .98
    if missing.any():
        sx = (810 + (x[missing]*.12).astype(int)%45).astype(int)
        sy = (1330 + (y[missing]*.2).astype(int)%170).astype(int)
        colour[missing] = photo[sy, sx]
    return colour[:, :3]


def main():
    args = sys.argv[sys.argv.index('--')+1:]
    scratch = Path(args[0])
    doc, binary = read_glb(SOURCE)
    primitive = doc['meshes'][0]['primitives'][0]
    original = accessor(doc, binary, primitive['attributes']['POSITION'])
    uv = accessor(doc, binary, primitive['attributes']['TEXCOORD_0'])
    # glTF UVs use image-top origin; Blender's image pixel array is bottom-up.
    # Flip only the bake canvas coordinates, never the original UV accessor.
    bake_uv = uv*np.array([1, -1])+np.array([0, 1])
    triangles = accessor(doc, binary, primitive['indices']).reshape(-1, 3)
    # Projection-camera frame only. These coordinates are NEVER written to GLB.
    x, up, z = original.T
    pos = np.stack([(x+z)/math.sqrt(2), (x-z)/math.sqrt(2), up], axis=1)
    photos = []
    for side in ('front', 'back'):
        image = bpy.data.images.load(str(scratch/(side+'.png')))
        photo = np.array(image.pixels[:], dtype=np.float32).reshape(image.size[1], image.size[0], 4)[::-1]
        photos.append(photo)

    # The nearer/farther surfaces of the original mesh define which projector
    # reaches each texel. This avoids flipping photos across folds by normal sign.
    depth_size = 512
    lo = pos[:, [0, 2]].min(axis=0); span = np.ptp(pos[:, [0, 2]], axis=0)
    projected = (pos[:, [0, 2]]-lo)/span*(depth_size-1)
    near = np.full((depth_size, depth_size), np.inf)
    far = np.full_like(near, -np.inf)
    for tri in triangles:
        result = raster_triangle(projected[tri], depth_size)
        if result is None: continue
        q, b = result
        depth = pos[tri[0], 1]+b[:, 0]*(pos[tri[1], 1]-pos[tri[0], 1])+b[:, 1]*(pos[tri[2], 1]-pos[tri[0], 1])
        near[q[:, 1], q[:, 0]] = np.minimum(near[q[:, 1], q[:, 0]], depth)
        far[q[:, 1], q[:, 0]] = np.maximum(far[q[:, 1], q[:, 0]], depth)
    # Fill raster cracks from neighbouring valid depths.
    for _ in range(5):
        valid = np.isfinite(near)
        for axis in (0, 1):
            for shift in (-1, 1):
                take = ~valid & np.roll(valid, shift, axis=axis)
                near[take] = np.roll(near, shift, axis=axis)[take]
                far[take] = np.roll(far, shift, axis=axis)[take]

    atlas = np.zeros((SIZE, SIZE, 4), dtype=np.float32); atlas[:] = (.022, .026, .035, 1)
    covered = np.zeros((SIZE, SIZE), dtype=bool)
    for tri in triangles:
        result = raster_triangle(bake_uv[tri]*(SIZE-1), SIZE)
        if result is None: continue
        q, b = result
        p = pos[tri[0]]+b[:, 0, None]*(pos[tri[1]]-pos[tri[0]])+b[:, 1, None]*(pos[tri[2]]-pos[tri[0]])
        # Two orthographic projections, registered to collar/chest/hem heights.
        px = 896+(p[:, 0]-.035)*2700
        py = np.interp(p[:, 2], [0, .05, .11, .46, .60, .70, .738],
                       [2000, 1880, 1700, 900, 625, 390, 390])
        front = sample(photos[0], px, py)
        back_y = np.interp(py, [390, 625, 900, 1700, 1880, 2000], [390, 625, 900, 1670, 1880, 2000])
        back = sample(photos[1], 1792-1-px, back_y)
        r = np.clip(((p[:, [0, 2]]-lo)/span*(depth_size-1)).astype(int), 0, depth_size-1)
        a, c = near[r[:, 1], r[:, 0]], far[r[:, 1], r[:, 0]]
        midpoint = (a+c)*.5
        midpoint = np.where(np.isfinite(midpoint), midpoint, .005+.08*(p[:, 0]-.035))
        transition = np.maximum(np.where(np.isfinite(c-a), c-a, .04)*.12, .002)
        front_weight = np.clip(.5+(midpoint-p[:, 1])/transition, 0, 1)[:, None]
        atlas[q[:, 1], q[:, 0], :3] = front*front_weight+back*(1-front_weight)
        covered[q[:, 1], q[:, 0]] = True
    for _ in range(12):
        filled = covered.copy()
        for axis in (0, 1):
            for shift in (-1, 1):
                mask = np.roll(covered, shift, axis=axis)&~filled
                atlas[mask] = np.roll(atlas, shift, axis=axis)[mask]; filled[mask] = True
        covered = filled
    image = bpy.data.images.new('FORGE front and back projection', width=SIZE, height=SIZE, alpha=False)
    image.pixels.foreach_set(atlas.ravel())
    image.filepath_raw = str(scratch/'projection.jpg'); image.file_format = 'JPEG'; image.save()
    jpeg = (scratch/'projection.jpg').read_bytes()

    # Append-only GLB edit: every byte in the original binary is retained.
    appended = binary+b'\0'*((-len(binary))%4)
    view_index = len(doc['bufferViews'])
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(appended), 'byteLength': len(jpeg)})
    appended += jpeg+b'\0'*((-len(jpeg))%4)
    image_index = len(doc['images'])
    doc['images'].append({'bufferView': view_index, 'mimeType': 'image/jpeg', 'name': 'FORGE front/back projection'})
    texture_index = len(doc['textures'])
    doc['textures'].append({'sampler': 0, 'source': image_index})
    mat = doc['materials'][primitive['material']]
    mat['name'] = 'FORGE actual front and back photo projection'
    pbr = mat['pbrMetallicRoughness']
    pbr['baseColorTexture'] = {'index': texture_index}
    pbr['baseColorFactor'] = [1, 1, 1, 1]
    pbr['metallicFactor'] = 0
    doc['buffers'][0]['byteLength'] = len(appended)
    encoded = json.dumps(doc, separators=(',', ':')).encode()
    encoded += b' '*((-len(encoded))%4)
    result = (struct.pack('<III', 0x46546C67, 2, 12+8+len(encoded)+8+len(appended))
              +struct.pack('<II', len(encoded), 0x4E4F534A)+encoded
              +struct.pack('<II', len(appended), 0x004E4942)+appended)
    DEST.parent.mkdir(parents=True, exist_ok=True); DEST.write_bytes(result)
    final_doc, final_binary = read_glb(DEST)
    for field in ('nodes', 'meshes', 'accessors'):
        assert final_doc[field] == read_glb(SOURCE)[0][field], field+' changed'
    assert final_binary[:len(binary)] == binary, 'Original binary was altered'
    print('Original geometry, topology, UVs and binary: unchanged')
    print('Photo-projected GLB:', DEST, len(result), 'bytes')


if __name__ == '__main__':
    main()
