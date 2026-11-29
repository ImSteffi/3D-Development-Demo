# Kogu linnaosa Blenderis: paigutus (teed, platsid, krundid) + hallid kastid puuduvate hoonete asemel
# + puud plaani järgi + Päeva tee 5/6/8 päris majad õiges kohas (L-EST ruudustiku järgi).
# Kasutus: blender -b export/linnaosa/linnaosa.blend -P scripts/blender-district-full.py -- <projekti juur> <out.blend> <renderite kaust>
import bpy, bmesh, sys, json, math, os, random
from mathutils import Vector
root, blend, outdir = sys.argv[sys.argv.index('--') + 1:][:3]
J = lambda *p: os.path.join(root, *p)
scene = bpy.context.scene; random.seed(7)
D = json.load(open(J('src', 'district.json'), encoding='utf-8'))
TR = json.load(open(J('export', 'linnaosa', 'trees.json'), encoding='utf-8'))
Tx, Tz = TR['T']                              # linnaosa = krundi lokaalne + T (x ida, z lõuna)
def coll(name):
    c = bpy.data.collections.new(name); scene.collection.children.link(c); return c
def mat(name, col, rough=0.9):
    m = bpy.data.materials.new(name); m.diffuse_color = (*col, 1); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    return m
def prism(name, poly, h, z0, material, c):
    bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in poly]
    try: f = bm.faces.new(vs)
    except Exception: bm.free(); return None
    if f.normal.z < 0: f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(material)
    o = bpy.data.objects.new(name, me); o.location.z = z0; c.objects.link(o); return o
def inside(pt, poly):
    x, y = pt; n = len(poly); r = False
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: r = not r
    return r

# 1) Hallid kastid: kõik planeeritud hooned peale Päeva tee krundi (seal on päris majad)
cb = coll('Hooned_hallid_kastid'); grey = mat('Hoone_hall', (0.55, 0.56, 0.57))
TYPE = {'apartment2': 'korter2k', 'apartment3': 'korter3k', 'rowhouse': 'ridaelamu', 'semi': 'kaksikelamu', 'detached': 'eramu', 'commercial': 'ari', 'kindergarten': 'lasteaed', 'pavilion': 'paviljon'}
nb = 0
for b in D['buildings']:
    if b.get('plot') == D['highlightPlot']['number']: continue
    poly = [(x, -z) for x, z in b['polygon']]
    if prism('Hoone_%03d_%s' % (b['id'], TYPE.get(b['type'], b['type'])), poly, b['height'], 0.05, grey, cb): nb += 1
print('KASTE', nb)

# 2) Päeva tee krunt: muru plaani krundipiiri järgi + päris mudel GLB-st
plot_poly = [(x, -z) for x, z in D['highlightPlot']['polygon']]
cp = coll('Paeva_tee_5_6_8')
prism('Krunt_23_muru', plot_poly, 0.02, 0.12, mat('Krunt_23_muru', (0.42, 0.55, 0.28)), cp)
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=J('export', 'paeva-tee.glb'))
new = [o for o in scene.objects if o not in before]
empty = bpy.data.objects.new('Paeva_tee_asukoht_LEST', None); cp.objects.link(empty); empty.location = (Tx, -Tz, 0.16)
kept = 0
for o in new:
    d = o.dimensions
    drop = o.type != 'MESH' and o.type != 'EMPTY'
    if o.type == 'MESH':
        big = max(d.x, d.y) > 100
        drop = max(d) > 400 or (big and d.z > 2.5) or (big and d.z > 0.5 and d.z < 0.9 and max(d.x, d.y) > 140)   # varjutasand, puud, krundiplaat
    if drop: bpy.data.objects.remove(o, do_unlink=True); continue
    for c in list(o.users_collection): c.objects.unlink(o)
    cp.objects.link(o)
    if o.parent is None: o.parent = empty
    kept += 1
print('PAEVA_TEE objekte', kept)

