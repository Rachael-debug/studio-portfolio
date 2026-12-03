"""
Builds the 3D studio in Blender, bakes its lighting, and exports public/models/studio.glb.

Run headless (needs Blender 4.2+; or `pip install bpy`):
    blender -b -P blender/build_studio.py -- --bake
    python blender/build_studio.py --bake               # with the bpy module

Options (after `--` when using the blender binary):
    --preview          render a quick camera preview to blender/out/preview_<preset>_<view>.png
    --view NAME        preview camera: main, back or corner
    --bake             bake lighting and export the .glb
    --preset NAME      only this lighting preset (morning, afternoon, evening, night)
    --samples N        Cycles samples for the bake (default 96)
    --res N            bake texture size in px (default 2048)
    --save             also save blender/out/studio.blend to open and edit in Blender

Everything is placed in the same coordinates as the website (metres, Y up):
the left wall is the plane z = 0, the right wall is x = 1.6, the desk top is at y = 0.75.
The script builds in those coordinates and converts to Blender's Z-up at the end of each object.

Groups decide what happens to each object:
    room   walls, floor, window, rug          -> joined, light baked, exported as baked_room
    desk   furniture and everything on it     -> joined, light baked, exported as baked_desk
    live   plants                             -> exported with vertex colours, lit live in the browser
    back   back wall, end wall, ceiling, door, bookshelf, reading corner -> baked_back
    fx     light emitters                     -> only used while baking, never exported
Screens, poster print, calendar sheet, sticky notes and photos are NOT built here: the website
draws those from lib/content.ts so you can edit them without opening Blender.
"""
import math
import os
import sys

import bpy  # must come first: it makes bmesh and mathutils importable
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out')
TEX = os.path.join(HERE, 'textures')
GLB = os.path.join(ROOT, 'public', 'models', 'studio.glb')
os.makedirs(OUT, exist_ok=True)
os.makedirs(TEX, exist_ok=True)

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
def arg(name, default=None, cast=str):
    if name in argv:
        i = argv.index(name)
        return cast(argv[i + 1]) if i + 1 < len(argv) and not argv[i + 1].startswith('--') else True
    return default
SAMPLES = int(arg('--samples', 96, int))
RES = int(arg('--res', 2048, int))

# web (Y-up) -> Blender (Z-up)
CONV = Matrix.Rotation(math.radians(90), 4, 'X')
SUN = Vector((2.5, 2.8, 3.9))
SUN_TARGET = Vector((-0.5, 1.6, 0.0))

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = scene.collection

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

# ---------------------------------------------------------------- textures (drawn with Pillow)
def make_textures():
    import random
    from PIL import Image, ImageDraw, ImageFilter
    r = random.Random(21)

    # floor planks
    W = 1024
    im = Image.new('RGB', (W, W)); d = ImageDraw.Draw(im)
    rows, rh = 8, W // 8
    for i in range(rows):
        x = -r.random() * 300
        while x < W:
            ln = 260 + r.random() * 260
            l = 30 + r.random() * 8
            import colorsys
            col = tuple(int(c * 255) for c in colorsys.hls_to_rgb(26 / 360, l / 100, 0.32 + r.random() * 0.1))
            d.rectangle([x, i * rh, x + ln, (i + 1) * rh], fill=col)
            for _ in range(6):
                yy = i * rh + r.random() * rh
                d.line([x, yy, x + ln, yy + (r.random() - 0.5) * 6], fill=tuple(max(0, c - 22) for c in col), width=1 + int(r.random() * 2))
            d.rectangle([x, i * rh, x + 3, (i + 1) * rh], fill=(28, 16, 8))
            x += ln
        d.rectangle([0, i * rh, W, i * rh + 3], fill=(28, 16, 8))
    im.save(os.path.join(TEX, 'floor.png'))

    # oak desk grain
    im = Image.new('RGB', (1024, 512), (201, 122, 61)); d = ImageDraw.Draw(im)
    for _ in range(140):
        y = r.random() * 512
        col = (120, 62, 25) if r.random() > 0.5 else (235, 160, 100)
        a = 0.15 + r.random() * 0.2
        c = tuple(int(b * (1 - a) + cc * a) for b, cc in zip((201, 122, 61), col))
        pts = [(x, y + math.sin(x / 140 + y) * 4 + (r.random() - 0.5) * 2) for x in range(0, 1025, 32)]
        d.line(pts, fill=c, width=1 + int(r.random() * 3))
    im.filter(ImageFilter.GaussianBlur(0.6)).save(os.path.join(TEX, 'oak.png'))

    # rug
    W, H = 1024, 680
    im = Image.new('RGB', (W, H), (239, 230, 216)); d = ImageDraw.Draw(im)
    d.rectangle([28, 28, W - 28, H - 28], fill=(180, 85, 58))
    d.rectangle([52, 52, W - 52, H - 52], fill=(239, 230, 216))
    d.rectangle([70, 70, W - 70, H - 70], fill=(47, 58, 74))
    cols = [(180, 85, 58), (224, 166, 74), (239, 230, 216)]
    n, cw, ch = 7, (W - 140) / 7, (H - 140) / 4
    for i in range(n):
        for j in range(4):
            cx, cy, s = 70 + cw * (i + 0.5), 70 + ch * (j + 0.5), min(cw, ch) * 0.36
            d.polygon([(cx, cy - s), (cx + s, cy), (cx, cy + s), (cx - s, cy)], fill=cols[(i + j) % 3])
    px = im.load()
    for _ in range(40000):
        x, y = int(r.random() * W), int(r.random() * H)
        p = px[x, y]; k = int((r.random() - 0.5) * 22)
        px[x, y] = tuple(max(0, min(255, c + k)) for c in p)
    im.save(os.path.join(TEX, 'rug.png'))

    # second rug (striped kilim) for the reading corner
    W, H = 640, 896
    im = Image.new('RGB', (W, H), (233, 222, 204)); d = ImageDraw.Draw(im)
    bands = [(47, 58, 74), (224, 166, 74), (180, 85, 58), (233, 222, 204), (47, 143, 154)]
    y = 40
    while y < H - 40:
        h = int(14 + r.random() * 46)
        c = bands[int(r.random() * len(bands))]
        d.rectangle([30, y, W - 30, y + h], fill=c)
        if r.random() > 0.55:  # zigzag band
            for x in range(30, W - 30, 28):
                d.polygon([(x, y + h), (x + 14, y + 4), (x + 28, y + h)], fill=bands[(bands.index(c) + 2) % len(bands)])
        y += h + int(r.random() * 10)
    px = im.load()
    for _ in range(26000):
        x, yy = int(r.random() * W), int(r.random() * H)
        p_ = px[x, yy]; k = int((r.random() - 0.5) * 24)
        px[x, yy] = tuple(max(0, min(255, c + k)) for c in p_)
    im.save(os.path.join(TEX, 'rug2.png'))

    # gallery prints: simple abstract compositions in the brand palette
    pal = [(255, 216, 74), (27, 26, 25), (230, 210, 198), (201, 122, 61), (47, 143, 154), (180, 85, 58)]
    for i in range(4):
        W, H = 480, 620 if i < 3 else 480
        im = Image.new('RGB', (W, H), (244, 239, 230)); d = ImageDraw.Draw(im)
        for k in range(5 + i):
            c = pal[int(r.random() * len(pal))]
            x, yy, s_ = r.random() * W, r.random() * H, 60 + r.random() * 200
            shape = int(r.random() * 3)
            if shape == 0:
                d.ellipse([x - s_ / 2, yy - s_ / 2, x + s_ / 2, yy + s_ / 2], fill=c)
            elif shape == 1:
                d.rectangle([x - s_ / 2, yy - s_ / 3, x + s_ / 2, yy + s_ / 3], fill=c)
            else:
                d.polygon([(x, yy - s_ / 2), (x + s_ / 2, yy + s_ / 2), (x - s_ / 2, yy + s_ / 2)], fill=c)
        im.save(os.path.join(TEX, f'print{i}.png'))

    # cork pinboard
    W = 1024
    im = Image.new('RGB', (W, W), (184, 138, 90)); px = im.load()
    for _ in range(260000):
        x, y = int(r.random() * W), int(r.random() * W)
        k = r.random()
        px[x, y] = (122, 84, 48) if k < 0.35 else (214, 172, 122) if k < 0.6 else (160, 112, 68)
    im.filter(ImageFilter.GaussianBlur(0.5)).save(os.path.join(TEX, 'cork.png'))

