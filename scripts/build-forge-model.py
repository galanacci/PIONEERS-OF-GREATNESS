"""Build the FORGE showroom garment from its front/back product photographs.

Run with Blender 5+: blender -b --python scripts/build-forge-model.py
Photograph coordinates register the silhouette, curved back yoke, pockets and
long collar. The garment is a closed, curved shell with separate volumetric
sleeves and collar leaves, rather than the previous unrelated jacket scan.
This is a visual product model, not a manufacturing or fit simulation.
"""
import math
import os
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
PRODUCTS = ROOT / 'src/collections/products'
DEST = ROOT / 'src/collections/models/forge-denim-jacket.glb'
QA = Path(os.environ.get('FORGE_RENDER_DIR', str(ROOT.parent / 'tmp/forge-final')))
W, H = 1792, 2390
SCALE = .0005


def interp(x, points):
    for (a, va), (b, vb) in zip(points, points[1:]):
        if x <= b:
            return va + (vb - va) * max(0, min(1, (x - a) / (b - a)))
    return points[-1][1]


def edges(y):
    left = interp(y, [(390, 750), (475, 675), (625, 400),
                      (750, 455), (900, 475), (1200, 430), (1710, 350)])
    right = 1792 - left
    return left, right


def depth(x, y, back=False):
    left, right = edges(max(y, 625))
    u = max(-1, min(1, (x - 896) / ((right - left) * .5)))
    fullness = .018 + .052 * math.cos(u * math.pi * .5)
    fullness += .0015 * math.sin(x * .041 + y * .027) * math.sin(math.pi * (y - 625) / 1085)
    return fullness if back else -fullness


def xyz(x, y, d):
    return ((x - 896) * SCALE, d, (2000 - y) * SCALE)


def photo_uv(x, y, back=False, body_panel=False):
    if back:
        x = W - x
        if body_panel:
            y = 390 + (y - 390) * (1290 / 1320)
    # Keep UVs inside the photographed fabric, including the slanted cuffs.
    outline = [(385, 755), (475, 675), (625, 410 if back else 400),
               (750, 355 if back else 330), (900, 322 if back else 290),
               (1200, 247 if back else 219), (1500, 180 if back else 158),
               (1700, 142 if back else 127), (1900, 108),
               (1970, 115), (1990, 161 if back else 137), (2010, 260)]
    edge = interp(y, outline) + 7
    x = max(edge, min(W-edge, x))
    return (x / W, 1 - y / H)


