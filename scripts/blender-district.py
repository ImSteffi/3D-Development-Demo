# Ehitab linnaosa paigutuse (teed, platsid, krundid — ilma hooneteta) Blenderisse mõõtkavas 1 ühik = 1 m.
# Kasutus: blender -b -P scripts/blender-district.py -- <layout.json> <pohijoonis.jpg> <out.blend> <render.png>
import bpy, sys, json, math, os
from mathutils import Vector
jpath, plan, blend, rpath = sys.argv[sys.argv.index('--') + 1:][:4]
L = json.load(open(jpath, encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = bpy.data.collections.new('Linnaosa_paigutus'); scene.collection.children.link(coll)
for c in L['classes']:
    cu = bpy.data.curves.new(c['name'], 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for poly in c['polygons']:
        sp = cu.splines.new('POLY'); sp.points.add(len(poly) - 1)
        for p, (x, y) in zip(sp.points, poly): p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new(c['name'] + '_kõver', cu); scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.name = c['name']
    ob = bpy.data.objects.new(c['name'], me); coll.objects.link(ob); ob.location.z = c['z']
    bpy.data.objects.remove(tmp, do_unlink=True)
    m = bpy.data.materials.new(c['name']); m.diffuse_color = (*c['color'], 1); m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*c['color'], 1); bsdf.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
    print('OBJ', c['name'], len(me.polygons), 'tahku')
W, D = L['extent']['width'], L['extent']['depth']
# Alusplaan täpses mõõdus (võrdluseks; renderis peidetud)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -0.05))
ref = bpy.context.object; ref.name = 'Pohijoonis_alus_1-1500'; ref.scale = (W, D, 1); ref.hide_render = True
rm = bpy.data.materials.new('Pohijoonis'); rm.use_nodes = True
tex = rm.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(plan)
b = next(n for n in rm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); rm.node_tree.links.new(tex.outputs['Color'], b.inputs['Base Color'])
ref.data.materials.append(rm)
# 100 m mõõtkavajoon kontrolliks
bpy.ops.mesh.primitive_cube_add(size=1, location=(-W / 2 + 80, -D / 2 + 30, 0.5)); bar = bpy.context.object
bar.name = 'Moodulatt_100m'; bar.scale = (100, 3, 1)
bm = bpy.data.materials.new('Moodulatt'); bm.diffuse_color = (0.05, 0.05, 0.05, 1); bar.data.materials.append(bm)
bpy.ops.object.light_add(type='SUN', location=(0, 0, 300)); sun = bpy.context.object; sun.name = 'Paike'
sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(-125))
cd = bpy.data.cameras.new('Kaamera_pealtvaade_orto'); cd.type = 'ORTHO'; cd.ortho_scale = W; cd.clip_end = 5000
cam = bpy.data.objects.new('Kaamera_pealtvaade_orto', cd); scene.collection.objects.link(cam); cam.location = (0, 0, 1000)
pc = bpy.data.cameras.new('Kaamera_linnulennult'); pc.lens = 35; pc.clip_end = 6000
pcam = bpy.data.objects.new('Kaamera_linnulennult', pc); scene.collection.objects.link(pcam)
pcam.location = (-250, -1150, 750); pcam.rotation_euler = (Vector((0, -40, 0)) - pcam.location).to_track_quat('-Z', 'Y').to_euler()
r = scene.render; r.resolution_x, r.resolution_y = L['size_px']; r.resolution_percentage = 100; r.film_transparent = True
r.image_settings.color_mode = 'RGBA'
r.engine = 'BLENDER_WORKBENCH'; sh = scene.display.shading; sh.light = 'FLAT'; sh.color_type = 'MATERIAL'
try: scene.view_settings.view_transform = 'Standard'
except Exception as e: print('VT', e)
try: scene.display.render_aa = 'OFF'
except Exception as e: print('AA', e)
scene.camera = cam
try: bpy.ops.file.pack_all()
except Exception as e: print('PACK', e)
bpy.ops.wm.save_as_mainfile(filepath=blend)
r.filepath = rpath; bpy.ops.render.render(write_still=True)
scene.camera = pcam; r.resolution_x, r.resolution_y = 1920, 1080; sh.light = 'STUDIO'; r.film_transparent = False
r.filepath = rpath.replace('.png', '_linnulennult.png'); bpy.ops.render.render(write_still=True)
scene.camera = cam; bpy.ops.wm.save_mainfile(); print('DONE')