make_textures()

# ---------------------------------------------------------------- materials
MATS = {}
def mat(name, color='#888888', rough=0.6, metal=0.0, emit=None, strength=0.0, tex=None, tex_scale=(1, 1), vcol=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = srgb(color)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = srgb(emit)
        p.inputs['Emission Strength'].default_value = strength
    if tex:
        img = bpy.data.images.load(os.path.join(TEX, tex))
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (tex_scale[0], tex_scale[1], 1)
        uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
        nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    if vcol:
        v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'
        nt.links.new(v.outputs['Color'], p.inputs['Base Color'])
    MATS[name] = m
    return m

M = dict(
    wallL=mat('wall_charcoal', '#3b3e41', 0.95),
    wallR=mat('wall_blush', '#e6d2c6', 0.95),
    trim=mat('trim_white', '#f2ede8', 0.5),
    floor=mat('floor_planks', '#ffffff', 0.7, tex='floor.png', tex_scale=(1, 1)),
    rug=mat('rug', '#ffffff', 1.0, tex='rug.png'),
    cork=mat('cork', '#ffffff', 0.95, tex='cork.png'),
    walnut=mat('walnut', '#4a2f1c', 0.5),
    oak=mat('oak', '#ffffff', 0.45, tex='oak.png'),
    frame=mat('steel_black', '#1d1d1e', 0.45, 0.5),
    black=mat('plastic_black', '#141516', 0.4),
    dark=mat('plastic_dark', '#2b2c2e', 0.55),
    key=mat('keycap', '#3a3b3e', 0.6),
    alu=mat('aluminium', '#8d9094', 0.35, 0.7),
    silver=mat('silver', '#8b8e92', 0.3, 0.7),
    white=mat('ceramic_white', '#f1efea', 0.35),
    shelf=mat('shelf_grey', '#4b4e51', 0.7),
    pot=mat('pot_black', '#262626', 0.6),
    terracotta=mat('terracotta', '#b8673f', 0.85),
    fabric=mat('fabric', '#2b2d31', 0.95),
    paper=mat('paper', '#eeebe6', 0.9),
    amber=mat('amber_glass', '#6e3a14', 0.2),
    mug=mat('mug_yellow', '#ffd84a', 0.35),
    pencil=mat('pencil', '#e9572b', 0.5),
    brass=mat('brass', '#c9a46a', 0.4, 0.6),
    board=mat('board_frame', '#b9bfc3', 0.3, 0.5),
    blind=mat('blind_slat', '#f4efe6', 0.5),
    sill=mat('window_frame', '#f2ede8', 0.4),
    leaf=mat('leaf', '#ffffff', 0.55, vcol=True),
    book_r=mat('book_red', '#c94f3a', 0.7), book_c=mat('book_cream', '#e6dccf', 0.7),
    book_b=mat('book_blue', '#2f5d8a', 0.7), book_y=mat('book_yellow', '#d9a23a', 0.7),
    # emitters, used only while baking
    glow_screen=mat('fx_screen', '#000000', 1, emit='#cfe0ff', strength=2.5),
    glow_laptop=mat('fx_laptop', '#000000', 1, emit='#b8c8ff', strength=1.2),
    glow_lamp=mat('fx_lamp_bulb', '#000000', 1, emit='#ffc27a', strength=25),
    glow_string=mat('fx_string_bulb', '#000000', 1, emit='#ffc27a', strength=25),
    glow_bar=mat('fx_bar', '#000000', 1, emit='#ffe2b8', strength=12),
    ceiling=mat('ceiling', '#efe9e2', 0.9),
    door=mat('door_white', '#f4f0ea', 0.45),
    sofa=mat('sofa_sage', '#5f6f60', 0.95),
    cushion_y=mat('cushion_yellow', '#e8b83a', 0.95),
    cushion_t=mat('cushion_teal', '#2f8f9a', 0.95),
    rug2=mat('rug_kilim', '#ffffff', 1.0, tex='rug2.png'),
    prints=[mat(f'print_{i}', '#ffffff', 0.8, tex=f'print{i}.png') for i in range(4)],
    glow_pendant=mat('fx_pendant_bulb', '#000000', 1, emit='#ffc98a', strength=0),
    glow_floor=mat('fx_floor_bulb', '#000000', 1, emit='#ffc98a', strength=0),
)
CAPS = [mat('cap_%d' % i, c, 0.6) for i, c in enumerate(['#d8d4cc', '#9c9a96', '#c9473a', '#2f8f9a', '#2f5d8a', '#e6b33c'])]

# ---------------------------------------------------------------- mesh helpers (web coordinates)
def tmat(pos, rot=(0, 0, 0)):
    # three.js Euler 'XYZ' (matrix Rx*Ry*Rz) == Blender Euler 'ZYX'
    return Matrix.Translation(Vector(pos)) @ Euler(rot, 'ZYX').to_matrix().to_4x4()

def finish(name, bm, material, group, flat=True):
    me = bpy.data.meshes.new(name)
    bmesh.ops.transform(bm, matrix=CONV, verts=bm.verts)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = not flat
    ob = bpy.data.objects.new(name, me)
    COLL.objects.link(ob)
    if isinstance(material, list):
        for m_ in material:
            me.materials.append(m_)
    else:
        me.materials.append(material)
    ob['group'] = group
    return ob

def new_bm(uv=True):
    bm = bmesh.new()
    if uv:
        bm.loops.layers.uv.new('UVMap')
    return bm

def box(name, size, pos, material, group='desk', rot=(0, 0, 0), bevel=0.006, uv_scale=None, uv_front=False, uv_side=False):
    bm = new_bm()
    bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    b = min(bevel, min(size) * 0.45)
    if b > 0.0005:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type='OFFSET', segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    if uv_scale:  # planar UVs from the top (x, z), for textured tops
        uvl = bm.loops.layers.uv.active
        for f in bm.faces:
            for l in f.loops:
                co = l.vert.co
                if uv_side:  # seen from +x: u runs along -z, v along y
                    l[uvl].uv = ((size[2] / 2 - co.z) / uv_scale[0], (co.y + size[1] / 2) / uv_scale[1])
                    continue
                v = co.y + size[1] / 2 if uv_front else co.z + size[2] / 2
                l[uvl].uv = ((co.x + size[0] / 2) / uv_scale[0], v / uv_scale[1])
    bmesh.ops.transform(bm, matrix=tmat(pos, rot), verts=bm.verts)
    return finish(name, bm, material, group)

def cyl(name, rt, rb, h, pos, material, group='desk', rot=(0, 0, 0), seg=32, caps=True):
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=rb, radius2=rt, depth=h,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=tmat(pos, rot), verts=bm.verts)
    return finish(name, bm, material, group, flat=False)

def sphere(name, r, pos, material, group='desk', scale=(1, 1, 1)):
    bm = new_bm()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=r, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(pos), verts=bm.verts)
    return finish(name, bm, material, group, flat=False)