def material(side):
    mat = bpy.data.materials.new('FORGE / ' + side + ' / actual denim photograph')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .93
    image = bpy.data.images.load(str(PRODUCTS / ('forge-denim-jacket-' + side + '.jpg')))
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.extension = 'EXTEND'
    mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def make_mesh(name, verts, faces, uvs, materials, face_materials=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for mat in materials:
        mesh.materials.append(mat)
    layer = mesh.uv_layers.new(name='Photograph registration')
    for poly in mesh.polygons:
        for loop in poly.loop_indices:
            layer.data[loop].uv = uvs[mesh.loops[loop].vertex_index]
        poly.use_smooth = True
        if face_materials:
            poly.material_index = face_materials[poly.index]
            if poly.material_index == 2:
                # Side/shoulder bridges use a clean fabric swatch. Interpolating
                # across unrelated front/back UVs would sample the photo backdrop.
                for loop in poly.loop_indices:
                    vertex = mesh.vertices[mesh.loops[loop].vertex_index].co
                    fabric_y = max(1250, min(1600, 2000-vertex.z/SCALE))
                    layer.data[loop].uv = ((820+vertex.y*100)/W, 1-fabric_y/H)
    return obj


def body(mats):
    cols, rows = 64, 72
    verts, uvs, faces, mi = [], [], [], []
    size = (cols + 1) * (rows + 1)
    for back in (False, True):
        for j in range(rows + 1):
            v = j / rows
            for i in range(cols + 1):
                u = i / cols
                x_top = 400 + u * 992
                top = interp(x_top, [(400, 625), (675, 475), (750, 490),
                                    (896, 655), (1042, 490), (1117, 475), (1392, 625)])
                if back:
                    top = interp(x_top, [(400, 625), (675, 475), (750, 465),
                                        (896, 480), (1042, 465), (1117, 475), (1392, 625)])
                y = top + (1710 - top) * v
                left, right = edges(y)
                x = (1 - v) * x_top + v * (left + u * (right - left))
                # Boundary follows the true armhole and side seam throughout.
                if i == 0: x = left
                if i == cols: x = right
                verts.append(xyz(x, y, depth(x, y, back)))
                uvs.append(photo_uv(x, y, back, body_panel=True))
        base = size if back else 0
        for j in range(rows):
            for i in range(cols):
                a = base + j * (cols + 1) + i
                face = (a, a + 1, a + cols + 2, a + cols + 1)
                faces.append(face[::-1] if back else face); mi.append(int(back))
    # Join side seams and hem; leave the neckline open between collar leaves.
    for j in range(rows):
        for i in (0, cols):
            a = j * (cols + 1) + i; b = a + cols + 1
            faces.append((a, b, b + size, a + size)); mi.append(2)
    for i in range(cols):
        a = rows * (cols + 1) + i
        faces.append((a, a + size, a + size + 1, a + 1)); mi.append(2)
        if i < 18 or i >= 46:
            faces.append((i, i + 1, i + 1 + size, i + size)); mi.append(2)
    return make_mesh('FORGE / curved body and open neckline', verts, faces, uvs, mats, mi)


def sleeve(side, mats):
    verts, uvs, faces, mi = [], [], [], []
    rows, cols = 80, 28
    outer = [(625, 400), (750, 330), (900, 285), (1200, 220),
             (1500, 160), (1700, 125), (1900, 100), (2000, 95)]
    inner = [(625, 415), (750, 470), (900, 475), (1200, 440),
             (1500, 380), (1700, 350), (1900, 325), (2000, 300)]
    size = (rows + 1) * (cols + 1)
    for back in (False, True):
        for j in range(rows + 1):
            for i in range(cols + 1):
                u = i / cols
                v = j / rows
                y = 625 + 1375*v + (-25 + 30*u)*max(0,(v-.88)/.12)
                a, b = interp(y, outer), interp(y, inner)
                x = a + (b - a) * u
                if side == 'right': x = W - x
                radius = .012 + .027 * math.sin(math.pi * u)
                d = radius if back else -radius
                verts.append(xyz(x, y, d)); uvs.append(photo_uv(x, y, back))
        base = size if back else 0
        for j in range(rows):
            for i in range(cols):
                a = base + j * (cols + 1) + i
                faces.append((a, a + 1, a + cols + 2, a + cols + 1)); mi.append(int(back))
    for j in range(rows):
        for i in (0, cols):
            a = j * (cols + 1) + i; b = a + cols + 1
            faces.append((a, b, b + size, a + size)); mi.append(2)
    # Open cuff: the volume and reverse surface remain visible when rotated.
    for i in range(cols):
        a = rows * (cols + 1) + i
        faces.append((a, a + size, a + size + 1, a + 1)); mi.append(2)
    return make_mesh('FORGE / ' + side + ' sleeve', verts, faces, uvs, mats, mi)


def panel(name, outline, mat, offset=0, collar=False):
    # Subdivide in photographic space so curved panels retain exact texture registration.
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, y, 0) for x, y in outline], [], [tuple(range(len(outline)))])
    bm = bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=8, use_grid_fill=True)
    bm.to_mesh(mesh); bm.free()
    verts, uvs = [], []
    for vert in mesh.vertices:
        x, y = vert.co.x, vert.co.y
        d = depth(x, y) - offset
        if collar:
            d = -.025 - .075 * max(0, min(1, (y - 385) / 480))
        verts.append(xyz(x, y, d)); uvs.append(photo_uv(x, y))
    faces = [tuple(p.vertices) for p in mesh.polygons]
    bpy.data.meshes.remove(mesh)
    obj = make_mesh(name, verts, faces, uvs, [mat])
    solid = obj.modifiers.new('Fabric thickness', 'SOLIDIFY'); solid.thickness = .0018
    solid.offset = 0
    return obj