# 3) Puud: neli mudelit, paigutus plaani puusümbolite järgi
ct = coll('Puud'); bark = mat('Puu_tyvi', (0.23, 0.17, 0.12)); leafs = [mat('Puu_leht_%d' % i, c, 0.8) for i, c in enumerate([(0.22, 0.42, 0.14), (0.28, 0.48, 0.18), (0.18, 0.36, 0.14)])]
needle = mat('Puu_okas', (0.10, 0.26, 0.14), 0.85)
def tree_mesh(name, kind, leaf):
    bm = bmesh.new()
    if kind == 'kuusk':
        bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.16, radius2=0.08, depth=2.2, matrix=__import__('mathutils').Matrix.Translation((0, 0, 1.1)))
        for i, (r, z, hgt) in enumerate([(2.3, 3.0, 3.6), (1.8, 5.0, 3.4), (1.2, 7.0, 3.2)]):
            bmesh.ops.create_cone(bm, cap_ends=True, segments=9, radius1=r, radius2=0.05, depth=hgt, matrix=__import__('mathutils').Matrix.Translation((0, 0, z)))
    else:
        th = 3.4 if kind != 'kask' else 4.6
        bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.2, radius2=0.1, depth=th, matrix=__import__('mathutils').Matrix.Translation((0, 0, th / 2)))
        blobs = {'vaher': [(0, 0, 5.2, 2.5), (1.1, 0.4, 4.4, 1.7), (-1.0, -0.6, 4.6, 1.8), (0.2, -1.0, 6.2, 1.6), (-0.3, 0.9, 6.0, 1.5)],
                 'kask': [(0, 0, 6.6, 1.7), (0.5, 0.3, 5.2, 1.4), (-0.5, -0.3, 5.6, 1.4), (0, 0.2, 8.0, 1.2)],
                 'parn': [(0, 0, 5.0, 2.3), (0, 0, 6.6, 1.8), (0.9, -0.7, 4.3, 1.5), (-0.9, 0.7, 4.4, 1.5)]}[kind]
        for x, y, z, r in blobs:
            g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=__import__('mathutils').Matrix.Translation((x, y, z)))
            for v in g['verts']: v.co += Vector((random.uniform(-.18, .18), random.uniform(-.18, .18), random.uniform(-.14, .14))) * r
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(bark); me.materials.append(leaf)
    for p in me.polygons:
        zc = sum(me.vertices[i].co.z for i in p.vertices) / len(p.vertices); rr = max(abs(me.vertices[i].co.x) + abs(me.vertices[i].co.y) for i in p.vertices)
        p.material_index = 0 if (zc < (2.3 if kind == 'kuusk' else 3.6) and rr < 0.5) else 1
        p.use_smooth = p.material_index == 1 and kind != 'kuusk'
    return me
kinds = [tree_mesh('Puu_vaher', 'vaher', leafs[0]), tree_mesh('Puu_kask', 'kask', leafs[1]), tree_mesh('Puu_parn', 'parn', leafs[2]), tree_mesh('Puu_kuusk', 'kuusk', needle)]
def plant(x, y, r, i):
    w = random.random(); me = kinds[0] if w < .4 else kinds[1] if w < .65 else kinds[2] if w < .88 else kinds[3]
    o = bpy.data.objects.new('Puu_%04d' % i, me); ct.objects.link(o); o.location = (x, y, 0.05)
    s = max(0.7, min(1.6, r / 2.5)) * random.uniform(0.85, 1.15); o.scale = (s, s, s * random.uniform(0.95, 1.2)); o.rotation_euler.z = random.uniform(0, 6.283)
nt = 0
for x, y, r in TR['trees']:
    if inside((x, y), plot_poly): continue            # krundil 23 kasutame arhitekti asendiplaani puid
    plant(x, y, r, nt); nt += 1