def rod(name, a, b, r, material, group='desk'):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = Vector((0, 1, 0)).rotation_difference(d.normalized())
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=r, radius2=r, depth=d.length,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4(), verts=bm.verts)
    return finish(name, bm, material, group, flat=False)

# ---------------------------------------------------------------- room shell
def build_room():
    # floor with plank UVs (one texture tile = 1.6 m)
    bm = new_bm()
    x0, x1, z0, z1 = -5.12, 1.7, -0.1, 4.76
    vs = [bm.verts.new(v) for v in [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)]]
    f = bm.faces.new(vs[::-1])
    uvl = bm.loops.layers.uv.active
    for l in f.loops:
        l[uvl].uv = (l.vert.co.x / 1.6, l.vert.co.z / 1.6)
    finish('floor', bm, M['floor'], 'room')

    box('wall_left', (6.9, 3.2, 0.1), (-1.75, 1.6, -0.05), M['wallL'], 'room', bevel=0)
    # right wall (x = 1.6) with a window opening: z 2.0..3.5, y 0.95..2.85
    t, cx = 0.12, 1.66
    box('wall_right_a', (t, 3.2, 2.0), (cx, 1.6, 1.0), M['wallR'], 'room', bevel=0)
    box('wall_right_b', (t, 3.2, 1.3), (cx, 1.6, 4.15), M['wallR'], 'room', bevel=0)
    box('wall_right_low', (t, 0.95, 1.5), (cx, 0.475, 2.75), M['wallR'], 'room', bevel=0)
    box('wall_right_high', (t, 0.35, 1.5), (cx, 3.025, 2.75), M['wallR'], 'room', bevel=0)
    # window frame, sill, panes and blinds
    box('win_sill', (0.2, 0.04, 1.6), (1.6, 0.94, 2.75), M['sill'], 'room', bevel=0.008)
    box('win_top', (0.14, 0.05, 1.56), (1.62, 2.86, 2.75), M['sill'], 'room', bevel=0.004)
    for z in (2.0, 3.5):
        box('win_side', (0.14, 1.95, 0.05), (1.62, 1.9, z), M['sill'], 'room', bevel=0.004)
    box('win_mullion', (0.06, 1.9, 0.04), (1.66, 1.9, 2.75), M['sill'], 'room', bevel=0.003)
    box('blind_rail', (0.06, 0.05, 1.5), (1.55, 2.82, 2.75), M['sill'], 'room', bevel=0.004)
    y = 2.76
    while y > 1.35:  # blinds lowered to about two thirds of the window
        box('blind', (0.07, 0.004, 1.46), (1.55, y, 2.75), M['blind'], 'room', rot=(0, 0, -0.35), bevel=0)
        y -= 0.075
    box('blind_bar', (0.05, 0.02, 1.48), (1.55, y, 2.75), M['sill'], 'room', bevel=0.003)
    # skirting and crown
    box('skirt_l', (6.6, 0.1, 0.02), (-1.7, 0.05, 0.01), M['trim'], 'room', bevel=0.003)
    box('skirt_r', (0.02, 0.1, 2.0), (1.59, 0.05, 1.0), M['trim'], 'room', bevel=0.003)
    box('skirt_r2', (0.02, 0.1, 1.1), (1.59, 0.05, 4.05), M['trim'], 'room', bevel=0.003)
    box('crown_r', (0.08, 0.1, 4.0), (1.56, 3.0, 2.0), M['trim'], 'room', bevel=0.01)
    box('crown_l', (6.6, 0.08, 0.08), (-1.7, 3.04, 0.04), M['trim'], 'room', bevel=0.01)
    # rug (textured top)
    box('rug', (2.6, 0.012, 1.7), (-0.35, 0.006, 1.35), M['rug'], 'room', bevel=0.004, uv_scale=(2.6, 1.7))