def collar_band(mat):
    verts, uvs, faces = [], [], []
    cols, rows = 40, 8
    for j in range(rows+1):
        v = j/rows
        for i in range(cols+1):
            angle = math.pi*i/cols
            x = 896 + 146*math.cos(angle)
            y = 390 + 85*v
            verts.append(xyz(x, y, -.025+.075*math.sin(angle)))
            uvs.append(photo_uv(x, y, True))
    for j in range(rows):
        for i in range(cols):
            a = j*(cols+1)+i
            faces.append((a,a+1,a+cols+2,a+cols+1))
    obj = make_mesh('FORGE / curved back collar stand', verts, faces, uvs, [mat])
    solid = obj.modifiers.new('Collar fabric thickness','SOLIDIFY')
    solid.thickness=.002; solid.offset=0


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    front, back = material('front'), material('back')
    edge_mat = front.copy(); edge_mat.name = 'FORGE / photographed denim seam edges'
    mats = [front, back, edge_mat]
    body(mats)
    sleeve('left', mats); sleeve('right', mats)
    left = [(747, 385), (680, 470), (665, 545), (715, 735),
            (791, 867), (895, 655), (815, 570), (775, 475)]
    panel('FORGE / long left collar leaf', left, mats[0], collar=True)
    panel('FORGE / long right collar leaf', [(W-x, y) for x,y in left], mats[0], collar=True)
    collar_band(mats[1])
    lining = [(750, 390), (1042, 390), (1010, 570), (896, 655), (782, 570)]
    obj = panel('FORGE / inside neck and label', lining, mats[0])
    for v in obj.data.vertices: v.co.y = .015
    pocket = [(530, 935), (793, 935), (793, 1115), (668, 1205), (540, 1135)]
    flap = [(524, 906), (801, 906), (799, 970), (665, 1020), (528, 964)]
    for side in ('left', 'right'):
        poly = pocket if side == 'left' else [(W-x,y) for x,y in pocket]
        panel('FORGE / '+side+' chest pocket', poly, mats[0], offset=.0025)
        poly = flap if side == 'left' else [(W-x,y) for x,y in flap]
        panel('FORGE / '+side+' pocket flap', poly, mats[0], offset=.005)
    # Recalculate smooth outward normals for the shell and apply fabric thickness.
    for obj in list(bpy.context.scene.objects):
        if obj.type != 'MESH': continue
        bpy.context.view_layer.objects.active = obj; obj.select_set(True)
        for modifier in list(obj.modifiers): bpy.ops.object.modifier_apply(modifier=modifier.name)
        bm = bmesh.new(); bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(obj.data); bm.free()
        obj.select_set(False)
    DEST.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(DEST), export_format='GLB',
                              export_image_format='JPEG', export_jpeg_quality=92,
                              export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_extras=True)
    print('FORGE model:', DEST, 'bytes:', DEST.stat().st_size)
    if os.environ.get('FORGE_SKIP_RENDER') != '1':
        render()


def render():
    QA.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 20
    scene.render.resolution_x = 1000; scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new('Studio'); scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.055,.055,.06,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = .7
    scene.view_settings.view_transform = 'AgX'
    camdata = bpy.data.cameras.new('QA'); cam = bpy.data.objects.new('QA', camdata)
    scene.collection.objects.link(cam); scene.camera = cam
    camdata.type = 'ORTHO'; camdata.ortho_scale = .94
    lightdata = bpy.data.lights.new('Softbox', 'AREA'); lightdata.energy=65; lightdata.size=1.8
    lamp=bpy.data.objects.new('Softbox',lightdata); scene.collection.objects.link(lamp)
    center=Vector((0,0,.4))
    for name, delta in [('front',(0,-2,0)),('back',(0,2,0)),
                        ('three-quarter',(1,-2,.1)),('side',(2,-.2,0))]:
        cam.location=center+Vector(delta); cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
        lamp.location=center+Vector(delta)*.6+Vector((-.4,0,.7))
        lamp.rotation_euler=(center-lamp.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(QA/(name+'.png')); bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(QA/'forge.blend'))


if __name__ == '__main__':
    build()
