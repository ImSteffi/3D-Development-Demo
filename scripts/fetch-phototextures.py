#!/usr/bin/env python3
"""Laeb alla CC0 fototekstuurid (Poly Haven, ambientCG) ja asendab nendega export/tekstuurid/ orgaanilised
genereeritud tekstuurid, säilitades mõõtkava 1:1 (füüsiline suurus tuleb allika andmetest).
Käivita pärast make-textures.py: python -I scripts/fetch-phototextures.py     Vajab: pillow"""
import os, io, json, zipfile, urllib.request
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'export', 'tekstuurid'); RAW = os.path.join(OUT, '_allikad')
UA = {'User-Agent': 'texture-fetch/1.0'}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
# meie nimi -> (allikas, id, märkus)
SRC = {
    'muru':                   ('ambientcg', 'Grass004', 'Niidetud muru (foto).'),
    'niit_rohttaimestik':     ('ambientcg', 'Grass001', 'Tihedam tumedam rohi (foto) — niidualad, puudealused; õisi ei ole.'),
    'asfalt_soidutee':        ('polyhaven', 'clean_asphalt', 'Puhas asfalt (foto).'),
    'puukoor_mand':           ('polyhaven', 'pine_bark', 'Männikoor (foto).'),
    'puukoor_kuusk':          ('ambientcg', 'Bark014', 'Kuuse/nulu koor (foto).'),
}
man_p = os.path.join(OUT, 'materjalid.json'); man = json.load(open(man_p, encoding='utf-8')); by = {m['nimi']: m for m in man['materjalid']}
for name, (site, aid, note) in SRC.items():
    if site == 'polyhaven':
        info = json.loads(get(f'https://api.polyhaven.com/info/{aid}')); files = json.loads(get(f'https://api.polyhaven.com/files/{aid}'))
        w_m, h_m = [v / 1000 for v in info['dimensions']]
        maps = {'albedo': files['Diffuse']['2k']['jpg']['url'], 'normal': files['nor_gl']['2k']['jpg']['url'], 'rough': files['Rough']['2k']['jpg']['url']}
        imgs = {k: Image.open(io.BytesIO(get(u))) for k, u in maps.items()}; url = f'https://polyhaven.com/a/{aid}'
    else:
        meta = json.loads(get(f'https://ambientcg.com/api/v2/full_json?id={aid}&include=dimensionData'))['foundAssets'][0]
        w_m, h_m = meta['dimensionX'] / 100, meta['dimensionY'] / 100
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={aid}_2K-JPG.zip')))
        pick = lambda suf: Image.open(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(suf)))))
        imgs = {'albedo': pick('_Color.jpg'), 'normal': pick('_NormalGL.jpg'), 'rough': pick('_Roughness.jpg')}; url = f'https://ambientcg.com/view?id={aid}'
    imgs['albedo'].convert('RGB').save(os.path.join(OUT, name + '_albedo.jpg'), quality=92)
    imgs['normal'].convert('RGB').save(os.path.join(OUT, name + '_normal.png'))
    if name in ('muru', 'niit_rohttaimestik'):      # rohi ei tohi kaugelt läikida
        imgs['rough'] = imgs['rough'].convert('L').point(lambda v: int(200 + v * 55 / 255))
    imgs['rough'].convert('L').save(os.path.join(OUT, name + '_rough.jpg'), quality=90)
    w, h = imgs['albedo'].size
    by[name].update({'laius_m': round(w_m, 3), 'korgus_m': round(h_m, 3), 'px': [w, h], 'px_per_m': round(w / w_m), 'allikas': f'{url} (CC0)', 'markus': note})
    print(f'{name:26s} <- {site}:{aid}  {w_m:.2f} x {h_m:.2f} m  {w}x{h}px')
json.dump(man, open(man_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