# ---------------------------------------------------------------- furniture and objects
def build_desk():
    box('desk_top', (3.7, 0.04, 0.8), (-0.35, 0.75, 0.4), M['oak'], bevel=0.008, uv_scale=(1.9, 0.95))
    for x in (-2.05, 1.35):
        box('leg', (0.08, 0.71, 0.08), (x, 0.375, 0.4), M['frame'], bevel=0.008)
        box('foot', (0.08, 0.03, 0.72), (x, 0.015, 0.4), M['frame'], bevel=0.008)
    box('rail', (3.3, 0.05, 0.06), (-0.35, 0.7, 0.4), M['frame'], bevel=0.006)
    box('controller', (0.12, 0.02, 0.06), (1.2, 0.735, 0.79), M['black'], bevel=0.004)

    # monitor (screen surface is drawn by the website)
    box('monitor', (0.96, 0.48, 0.03), (-0.3, 1.17, 0.2), M['black'], bevel=0.008)
    box('screen_fx', (0.92, 0.44, 0.002), (-0.3, 1.17, 0.2155), M['glow_screen'], 'fx', bevel=0)
    box('mon_neck', (0.06, 0.3, 0.04), (-0.3, 0.92, 0.16), M['frame'], bevel=0.006)
    box('mon_base', (0.3, 0.015, 0.2), (-0.3, 0.777, 0.2), M['frame'], bevel=0.005)
    box('lightbar', (0.5, 0.03, 0.04), (-0.25, 1.43, 0.2), M['silver'], bevel=0.008)
    box('lightbar_fx', (0.46, 0.004, 0.02), (-0.25, 1.414, 0.22), M['glow_bar'], 'fx', bevel=0)
    box('webcam', (0.09, 0.05, 0.05), (-0.66, 1.435, 0.21), M['black'], bevel=0.012)
    cyl('lens', 0.016, 0.016, 0.01, (-0.66, 1.435, 0.237), mat('lens', '#5b8fd6', 0.15), rot=(math.pi / 2, 0, 0))

    # laptop on stand (screen surface drawn by the website)
    L = tmat((-1.45, 0.86, 0.42), (0.2, 0.25, 0))
    def lap_box(name, size, pos, material, rot=(0, 0, 0), group='desk', bevel=0.004):
        bm = new_bm(); bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        b = min(bevel, min(size) * 0.45)
        if b > 0.0005:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type='OFFSET', segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.transform(bm, matrix=L @ tmat(pos, rot), verts=bm.verts)
        return finish(name, bm, material, group)
    lap_box('lap_base', (0.5, 0.016, 0.34), (0, 0, 0), M['alu'])
    lid = tmat((0, 0.008, -0.17), (-0.25, 0, 0))
    bm = new_bm(); bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector((0.5, 0.32, 0.01)), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, offset_type='OFFSET', segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=L @ lid @ tmat((0, 0.16, 0)), verts=bm.verts)
    finish('lap_lid', bm, M['alu'], 'desk')
    bm = new_bm(); bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector((0.46, 0.29, 0.001)), verts=bm.verts)
    bmesh.ops.transform(bm, matrix=L @ lid @ tmat((0, 0.165, 0.0056)), verts=bm.verts)
    finish('lap_screen_fx', bm, M['glow_laptop'], 'fx')
    box('stand_l', (0.04, 0.1, 0.25), (-1.62, 0.8, 0.42), M['frame'], rot=(0, 0.25, 0))
    box('stand_r', (0.04, 0.1, 0.25), (-1.27, 0.8, 0.33), M['frame'], rot=(0, 0.25, 0))

    # keyboard, keys, wrist rest, mouse
    box('keyboard', (0.44, 0.022, 0.14), (-0.3, 0.781, 0.56), M['dark'], bevel=0.006)
    for r_ in range(4):
        for c in range(15):
            box('key', (0.022, 0.008, 0.022), (-0.496 + c * 0.028, 0.795, 0.505 + r_ * 0.028), M['key'], bevel=0.002)
    box('wrist', (0.44, 0.018, 0.06), (-0.3, 0.779, 0.66), M['dark'], bevel=0.008)
    box('mousepad', (0.34, 0.004, 0.27), (0.32, 0.772, 0.52), mat('pad', '#181818', 0.95), bevel=0.0015)
    sphere('mouse', 0.03, (0.34, 0.786, 0.52), mat('mouse', '#3d3f42', 0.45), scale=(1.1, 0.6, 1.7))
    cyl('pencil', 0.004, 0.004, 0.17, (-0.8, 0.786, 0.62), M['pencil'], rot=(0, 0.9, math.pi / 2), seg=6)
    box('earbuds', (0.05, 0.022, 0.04), (-0.95, 0.782, 0.22), mat('earbuds', '#f5f5f5', 0.3), bevel=0.01)
    cyl('bottle', 0.022, 0.022, 0.09, (0.72, 0.815, 0.1), M['amber'])
    cyl('bottle_cap', 0.012, 0.012, 0.02, (0.72, 0.87, 0.1), M['black'])
    box('phone_stand', (0.11, 0.012, 0.11), (-0.75, 0.776, 0.25), M['frame'], bevel=0.004)
    box('phone_back', (0.008, 0.14, 0.09), (-0.72, 0.84, 0.22), M['frame'], rot=(0, 0, -0.4), bevel=0.003)
    box('planter', (0.3, 0.14, 0.1), (0.45, 0.84, 0.12), M['white'], bevel=0.008)

    # sketchbook, tablet, mug
    box('sketchbook', (0.34, 0.006, 0.15), (-0.86, 0.774, 0.6), M['dark'], rot=(0, 0.18, 0), bevel=0.002)
    box('tablet', (0.3, 0.01, 0.2), (0.86, 0.775, 0.48), mat('tablet', '#1c1c1e', 0.5), rot=(0, -0.12, 0), bevel=0.006)
    cyl('tablet_pen', 0.005, 0.004, 0.15, (0.95, 0.787, 0.56), M['black'], rot=(0, -0.6, math.pi / 2), seg=8)
    cyl('mug', 0.04, 0.036, 0.1, (1.16, 0.82, 0.6), M['mug'])
    cyl('coffee', 0.034, 0.034, 0.002, (1.16, 0.866, 0.6), mat('coffee', '#3a1f10', 0.15))
    for (a, b) in [((1.196, 0.85, 0.6), (1.222, 0.84, 0.6)), ((1.222, 0.84, 0.6), (1.222, 0.8, 0.6)), ((1.222, 0.8, 0.6), (1.196, 0.79, 0.6))]:
        rod('mug_handle', a, b, 0.007, M['mug'])

    # desk lamp
    base, elbow, head = (1.22, 0.79, 0.24), (1.12, 1.18, 0.22), (0.9, 1.25, 0.32)
    cyl('lamp_base', 0.07, 0.075, 0.022, (1.22, 0.781, 0.24), M['black'])
    rod('lamp_arm1', base, elbow, 0.008, M['frame'])
    rod('lamp_arm2', elbow, head, 0.008, M['frame'])
    sphere('lamp_joint', 0.014, elbow, M['frame'])
    sh = tmat(head, (0.35, 0, -0.55))
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=32, radius1=0.085, radius2=0.028, depth=0.12,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=sh @ tmat((0, -0.05, 0)), verts=bm.verts)
    finish('lamp_shade', bm, M['black'], 'desk', flat=False)
    p = sh @ Vector((0, -0.07, 0))
    sphere('lamp_bulb_fx', 0.022, tuple(p), M['glow_lamp'], 'fx')

    # cork pinboard for the About section (the pinned photo, cards and tags are drawn by the website)
    box('pinboard_frame', (1.06, 1.06, 0.03), (0.12, 1.93, 0.015), M['walnut'], bevel=0.008)
    box('pinboard_cork', (1.0, 1.0, 0.006), (0.12, 1.93, 0.03), M['cork'], bevel=0, uv_scale=(1.0, 1.0), uv_front=True)

    # left-wall cubbies, books, pots
    def cubby(x, y, s):
        d = 0.16
        box('cubby', (s, 0.025, d), (x, y - s / 2, d / 2), M['shelf'], bevel=0.004)
        box('cubby', (s, 0.025, d), (x, y + s / 2, d / 2), M['shelf'], bevel=0.004)
        box('cubby', (0.025, s, d), (x - s / 2, y, d / 2), M['shelf'], bevel=0.004)
        box('cubby', (0.025, s, d), (x + s / 2, y, d / 2), M['shelf'], bevel=0.004)
    cubby(-1.75, 1.6, 0.3); cubby(-1.25, 2.1, 0.32); cubby(-0.6, 2.45, 0.34)
    for i, m_ in enumerate([M['book_r'], M['book_c'], M['book_b'], M['book_y']]):
        box('book', (0.035, 0.18 - i * 0.015, 0.12), (-1.84 + i * 0.04, 1.54 - i * 0.007, 0.08), m_, bevel=0.003)
    cyl('pot', 0.08, 0.06, 0.13, (-1.25, 2.0, 0.1), M['pot'])
    cyl('pot', 0.08, 0.06, 0.13, (-0.6, 2.6, 0.1), M['pot'])

    # right-wall shelves
    box('shelf_r1', (0.17, 0.03, 0.72), (1.515, 2.15, 0.75), mat('shelf_black', '#1e1e1f', 0.5), bevel=0.005)
    box('kbd_spare', (0.03, 0.12, 0.44), (1.57, 2.23, 0.62), mat('kbd_black', '#1a1b1d', 0.5), rot=(0, 0, 0.12), bevel=0.006)
    cyl('pot_r1', 0.055, 0.045, 0.1, (1.52, 2.215, 1.0), M['white'])
    box('shelf_r2', (0.15, 0.03, 0.62), (1.525, 1.84, 1.56), mat('shelf_black', '#1e1e1f', 0.5), bevel=0.005)
    box('kbd_color', (0.025, 0.13, 0.34), (1.575, 1.92, 1.62), mat('kbd_grey', '#2a2b2e', 0.5), rot=(0, 0, 0.15), bevel=0.005)
    for r_ in range(4):
        for c in range(10):
            box('cap', (0.01, 0.022, 0.022), (1.555 - r_ * 0.004, 1.875 + r_ * 0.027, 1.475 + c * 0.029),
                CAPS[(r_ * 3 + c * 7 + (2 if c == 9 else 0)) % 6], rot=(0, 0, 0.15), bevel=0.002)
    cyl('pot_r2', 0.05, 0.04, 0.09, (1.52, 1.9, 1.33), M['white'])
    box('art_frame', (0.02, 0.48, 0.36), (1.585, 1.6, 0.38), mat('frame_black', '#151515', 0.5), bevel=0.004)
    box('cal_hook', (0.03, 0.06, 0.03), (1.58, 1.65, 1.25), M['trim'], bevel=0.008)

    # sticky-note board frame (the notes are drawn by the website)
    box('board_frame', (1.36, 1.0, 0.025), (-2.75, 1.55, 0.013), M['board'], bevel=0.006)

    # floor pot for the snake plant
    cyl('floor_pot', 0.17, 0.13, 0.38, (1.18, 0.19, 2.1), M['terracotta'], seg=40)
    cyl('floor_soil', 0.16, 0.16, 0.01, (1.18, 0.375, 2.1), mat('soil', '#2a1d14', 0.95), seg=40)

    # string-light bulbs glow while baking (the website draws the visible bulbs and wire)
    x0, x1, top, sag = -3.45, -1.55, 2.74, 0.16
    for i in range(15):
        t = (i + 0.5) / 15
        sphere('bulb_fx', 0.013, (x0 + (x1 - x0) * t, top - sag * (1 - (2 * t - 1) ** 2) - 0.02, 0.07), M['glow_string'], 'fx')

    # office chair
    C = tmat((0.3, 0, 1.3), (0, -0.45, 0))
    def cbox(name, size, pos, material, rot=(0, 0, 0), bevel=0.01):
        bm = new_bm(); bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        b = min(bevel, min(size) * 0.45)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type='OFFSET', segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.transform(bm, matrix=C @ tmat(pos, rot), verts=bm.verts)
        return finish(name, bm, material, 'desk')
    for i in range(5):
        a = i / 5 * math.pi * 2
        R = Matrix.Rotation(a, 4, 'Y')
        bm = new_bm(); bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
        bmesh.ops.scale(bm, vec=Vector((0.025, 0.025, 0.3)), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=C @ R @ tmat((0, 0.07, 0.15)), verts=bm.verts)
        finish('chair_leg', bm, M['frame'], 'desk')
        bm = new_bm(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.025, calc_uvs=True)
        bmesh.ops.transform(bm, matrix=C @ R @ tmat((0, 0.03, 0.29)), verts=bm.verts)
        finish('caster', bm, M['black'], 'desk', flat=False)
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.03, radius2=0.025, depth=0.34,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=C @ tmat((0, 0.25, 0)), verts=bm.verts)
    finish('chair_post', bm, M['frame'], 'desk', flat=False)
    cbox('chair_seat', (0.5, 0.08, 0.48), (0, 0.46, 0), M['fabric'], bevel=0.03)
    cbox('chair_spine', (0.06, 0.32, 0.04), (0, 0.62, 0.22), M['frame'], bevel=0.008)
    cbox('chair_back', (0.46, 0.5, 0.06), (0, 0.9, 0.26), M['fabric'], rot=(-0.12, 0, 0), bevel=0.025)
    for x in (-0.26, 0.26):
        cbox('arm_post', (0.025, 0.2, 0.025), (x, 0.58, 0.02), M['frame'], bevel=0.005)
        cbox('arm_pad', (0.06, 0.025, 0.24), (x, 0.69, 0.0), M['black'], bevel=0.01)

