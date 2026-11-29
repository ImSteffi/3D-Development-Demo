# Lisab tänavapoolsed (põhjast lõunasse vaatavad) kaamerad ja renderdab need.
# Kasutus: blender -b export/paeva-tee.blend -P scripts/blender-street-cams.py -- <out.blend> <renderite kaust>
import bpy, sys, math, os
from mathutils import Vector
blend, outdir = sys.argv[sys.argv.index('--') + 1:][:2]
scene = bpy.context.scene
C = Vector((-5, -6, 3))                      # krundi keskosa, majade kõrgusel
n = Vector((0.375, 0.927, 0)).normalized()   # tänava poole (risti krundisisese teega)
def rot(v, deg):
    a = math.radians(deg); return Vector((v.x * math.cos(a) - v.y * math.sin(a), v.x * math.sin(a) + v.y * math.cos(a), 0))
def camera(name, loc, target, lens):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 3000
    c = bpy.data.objects.new(name, cd); scene.collection.objects.link(c); c.location = loc
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return c
V = [  # nimi, suund (kraadi tänava ristsuunast), kaugus, kõrgus, sihtmärgi nihe piki teed, lääts
    ('T1_tanavalt_otse',          0, 118, 22,   0, 30),
    ('T2_tanavalt_madalamalt',    0, 105, 11,   0, 30),
    ('T3_tanavalt_korgemalt',     0, 125, 38,   0, 32),
    ('T4_tanavalt_idast_viltu', -24, 120, 22,   0, 30),
    ('T5_tanavalt_laanest_viltu', 24, 120, 22,   0, 30),
    ('T6_tanavalt_lahemalt',      0,  82, 14,   0, 24),
    ('T7_tanavalt_lai',           0, 150, 26,   0, 28),
    ('T8_silmakorguselt_teelt',   0,  70, 2.2,  0, 22),
]
cams = []
for name, deg, dist, h, shift, lens in V:
    d = rot(n, deg); loc = Vector((C.x, C.y, 0)) + d * dist + Vector((0, 0, h))
    cams.append(camera('Kaamera_' + name, loc, C, lens))
r = scene.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1600, 900; r.film_transparent = False
scene.cycles.samples = 40; os.makedirs(outdir, exist_ok=True)
scene.camera = cams[0]; bpy.ops.wm.save_as_mainfile(filepath=blend)
for c in cams:
    scene.camera = c; r.filepath = os.path.join(outdir, c.name + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', c.name)
scene.camera = cams[0]; bpy.ops.wm.save_mainfile(); print('DONE')
