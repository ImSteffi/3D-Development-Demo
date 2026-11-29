# Ehitab veebimudeli GLB-st Blenderi stseeni: import, maapind, päike, taevas, kaamerad, renderid.
# Kasutus: blender -b -P scripts/blender-scene.py -- <in.glb> <out.blend> <renderite kaust>
import bpy, sys, math, os
from mathutils import Vector
glb, blend, outdir = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
scene = bpy.context.scene
for o in list(scene.objects):
    if o.type in {'CAMERA', 'LIGHT'}: bpy.data.objects.remove(o, do_unlink=True)
for o in [o for o in scene.objects if o.type == 'MESH' and max(o.dimensions) > 400]:
    bpy.data.objects.remove(o, do_unlink=True)   # veebilehe varjupüüdja tasapind
meshes = [o for o in scene.objects if o.type == 'MESH']
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (lo + hi) / 2
print('MESHES', len(meshes), 'BBOX', tuple(round(v, 1) for v in lo), tuple(round(v, 1) for v in hi))
for o in sorted(meshes, key=lambda o: -max(o.dimensions))[:40]:
    print('OBJ', o.name, tuple(round(v, 1) for v in o.dimensions), tuple(round(v, 1) for v in (o.matrix_world @ Vector(o.bound_box[0]))), [m.name for m in o.data.materials][:3])

# Maapind ümber krundi
bpy.ops.mesh.primitive_plane_add(size=1200, location=(ctr.x, ctr.y, -0.03))
ground = bpy.context.object; ground.name = 'Ymbrus_maapind'
gm = bpy.data.materials.new('Muru_ymbrus'); gm.use_nodes = True
bsdf = next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = (0.36, 0.45, 0.22, 1); bsdf.inputs['Roughness'].default_value = 0.95
ground.data.materials.append(gm)

# Päike edelast (pärastlõuna) + taevas
bpy.ops.object.light_add(type='SUN', location=(ctr.x, ctr.y, 80))
sun = bpy.context.object; sun.name = 'Paike'; sun.data.energy = 3.2; sun.data.angle = math.radians(1.5)
sun.rotation_euler = (math.radians(52), 0, math.radians(-125))   # valgus langeb edelast kirdesse
world = bpy.data.worlds.new('Taevas'); scene.world = world; world.use_nodes = True
nt = world.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
try:
    sky = nt.nodes.new('ShaderNodeTexSky')
    for k, v in (('sun_elevation', math.radians(38)), ('sun_rotation', math.radians(215)), ('sun_intensity', 0.0), ('sun_disc', False)):
        try: setattr(sky, k, v)
        except Exception as e: print('SKYATTR', k, e)
    nt.links.new(sky.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.06
    print('SKY', sky.sky_type)
except Exception as e:
    print('SKYFAIL', e); bg.inputs['Color'].default_value = (0.55, 0.7, 0.95, 1); bg.inputs['Strength'].default_value = 1.0

def camera(name, loc, target, lens):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 3000
    c = bpy.data.objects.new(name, cd); scene.collection.objects.link(c)
    c.location = loc
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return c
span = max(hi.x - lo.x, hi.y - lo.y)
# Koordinaadid: +X ida, +Y põhi, Z üles (m). Majad: P5 ~(-45, 5), P6 ~(-6, -8), P8 ~(40, -24); terrassid vaatavad lõunasse.
VIEWS = [
    ('01_ylevaade_edelast',     (ctr.x - span * 0.55, ctr.y - span * 0.72, span * 0.42), (ctr.x, ctr.y - 6, 2), 40),
    ('02_ylevaade_kagust',      (ctr.x + span * 0.62, ctr.y - span * 0.66, span * 0.40), (ctr.x, ctr.y - 4, 2), 40),
    ('03_ylevaade_pohjast',     (ctr.x - 18, ctr.y + span * 0.78, span * 0.36), (ctr.x, ctr.y - 6, 2), 38),
    ('04_otse_ylevalt',         (ctr.x, ctr.y, span * 1.25), (ctr.x, ctr.y + 0.01, 0), 40),
    ('05_kolm_maja_reas_laanest', (-98, -30, 13), (8, -16, 4), 50),
    ('06_hoovist_silmakorguselt', (-14, -50, 1.7), (-5, -9, 4.2), 28),
    ('07_terrass_lahedalt',     (2, -33, 2.3), (-9, -15, 3.4), 32),
    ('08_tanavalt_sissepaasud', (-22, 24, 1.7), (-6, -2, 3.6), 26),
    ('09_paeva_tee_5_edelast',  (-78, -24, 9), (-45, 5, 4), 35),
    ('10_paeva_tee_8_kagust',   (72, -52, 8), (40, -24, 4), 35),
    ('11_valistrepp_ja_otsasein', (26, 2, 4.5), (6, -9, 3.6), 30),
    ('12_hoovist_madal_droon',  (-36, -52, 5.5), (-5, -10, 4.5), 32),
]
cams = [camera('Kaamera_' + n, loc, tgt, lens) for n, loc, tgt, lens in VIEWS]

r = scene.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1600, 900; r.resolution_percentage = 100; r.film_transparent = False
cy = scene.cycles; cy.samples = 40; cy.use_denoising = True
try: scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('VIEW', e)
scene.view_settings.exposure = -0.4
os.makedirs(outdir, exist_ok=True)
scene.camera = cams[0]
try: bpy.ops.file.pack_all()
except Exception as e: print('PACK', e)
bpy.ops.wm.save_as_mainfile(filepath=blend)
for c in cams:
    scene.camera = c; r.filepath = os.path.join(outdir, c.name + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', r.filepath)
scene.camera = cams[0]; bpy.ops.wm.save_mainfile()
print('DONE')