# ---------------------------------------------------------------- the rest of the room (for the 360 view)
def build_back():
    G = 'back'
    # back wall (z = 4.7), end wall (x = -5.05), ceiling with beams
    box('wall_back', (6.9, 3.2, 0.1), (-1.75, 1.6, 4.75), M['wallR'], G, bevel=0)
    box('wall_end', (0.1, 3.2, 4.9), (-5.1, 1.6, 2.35), M['wallR'], G, bevel=0)
    box('ceiling', (6.9, 0.06, 4.95), (-1.75, 3.23, 2.35), M['ceiling'], G, bevel=0)
    for x in (-3.7, -0.5):
        box('beam', (0.14, 0.16, 4.8), (x, 3.12, 2.35), M['walnut'], G, bevel=0.01)
    box('skirt_b', (6.7, 0.1, 0.02), (-1.75, 0.05, 4.69), M['trim'], G, bevel=0.003)
    box('skirt_e', (0.02, 0.1, 4.6), (-5.04, 0.05, 2.35), M['trim'], G, bevel=0.003)
    box('crown_b', (6.7, 0.08, 0.08), (-1.75, 3.16, 4.66), M['trim'], G, bevel=0.01)
    box('crown_e', (0.08, 0.08, 4.6), (-5.01, 3.16, 2.35), M['trim'], G, bevel=0.01)

    # door on the back wall, near the window corner
    dx = 0.75
    for x in (dx - 0.48, dx + 0.48):
        box('door_frame', (0.06, 2.1, 0.05), (x, 1.05, 4.675), M['trim'], G, bevel=0.006)
    box('door_frame', (1.02, 0.06, 0.05), (dx, 2.11, 4.675), M['trim'], G, bevel=0.006)
    box('door', (0.88, 2.04, 0.04), (dx, 1.03, 4.68), M['door'], G, bevel=0.006)
    for y in (1.55, 0.55):
        box('door_panel', (0.62, 0.8, 0.012), (dx, y, 4.656), M['door'], G, bevel=0.008)
    cyl('door_rose', 0.03, 0.03, 0.01, (dx - 0.34, 1.0, 4.655), M['brass'], G, rot=(math.pi / 2, 0, 0))
    rod('door_lever', (dx - 0.34, 1.0, 4.645), (dx - 0.22, 1.0, 4.64), 0.009, M['brass'], G)

    # walnut bookshelf on the back wall
    bx, bw, bh, bd, bz = -1.5, 1.3, 2.1, 0.32, 4.53
    for x in (bx - bw / 2 + 0.015, bx + bw / 2 - 0.015):
        box('shelf_side', (0.03, bh, bd), (x, bh / 2, bz), M['walnut'], G, bevel=0.004)
    levels = [0.04, 0.5, 0.95, 1.4, 1.85, bh - 0.015]
    for y in levels:
        box('shelf_board', (bw, 0.03, bd), (bx, y, bz), M['walnut'], G, bevel=0.004)
    box('shelf_back', (bw, bh, 0.01), (bx, bh / 2, bz + bd / 2 - 0.005), mat('walnut_dark', '#3a2416', 0.6), G, bevel=0)
    import random
    rr = random.Random(5)
    book_cols = ['#c94f3a', '#e6dccf', '#2f5d8a', '#d9a23a', '#2f8f9a', '#1b1a19', '#7a8f6a', '#b4553a', '#efe6d8']
    for li, y in enumerate(levels[:-1]):
        x = bx - bw / 2 + 0.05
        end = bx + bw / 2 - 0.05
        gap_at = rr.uniform(x + 0.3, end - 0.3)
        while x < end - 0.03:
            if abs(x - gap_at) < 0.12:  # an object instead of books
                if li % 2 == 0:
                    sphere('shelf_vase', 0.06, (x + 0.06, y + 0.075, bz - 0.02), M['white'], G, scale=(1, 1.25, 1))
                else:
                    for k in range(3):  # a small stack lying flat
                        box('book_flat', (0.2, 0.035, 0.15), (x + 0.1, y + 0.033 + k * 0.036, bz - 0.03), mat(f'book_{book_cols[(li + k) % 9]}', book_cols[(li + k) % 9], 0.7), G, rot=(0, rr.uniform(-0.2, 0.2), 0), bevel=0.003)
                x += 0.26
                gap_at = -99
                continue
            w = rr.uniform(0.022, 0.045); h = rr.uniform(0.2, 0.36); dd = rr.uniform(0.17, 0.24)
            c = book_cols[int(rr.random() * len(book_cols))]
            lean = rr.uniform(-0.12, 0.0) if rr.random() < 0.12 else 0
            box('book', (w, h, dd), (x + w / 2, y + 0.015 + h / 2, bz - 0.02), mat(f'book_{c}', c, 0.7), G, rot=(0, 0, lean), bevel=0.003)
            x += w + 0.002
    cyl('shelf_pot', 0.06, 0.05, 0.1, (bx + 0.45, 1.915 + 0.05, bz - 0.03), M['white'], G)

    # sideboard with a record player and a print above, between the bookshelf and the reading corner
    cx_, cz_ = -3.35, 4.46
    box('sideboard', (1.5, 0.62, 0.42), (cx_, 0.39, cz_), M['walnut'], G, bevel=0.01)
    for x in (cx_ - 0.37, cx_ + 0.37):
        box('sideboard_door', (0.72, 0.5, 0.01), (x, 0.4, cz_ - 0.212), mat('walnut_light', '#6b4428', 0.5), G, bevel=0.004)
    for x in (cx_ - 0.65, cx_ + 0.65):
        for z in (cz_ - 0.16, cz_ + 0.16):
            cyl('sideboard_leg', 0.02, 0.014, 0.08, (x, 0.04, z), M['frame'], G, seg=10)
    box('turntable', (0.44, 0.08, 0.34), (cx_ - 0.3, 0.74, cz_ - 0.02), mat('turntable', '#e9e4dc', 0.5), G, bevel=0.012)
    cyl('platter', 0.14, 0.14, 0.01, (cx_ - 0.34, 0.785, cz_ - 0.02), M['black'], G, seg=40)
    cyl('record_label', 0.04, 0.04, 0.002, (cx_ - 0.34, 0.791, cz_ - 0.02), M['cushion_y'], G, seg=24)
    rod('tonearm', (cx_ - 0.13, 0.8, cz_ + 0.09), (cx_ - 0.24, 0.8, cz_ - 0.06), 0.004, M['silver'], G)
    for k, c in enumerate(['#2f5d8a', '#e8b83a', '#c94f3a', '#1b1a19']):
        box('record_sleeve', (0.012, 0.31, 0.31), (cx_ + 0.2 + k * 0.016, 0.86, cz_ - 0.02), mat(f'sleeve_{k}', c, 0.6), G, rot=(0, 0, -0.08), bevel=0.002)
    cyl('sideboard_pot', 0.09, 0.07, 0.16, (cx_ + 0.55, 0.78, cz_ - 0.03), M['terracotta'], G)
    box('wide_frame', (1.1, 0.72, 0.03), (cx_, 1.7, 4.685), mat('frame_black', '#151515', 0.5), G, bevel=0.004)
    box('wide_print', (1.02, 0.64, 0.004), (cx_, 1.7, 4.668), M['prints'][3], G, bevel=0, uv_scale=(1.02, 0.64), uv_front=True)
    # tall print between the bookshelf and the door
    box('tall_frame', (0.5, 0.86, 0.03), (-0.2, 1.62, 4.685), mat('frame_black', '#151515', 0.5), G, bevel=0.004)
    box('tall_print', (0.42, 0.78, 0.004), (-0.2, 1.62, 4.668), M['prints'][1], G, bevel=0, uv_scale=(0.42, 0.78), uv_front=True)

    # reading corner on the end wall: sofa, cushions, side table, arc lamp, rug, gallery
    box('rug_kilim', (2.0, 0.012, 2.8), (-4.0, 0.007, 2.35), M['rug2'], G, bevel=0.004, uv_scale=(2.0, 2.8))
    sx, sz = -4.57, 2.35
    box('sofa_base', (0.86, 0.3, 2.1), (sx, 0.26, sz), M['sofa'], G, bevel=0.04)
    for z in (sz - 0.98, sz + 0.98):
        for x in (sx - 0.36, sx + 0.36):
            cyl('sofa_leg', 0.022, 0.016, 0.1, (x, 0.05, z), M['walnut'], G, seg=12)
    box('sofa_back', (0.2, 0.52, 2.1), (sx - 0.34, 0.63, sz), M['sofa'], G, bevel=0.07)
    for z in (sz - 0.96, sz + 0.96):
        box('sofa_arm', (0.86, 0.24, 0.18), (sx, 0.52, z), M['sofa'], G, bevel=0.07)
    for z in (sz - 0.43, sz + 0.43):
        box('seat_cushion', (0.62, 0.13, 0.84), (sx + 0.09, 0.47, z), M['sofa'], G, bevel=0.05)
        box('back_cushion', (0.17, 0.44, 0.84), (sx - 0.17, 0.75, z), M['sofa'], G, rot=(0, 0, -0.12), bevel=0.07)
    box('pillow', (0.12, 0.34, 0.34), (sx - 0.04, 0.7, sz - 0.78), M['cushion_y'], G, rot=(0, 0.3, -0.18), bevel=0.05)
    box('pillow', (0.12, 0.32, 0.32), (sx - 0.04, 0.69, sz + 0.8), M['cushion_t'], G, rot=(0, -0.3, -0.16), bevel=0.05)
    # side table with a mug and books
    tx, tz = -4.45, 3.78
    cyl('table_top', 0.24, 0.24, 0.03, (tx, 0.55, tz), M['walnut'], G, seg=40)
    cyl('table_leg', 0.025, 0.025, 0.53, (tx, 0.27, tz), M['frame'], G, seg=12)
    cyl('table_foot', 0.16, 0.16, 0.02, (tx, 0.01, tz), M['frame'], G, seg=32)
    box('table_book', (0.22, 0.03, 0.16), (tx + 0.04, 0.58, tz - 0.04), M['book_c'], G, rot=(0, 0.4, 0), bevel=0.003)
    box('table_book', (0.2, 0.025, 0.14), (tx + 0.04, 0.607, tz - 0.04), M['book_b'], G, rot=(0, 0.1, 0), bevel=0.003)
    cyl('table_mug', 0.035, 0.032, 0.085, (tx - 0.1, 0.608, tz + 0.08), M['white'], G)
    # arc floor lamp reaching over the sofa
    lx, lz = -4.75, 0.95
    cyl('lamp_base', 0.16, 0.17, 0.03, (lx, 0.015, lz), M['black'], G, seg=40)
    pts = [(lx, 0.03, lz), (lx, 1.75, lz), (-4.55, 2.03, 1.18), (-4.22, 2.08, 1.52), (-3.98, 1.98, 1.76)]
    for a, b in zip(pts, pts[1:]):
        rod('lamp_arc', a, b, 0.012, M['frame'], G)
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=32, radius1=0.2, radius2=0.05, depth=0.2,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=tmat((-3.98, 1.86, 1.76)), verts=bm.verts)
    finish('lamp_dome', bm, M['black'], G, flat=False)
    sphere('floor_bulb_fx', 0.04, (-3.98, 1.82, 1.76), M['glow_floor'], 'fx')
    # three prints above the sofa, one big canvas on the charcoal wall
    for i, z in enumerate((sz - 0.75, sz, sz + 0.75)):
        box('gallery_frame', (0.03, 0.62, 0.48), (-5.035, 1.72, z), mat('frame_black', '#151515', 0.5), G, bevel=0.004)
        box('gallery_print', (0.004, 0.54, 0.4), (-5.018, 1.72, z), M['prints'][i], G, bevel=0, uv_scale=(0.4, 0.54), uv_side=True)
    box('canvas_frame', (0.9, 0.7, 0.03), (-4.3, 1.65, 0.015), mat('frame_black', '#151515', 0.5), G, bevel=0.004)
    box('canvas_print', (0.84, 0.64, 0.004), (-4.3, 1.65, 0.032), M['prints'][3], G, bevel=0, uv_scale=(0.84, 0.64), uv_front=True)
    # tall plant in the far corner
    cyl('corner_pot', 0.2, 0.15, 0.42, (-4.68, 0.21, 0.42), M['terracotta'], G, seg=40)
    cyl('corner_soil', 0.19, 0.19, 0.01, (-4.68, 0.415, 0.42), mat('soil', '#2a1d14', 0.95), G, seg=40)
    # pendant light over the middle of the room
    rod('pendant_cord', (-2.2, 3.2, 3.0), (-2.2, 2.6, 3.0), 0.004, M['black'], G)
    bm = new_bm()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=0.24, radius2=0.04, depth=0.22,
                          matrix=Matrix.Rotation(math.radians(-90), 4, 'X'), calc_uvs=True)
    bmesh.ops.transform(bm, matrix=tmat((-2.2, 2.5, 3.0)), verts=bm.verts)
    finish('pendant_shade', bm, mat('pendant_brass', '#b8945a', 0.35, 0.7), G, flat=False)
    sphere('pendant_bulb_fx', 0.05, (-2.2, 2.44, 3.0), M['glow_pendant'], 'fx')