ptrees = [(440,108,2.4),(592,152,2.2),(668,268,2.6),(618,298,3.2),(338,410,3.0),(398,546,3.4),(436,566,2.2),(582,540,2.2),(618,576,3.2),(742,300,2.0),(832,380,2.2),(962,388,2.2),(1082,346,2.0),(1096,446,2.2),(916,492,2.6),(962,576,2.4),(884,640,3.2),(1010,692,3.0),(992,748,2.2),(1216,436,2.6),(1216,492,3.0),(1202,546,2.6),(1190,602,2.6),(1182,660,2.4),(1140,782,2.6),(1072,760,2.2),(352,300,2.0),(300,600,2.4),(540,660,2.4),(720,712,2.2),(556,268,2.0),(1132,706,2.2)]
for px, py, r in ptrees:                              # src/three/plot/layout.ts: fromPx
    lx, lz = (px - 35) * 0.1408 - 105, (py - 155) * 0.1408 - 38
    plant(lx + Tx, -(lz + Tz), r, nt); nt += 1
print('PUID', nt)

# 4) Ümbrus, valgus, kaamerad
W, Dp = D['extent']['width'], D['extent']['depth']
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -0.08)); g = bpy.context.object; g.name = 'Ymbrus_maapind'; g.scale = (6000, 6000, 1)
g.data.materials.append(mat('Ymbrus_muru', (0.40, 0.47, 0.27)))
sun = bpy.data.objects.get('Paike'); sun.data.energy = 3.2; sun.data.angle = math.radians(1.5)
world = bpy.data.worlds.new('Taevas'); scene.world = world; world.use_nodes = True
nt_ = world.node_tree; bg = next(n for n in nt_.nodes if n.type == 'BACKGROUND')
sky = nt_.nodes.new('ShaderNodeTexSky')
for k, v in (('sun_elevation', math.radians(38)), ('sun_rotation', math.radians(215)), ('sun_intensity', 0.0), ('sun_disc', False)):
    try: setattr(sky, k, v)
    except Exception as e: print('SKY', k, e)
nt_.links.new(sky.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.06
def camera(name, loc, target, lens):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 8000
    c = bpy.data.objects.new(name, cd); scene.collection.objects.link(c); c.location = loc
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return c
P = Vector((Tx, -Tz, 0))                               # Päeva tee krundi keskkoht
cams = [camera('Kaamera_L1_kogu_linnaosa_lounast', (-80, -1050, 620), (0, -30, 0), 35),
        camera('Kaamera_L2_kogu_linnaosa_edelast', (-950, -820, 520), (-60, -20, 0), 35),
        camera('Kaamera_L3_Paeva_tee_ja_naabrus', (P.x - 210, P.y - 260, 150), (P.x + 20, P.y, 0), 35),
        camera('Kaamera_L4_park_ja_keskus', (-150, -420, 170), (120, -60, 0), 30),
        camera('Kaamera_L5_Paeva_tee_lahedalt', (P.x - 95, P.y - 120, 55), (P.x, P.y - 5, 3), 38)]
r = scene.render; r.engine = 'CYCLES'; r.film_transparent = False; scene.cycles.samples = 48; scene.cycles.use_denoising = True
try: scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = -0.4
except Exception as e: print('VIEW', e)
os.makedirs(outdir, exist_ok=True)
scene.camera = cams[0]; bpy.ops.wm.save_as_mainfile(filepath=blend)
r.resolution_x, r.resolution_y = 1920, 1080
for c in cams:
    scene.camera = c; r.filepath = os.path.join(outdir, c.name + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', c.name)
# pealtvaade võrdluseks plaaniga (sama pikslivõrk)
oc = bpy.data.objects.get('Kaamera_pealtvaade_orto'); scene.camera = oc
L = json.load(open(J('export', 'linnaosa', 'layout.json'), encoding='utf-8')); r.resolution_x, r.resolution_y = L['size_px']
g.hide_render = True; r.film_transparent = True; scene.cycles.samples = 16
r.filepath = os.path.join(outdir, 'pealtvaade_orto.png'); bpy.ops.render.render(write_still=True); print('RENDERED top')
g.hide_render = False; r.film_transparent = False; r.resolution_x, r.resolution_y = 1920, 1080; scene.cycles.samples = 48
scene.camera = cams[0]; bpy.ops.wm.save_mainfile(); print('DONE')
