# Paneb export/tekstuurid/ 1:1 tekstuurid Päeva tee mudelile. UV-d arvutatakse iga tahu tasandis meetrites
# (u = horisontaalne, v = üles / kallet mööda), nii et tekstuuri mõõtkava on igal pinnal täpne.
# Kasutus: blender -b export/paeva-tee-kaamerad.blend -P scripts/blender-apply-textures.py -- <tekstuuride kaust> <out.blend> <renderite kaust>
import bpy, bmesh, sys, json, os
from mathutils import Vector
tdir, blend, outdir = sys.argv[sys.argv.index('--') + 1:][:3]
M = {m['nimi']: m for m in json.load(open(os.path.join(tdir, 'materjalid.json'), encoding='utf-8'))['materjalid']}
# GLB materjal -> tekstuur (tuvastatud värvi ja kasutuskoha järgi; kehtib scripts/export-glb.mjs ekspordile)
MAP = {
    'Material_15': 'laudis_A_mand_helepruun', 'Material_23': 'laudis_A_pahkel_tumepruun', 'Material_24': 'laudis_A_tamm_pruun',
    'Material_19': 'laudis_B_must_kattev', 'Material_16': 'katusekivi_C_sile_betoon_must',
    'Material_13': 'fassaadiplaat_D_patina_P045_keskmine_hall', 'Material_17': 'sokliplaat_E_patina_P070_tumehall',
    'Material_14': 'liimpuit_F_RAL7024_kattev', 'Material_20': 'terrassilaud_puit', 'Material_21': 'betoon_aarekivi_hall',
    'Material_0': 'muru', 'Material_7': 'niit_rohttaimestik', 'Material_3': 'asfalt_soidutee', 'Material_4': 'sillutiskivi_hall_200x100',
    'Material_5': 'murukivi_600x400', 'Material_6': 'sillutiskivi_punane_200x100', 'Material_11': 'graniitsoelmed_jalgtee',
    'Material_8': 'puukoor_kask', 'Muru_ymbrus': 'muru',
    # linnaosa fail (scripts/blender-district-full.py)
    'Teed_ja_parklad': 'asfalt_soidutee', 'Konniteed': 'sillutiskivi_hall_200x100', 'Haljasalad': 'muru',
    'Ymbrus_muru': 'muru', 'Krunt_23_muru': 'muru', 'Puu_tyvi': 'puukoor_mand',
}
def make(tex):
    m = M[tex]; mat = bpy.data.materials.new('T_' + tex); mat.use_nodes = True; nt = mat.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    uv = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / m['laius_m'], 1 / m['korgus_m'], 1)
    nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    def img(suffix, noncolor):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(tdir, tex + suffix), check_existing=True)
        if noncolor: n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); return n
    alb = img('_albedo.jpg', False).outputs['Color']
    if tex in ('muru', 'niit_rohttaimestik'):       # suure mastaabiga tooni varieerumine murrab kordumise (mõõtkava ei muutu)
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.09; nz.inputs['Detail'].default_value = 5
        nt.links.new(uv.outputs['Object'], nz.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.3; mr.inputs['From Max'].default_value = 0.7; mr.inputs['To Min'].default_value = 0.8; mr.inputs['To Max'].default_value = 1.1
        hs = nt.nodes.new('ShaderNodeHueSaturation'); nt.links.new(nz.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs[0], hs.inputs['Value']); nt.links.new(alb, hs.inputs['Color']); alb = hs.outputs['Color']
    nt.links.new(alb, b.inputs['Base Color'])
    nt.links.new(img('_rough.jpg', True).outputs['Color'], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
    nt.links.new(img('_normal.png', True).outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return mat
new = {}
Z = Vector((0, 0, 1)); done = set(); nf = 0
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data
    slots = [s for s in range(len(me.materials)) if me.materials[s] and me.materials[s].name in MAP]
    if not slots: continue
    if me.users == 1 and max(abs(c - 1) for c in o.scale) > 1e-4:      # skaleeritud tasapinnad: küpseta skaala võrku, et UV oleks meetrites
        from mathutils import Matrix
        me.transform(Matrix.Diagonal((*o.scale, 1))); o.scale = (1, 1, 1)
    if me.name not in done:
        done.add(me.name); bm = bmesh.new(); bm.from_mesh(me); layer = bm.loops.layers.uv.get('UV_1to1') or bm.loops.layers.uv.new('UV_1to1')
        for f in bm.faces:
            n = f.normal
            if abs(n.z) > 0.999: t, b_ = Vector((1, 0, 0)), Vector((0, 1, 0))
            else: t = Z.cross(n).normalized(); b_ = n.cross(t).normalized()
            for l in f.loops: l[layer].uv = (l.vert.co.dot(t), l.vert.co.dot(b_))
            nf += 1
        bm.to_mesh(me); bm.free(); me.uv_layers.active = me.uv_layers['UV_1to1']
        try: me.uv_layers['UV_1to1'].active_render = True
        except Exception: pass
    for s in slots:
        tex = MAP[me.materials[s].name]
        if tex not in new: new[tex] = make(tex)
        me.materials[s] = new[tex]
print('TAHKE', nf, 'MATERJALE', len(new))
s = bpy.context.scene; s.view_settings.exposure = 0.0
next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND').inputs['Strength'].default_value = 0.07
sun = bpy.data.objects.get('Paike'); sun.data.energy = 5.0; sun.data.color = (1.0, 0.95, 0.86)
r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1920, 1080; s.cycles.samples = 64; s.cycles.use_denoising = True
os.makedirs(outdir, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=blend, relative_remap=True)
for nm in ('Kaamera_01_ylevaade_edelast', 'Kaamera_12_hoovist_madal_droon', 'Kaamera_07_terrass_lahedalt', 'Kaamera_11_valistrepp_ja_otsasein', 'Kaamera_T6_tanavalt_lahemalt', 'Kaamera_09_paeva_tee_5_edelast',
           'Kaamera_W2_veebilehe_madal_lounast', 'Kaamera_L5_Paeva_tee_lahedalt', 'Kaamera_L3_Paeva_tee_ja_naabrus'):
    c = bpy.data.objects.get(nm)
    if not c: continue
    s.camera = c; r.filepath = os.path.join(outdir, nm + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', nm)
for sc in bpy.data.screens:                       # ava fail kohe materjalivaates (Solid-vaade tekstuure ei näita)
    for ar in sc.areas:
        for sp in ar.spaces:
            if sp.type == 'VIEW_3D': sp.shading.type = 'MATERIAL'
s.camera = bpy.data.objects.get('Kaamera_01_ylevaade_edelast') or bpy.data.objects.get('Kaamera_W2_veebilehe_madal_lounast'); bpy.ops.wm.save_mainfile(); print('DONE')