# ---------------------------------------------------------------- plants (vertex coloured, lit live in the browser)
def build_plants():
    import colorsys
    s = [11]
    def rnd():
        s[0] = s[0] * 16807 % 2147483647
        return s[0] / 2147483647
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    leaf_pts = [(0, 0), (-0.5, 0.4), (-0.28, 0.52), (-0.34, 0.9), (0, 0.72), (0.34, 0.9), (0.28, 0.52), (0.5, 0.4)]

    def colour(h, s_, l):
        r_, g_, b_ = colorsys.hls_to_rgb(h, l, s_)
        return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in (r_, g_, b_)) + (1.0,)

    def add_face(pts, c):
        vs = [bm.verts.new(p) for p in pts]
        f = bm.faces.new(vs)
        for l in f.loops:
            l[col] = c
        return f

    def leaf(p, r_, sc, c):
        m = Matrix.Translation(Vector(p)) @ Euler(r_, 'ZYX').to_matrix().to_4x4() @ Matrix.Scale(0.075 * sc, 4)
        add_face([m @ Vector((x, y, 0)) for x, y in leaf_pts], c)

    def blade(p, r_, h, c, w=0.006):
        m = Matrix.Translation(Vector(p)) @ Euler(r_, 'ZYX').to_matrix().to_4x4()
        for ang in (0, math.pi / 2):  # two crossed quads, tapering
            R = Matrix.Rotation(ang, 4, 'Y')
            add_face([m @ R @ Vector(v) for v in [(-w / 2, 0, 0), (w / 2, 0, 0), (w * 0.15, h, 0), (-w * 0.15, h, 0)]], c)

    def tuft(x, y, z, n, h, sx, sz, w=0.006, hue=0.27, light=0.25):
        for _ in range(n):
            blade((x + (rnd() - 0.5) * sx, y, z + (rnd() - 0.5) * sz),
                  ((rnd() - 0.5) * 0.35, rnd() * 3, (rnd() - 0.5) * 0.35),
                  h * (0.7 + rnd() * 0.45), colour(hue + rnd() * 0.06, 0.45, light + rnd() * 0.15), w)

    def vine(x, y, z, ln, drift, right=False):
        ph = rnd() * 6
        px, py, pz = x, y, z
        for i in range(ln):
            py -= 0.035
            if right:
                pz += math.sin(i * 0.45 + ph) * 0.012 + drift; px = 1.54 - rnd() * 0.05
            else:
                px += math.sin(i * 0.45 + ph) * 0.012 + drift; pz = 0.04 + rnd() * 0.07
            leaf((px, py, pz),
                 (rnd() * 0.6 - 0.3, (rnd() - 0.5) * 1.4 + (-math.pi / 2 if right else 0), (rnd() - 0.5) * 1.2 + math.pi),
                 0.75 + rnd() * 0.5, colour(0.33 + rnd() * 0.05, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12))
        # stem
    tuft(0.45, 0.9, 0.12, 140, 0.36, 0.26, 0.07)
    tuft(-1.25, 2.06, 0.1, 110, 0.32, 0.1, 0.1)
    for _ in range(9):
        vine(-0.6 + (rnd() - 0.5) * 0.25, 2.66, 0.12, 10 + int(rnd() * 14), (rnd() - 0.5) * 0.02)
    for _ in range(6):
        vine(-0.45 + (rnd() - 0.3) * 0.2, 2.62, 0.1, 6 + int(rnd() * 8), 0.004)
    tuft(1.52, 2.26, 1.0, 40, 0.1, 0.06, 0.06)
    for _ in range(12):
        vine(1.52, 2.15, 0.62 + (rnd() - 0.5) * 0.22, 6 + int(rnd() * 7), (rnd() - 0.5) * 0.01, True)
    tuft(1.52, 1.94, 1.33, 30, 0.09, 0.05, 0.05)
    tuft(1.18, 0.37, 2.1, 26, 0.8, 0.18, 0.18, w=0.05, hue=0.3, light=0.17)  # snake plant
    tuft(-4.68, 0.42, 0.42, 34, 1.1, 0.22, 0.22, w=0.055, hue=0.29, light=0.18)  # corner plant
    tuft(-1.05, 2.01, 4.5, 40, 0.16, 0.08, 0.08)  # little one on the bookshelf
    tuft(-2.8, 0.86, 4.43, 50, 0.22, 0.12, 0.12)  # on the sideboard
    me = bpy.data.meshes.new('live_plants')
    bmesh.ops.transform(bm, matrix=CONV, verts=bm.verts)
    bm.normal_update()
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('live_plants', me)
    COLL.objects.link(ob)
    me.materials.append(M['leaf'])
    ob['group'] = 'live'
    return ob

