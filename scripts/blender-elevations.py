# Ortograafilised vaated ühest majast (Päeva tee 6) joonistega võrdlemiseks, täpses mõõtkavas.
# Kasutus: blender -b export/paeva-tee.blend -P scripts/blender-elevations.py -- <väljundkaust> <px/m>
import bpy, sys, math, os
from mathutils import Vector
outdir, ppm = sys.argv[sys.argv.index('--') + 1:][:2]; ppm = float(ppm)
scene = bpy.context.scene
C = Vector((-5.6, -8.3, 0))           # Päeva tee 6 keskpunkt (m)
keep = []
for o in scene.objects:
    if o.type != 'MESH': o.hide_render = True; continue
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    ctr = sum(pts, Vector()) / 8
    near = (Vector((ctr.x, ctr.y, 0)) - C).length < 16 and max(o.dimensions) < 40
    o.hide_render = not near
    if near: keep.append(o.name)
print('KEEP', len(keep))
for o in scene.objects:
    if o.type == 'LIGHT': o.hide_render = False
th = math.radians(-14.51)
s = Vector((math.sin(th), -math.cos(th), 0))      # lõunafassaadi normaal
e = Vector((math.cos(th), math.sin(th), 0))       # idasuund piki maja
W, H = 36.0, 13.0                                   # kaadri suurus meetrites
r = scene.render; r.resolution_x, r.resolution_y = int(W * ppm), int(H * ppm); r.resolution_percentage = 100
r.film_transparent = True; r.image_settings.color_mode = 'RGBA'
try:
    r.engine = 'BLENDER_WORKBENCH'
    sh = scene.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_shadows = False; sh.show_cavity = True
    try: sh.show_object_outline = True
    except Exception: pass
except Exception as ex:
    print('WB', ex); r.engine = 'CYCLES'; scene.cycles.samples = 24
os.makedirs(outdir, exist_ok=True)
for name, d in (('lounast', s), ('pohjast', -s), ('idast', e), ('laanest', -e)):
    cd = bpy.data.cameras.new('Orto_' + name); cd.type = 'ORTHO'; cd.ortho_scale = W; cd.clip_end = 400
    cam = bpy.data.objects.new('Orto_' + name, cd); scene.collection.objects.link(cam)
    cam.location = C + d * 80 + Vector((0, 0, H / 2 - 1.5))
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam; r.filepath = os.path.join(outdir, 'orto_' + name + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', name)