# ---------------------------------------------------------------- lights, world and time-of-day presets
LIGHT_OUT = os.path.join(ROOT, 'public', 'models', 'light')
L = {}

# Each preset is one lighting mood. The website blends between them by the visitor's local time.
#   sun_dir: direction the sunlight travels FROM (web coordinates); it has to pass through the window
#   (right wall x = 1.6, window z 2.0..3.5, y 0.95..2.85) to reach the room.
PRESETS = {
    'morning': dict(pendant=(0, '#ffc98a'), floorlamp=(0, '#ffc27a'), sun=(10.0, '#fff2e0'), sun_dir=(3.0, 1.7, 3.0), sky=(130, '#cfe0ff'), world=(0.35, '#dfe8ff'),
                    fill=(70, '#f4f6ff'), lamp=(0, '#ffc47a'), string=(0, '#ffb35c'), bulbs=0, bar=(4, '#ffe2b8'), screen=1.5),
    'afternoon': dict(pendant=(0, '#ffc98a'), floorlamp=(10, '#ffc27a'), sun=(12.0, '#ffc98f'), sun_dir=(3.0, 1.2, 3.9), sky=(60, '#bcd0ff'), world=(0.25, '#ffd9b0'),
                      fill=(50, '#ffe6cc'), lamp=(18, '#ffc47a'), string=(14, '#ffb35c'), bulbs=25, bar=(8, '#ffe2b8'), screen=2.5),
    'evening': dict(pendant=(35, '#ffc98a'), floorlamp=(28, '#ffc27a'), sun=(9.0, '#ff8a45'), sun_dir=(3.0, 0.55, 3.6), sky=(35, '#d9a0c8'), world=(0.12, '#ffb38a'),
                    fill=(18, '#ffd0a8'), lamp=(24, '#ffbf70'), string=(22, '#ffa94d'), bulbs=40, bar=(10, '#ffe2b8'), screen=3.0),
    'night': dict(pendant=(50, '#ffc98a'), floorlamp=(36, '#ffc27a'), sun=(1.4, '#9fb6ff'), sun_dir=(3.0, 1.6, 3.4), sky=(8, '#3a4a7a'), world=(0.03, '#2a3350'),
                  fill=(2, '#ffd6a8'), lamp=(30, '#ffbf70'), string=(26, '#ffa94d'), bulbs=45, bar=(12, '#ffe2b8'), screen=4.0),
}

def build_lights():
    world = bpy.data.worlds.new('World'); scene.world = world
    world.use_nodes = True
    L['bg'] = world.node_tree.nodes['Background']

    def light(name, kind, pos, **kw):
        ld = bpy.data.lights.new(name, kind)
        for k, v in kw.items():
            setattr(ld, k, v)
        ob = bpy.data.objects.new(name, ld)
        COLL.objects.link(ob)
        ob.location = CONV @ Vector(pos)
        L[name] = ob
        return ob

    light('sun', 'SUN', SUN, angle=math.radians(0.25))
    sky = light('window_sky', 'AREA', (1.75, 1.9, 2.75), size=1.5, size_y=1.9, shape='RECTANGLE')
    sky.rotation_euler = (CONV.to_3x3() @ Vector((-1, 0, 0))).to_track_quat('-Z', 'Y').to_euler()
    lamp = light('desk_lamp', 'SPOT', (0.86, 1.17, 0.34), spot_size=math.radians(95), spot_blend=0.6, shadow_soft_size=0.02)
    lamp.rotation_euler = ((CONV @ Vector((0.78, 0.77, 0.42))) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    light('string_glow', 'POINT', (-2.5, 2.55, 0.25), shadow_soft_size=0.4)
    bar = light('lightbar', 'AREA', (-0.25, 1.41, 0.24), size=0.45, size_y=0.04, shape='RECTANGLE')
    bar.rotation_euler = (CONV.to_3x3() @ Vector((0, -1, 0.15))).to_track_quat('-Z', 'Y').to_euler()
    fill = light('ceiling_fill', 'AREA', (-0.8, 3.1, 2.0), size=3.0)
    light('pendant', 'POINT', (-2.2, 2.4, 3.0), shadow_soft_size=0.12)
    light('floorlamp', 'POINT', (-3.98, 1.78, 1.76), shadow_soft_size=0.08)
    fill.rotation_euler = (CONV.to_3x3() @ Vector((0, -1, 0))).to_track_quat('-Z', 'Y').to_euler()

def set_light(name, energy, color):
    ld = L[name].data
    ld.energy = energy
    ld.color = srgb(color)[:3]

def emit(material, strength):
    material.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = strength

def apply_preset(name):
    P = PRESETS[name]
    set_light('sun', *P['sun'])
    d = -(CONV.to_3x3() @ Vector(P['sun_dir']))
    L['sun'].rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    set_light('window_sky', *P['sky'])
    set_light('desk_lamp', *P['lamp'])
    set_light('string_glow', *P['string'])
    set_light('lightbar', *P['bar'])
    set_light('ceiling_fill', *P['fill'])
    set_light('pendant', *P['pendant'])
    set_light('floorlamp', *P['floorlamp'])
    emit(M['glow_pendant'], 30 if P['pendant'][0] > 0 else 0)
    emit(M['glow_floor'], 30 if P['floorlamp'][0] > 0 else 0)
    L['bg'].inputs['Strength'].default_value = P['world'][0]
    L['bg'].inputs['Color'].default_value = srgb(P['world'][1])
    emit(M['glow_lamp'], 25 if P['lamp'][0] > 0 else 0)
    emit(M['glow_string'], P['bulbs'])
    emit(M['glow_screen'], P['screen'])
    emit(M['glow_laptop'], P['screen'] * 0.5)

def setup_cycles(samples):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.use_adaptive_sampling = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.35

PREVIEW_CAMS = {
    'main': ((0.95, 1.8, 3.9), (-0.55, 1.4, 0.3)),
    'back': ((-0.2, 1.6, 0.9), (-2.6, 1.3, 4.7)),
    'corner': ((-1.0, 1.6, 2.2), (-5.0, 1.1, 2.0)),
}

def add_camera(view='main'):
    cd = bpy.data.cameras.new('cam_' + view)
    cd.sensor_fit = 'VERTICAL'
    cd.angle_y = math.radians(55 if view != 'main' else 42)
    cam = bpy.data.objects.new('cam_' + view, cd)
    COLL.objects.link(cam)
    p, t = (Vector(v) for v in PREVIEW_CAMS[view])
    cam.location = CONV @ p
    cam.rotation_euler = ((CONV @ t) - (CONV @ p)).to_track_quat('-Z', 'Y').to_euler()
    return cam

# ---------------------------------------------------------------- bake + export
def join_group(group, name):
    obs = [o for o in COLL.objects if o.type == 'MESH' and o.get('group') == group]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob

def unwrap(ob):
    """One lightmap UV layout per object, shared by every lighting preset."""
    me = ob.data
    me.uv_layers.active = me.uv_layers.new(name='BakeUV')
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    for m_ in me.materials:
        nt = m_.node_tree
        n = nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE_TARGET'
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'BakeUV'
        nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])

def bake_into(ob, preset, res, samples):
    img = bpy.data.images.new(f'{preset}_{ob.name}', res, res, float_buffer=True)
    for m_ in ob.data.materials:
        nt = m_.node_tree
        n = nt.nodes['BAKE_TARGET']; n.image = img
        for x in nt.nodes:
            x.select = False
        n.select = True
        nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    scene.cycles.samples = samples
    print(f'[bake] {preset} / {ob.name}: {res}px x {samples} samples ...', flush=True)
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION', 'EMIT'}, margin=6, use_clear=True)
    # save through the scene's view transform (AgX), then soften the noise a little
    path = os.path.join(OUT, f'{preset}_{ob.name}.png')
    img.save_render(path, scene=scene)
    from PIL import Image, ImageFilter
    im = Image.open(path).convert('RGB').filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    os.makedirs(LIGHT_OUT, exist_ok=True)
    jpg = os.path.join(LIGHT_OUT, f'{preset}_{ob.name}.jpg')
    im.save(jpg, quality=85)
    return jpg

def finalize(ob, jpg):
    """Swap to one plain material showing the given baked texture (what the .glb carries by default)."""
    me = ob.data
    m_ = bpy.data.materials.new(ob.name)
    m_.use_nodes = True
    nt = m_.node_tree
    p = nt.nodes.get('Principled BSDF')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(jpg)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 1.0
    me.materials.clear()
    me.materials.append(m_)
    for uv in [u for u in me.uv_layers if u.name != 'BakeUV']:
        me.uv_layers.remove(uv)

def export(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    kw = dict(filepath=GLB, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
              export_image_format='JPEG', export_texcoords=True, export_normals=True, export_materials='EXPORT')
    try:
        bpy.ops.export_scene.gltf(**kw, export_vertex_color='MATERIAL')
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    print('[export]', GLB, os.path.getsize(GLB) // 1024, 'KB', flush=True)

# ---------------------------------------------------------------- main
build_room()
build_desk()
build_back()
plants = build_plants()
build_lights()
CAMS = {v: add_camera(v) for v in PREVIEW_CAMS}
scene.camera = CAMS['main']
presets = [arg('--preset')] if isinstance(arg('--preset'), str) else list(PRESETS)

if arg('--preview'):
    setup_cycles(int(arg('--samples', 24, int)))
    scene.render.resolution_x, scene.render.resolution_y = 960, 600
    scene.cycles.use_denoising = True
    views = [arg('--view')] if isinstance(arg('--view'), str) else ['main']
    for name in presets:
        apply_preset(name)
        for v in views:
            scene.camera = CAMS[v]
            scene.render.filepath = os.path.join(OUT, f'preview_{name}_{v}.png')
            bpy.ops.render.render(write_still=True)
            print('[preview] saved', scene.render.filepath, flush=True)

if arg('--bake'):
    setup_cycles(SAMPLES)
    groups = [join_group(g, 'baked_' + g) for g in ('room', 'desk', 'back')]
    for ob in groups:
        unwrap(ob)
    for name in presets:
        apply_preset(name)
        for ob in groups:
            bake_into(ob, name, RES, SAMPLES)
    default = 'afternoon' if 'afternoon' in presets else presets[0]
    for ob in groups:
        finalize(ob, os.path.join(LIGHT_OUT, f'{default}_{ob.name}.jpg'))
    export(groups + [plants])

if arg('--save'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'studio.blend'))
