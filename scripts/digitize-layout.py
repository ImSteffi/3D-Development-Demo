#!/usr/bin/env python3
"""Digiteerib Uus-Raadi põhijooniselt (1:1500) teed, platsid ja krundid — ilma hooneteta.
Väljund: export/linnaosa/layout.json (hulknurgad meetrites), pohijoonis.jpg (alusplaan), labels.png.
Käivita: python -I scripts/digitize-layout.py     Vajab: pymupdf, numpy, opencv-python-headless
Koordinaadid: x = ida, y = põhi, nullpunkt = väljalõike keskpunkt (sama mis src/district.json)."""
import json, os, numpy as np, cv2, pymupdf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'ssc', 'JN100_Sute_p6hijoonis.pdf'); OUT = os.path.join(ROOT, 'export', 'linnaosa')
ZOOM = 3.0; M_PER_PX = 1500 * 0.0254 / 72 / ZOOM          # 0,1764 m/px
CROP = (0.035, 0.105, 0.810, 0.870); TABLE = (0.737, 0.0, 1.0, 0.522)
S = 2                                                      # vektoriseerimine poole lahutusega (0,353 m/px)
# klass: (nimi, [RGB proovid plaanilt], Blenderi värv, kõrgus z)
CLASSES = [
    ('Teed_ja_parklad',      [(228, 228, 228), (220, 220, 220), (212, 212, 212)], (0.42, 0.43, 0.45), 0.00),
    ('Konniteed',            [(228, 228, 156), (220, 228, 124)],                  (0.80, 0.78, 0.55), 0.06),
    ('Kergliiklusteed',      [(252, 172, 124)],                                   (0.86, 0.50, 0.32), 0.06),
    ('Haljasalad',           [(236, 252, 204)],                                   (0.55, 0.72, 0.40), 0.02),
    ('Tiik',                 [(212, 220, 228)],                                   (0.45, 0.62, 0.80), 0.01),
    ('Krundid_yksikelamud',  [(252, 252, 204)],                                   (0.95, 0.93, 0.70), 0.03),
    ('Krundid_kaksikelamud', [(252, 252, 156)],                                   (0.95, 0.90, 0.45), 0.03),
    ('Krundid_ridaelamud',   [(252, 228, 204)],                                   (0.96, 0.84, 0.70), 0.03),
    ('Krundid_korter_2k',    [(252, 204, 156)],                                   (0.95, 0.72, 0.48), 0.03),
    ('Krundid_korter_3k',    [(252, 180, 100)],                                   (0.93, 0.58, 0.25), 0.03),
    ('Krundid_ari',          [(252, 204, 252)],                                   (0.90, 0.68, 0.90), 0.03),
    ('Krundid_lasteaed',     [(252, 204, 204)],                                   (0.93, 0.70, 0.70), 0.03),
]
def main():
    os.makedirs(OUT, exist_ok=True)
    page = pymupdf.open(PDF)[0]
    pm = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), alpha=False)
    img = np.frombuffer(pm.samples, np.uint8).reshape(pm.height, pm.width, 3)
    H, W = img.shape[:2]
    c = img[int(H * CROP[1]):int(H * CROP[3]), int(W * CROP[0]):int(W * CROP[2])].copy()
    h, w = c.shape[:2]
    c[int(h * TABLE[1]):int(h * TABLE[3]), int(w * TABLE[0]):] = 255          # ehitusõiguse tabel välja
    f = c.astype(np.int16)
    label = np.full((h, w), 255, np.uint8)                                     # 255 = tundmatu
    best = np.full((h, w), 9999, np.int32)
    for i, (_, samples, _, _) in enumerate(CLASSES):
        for s in samples:
            d = np.abs(f - np.array(s, np.int16)).sum(2)
            m = (d < best) & (d <= 30); label[m] = i + 1; best[m] = d[m]
    white = (c.min(2) >= 243); label[white & (label == 255)] = 0              # 0 = tühi (väljaspool / valge)
    red = (c[:, :, 0] > 215) & (c[:, :, 1] < 70) & (c[:, :, 2] < 70)          # krundipiirid
    # tundmatud (puud, hooned, tekst, jooned) saavad lähima teadaoleva klassi
    unk = (label == 255).astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(unk, cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL)
    idx = np.zeros(lab.max() + 1, np.uint8); known = unk == 0; idx[lab[known]] = label[known]
    filled = idx[lab]
    filled = cv2.medianBlur(filled, 7)
    small = cv2.resize(filled, (w // S, h // S), interpolation=cv2.INTER_NEAREST)
    small = cv2.medianBlur(small, 5)
    redS = cv2.resize(cv2.dilate(red.astype(np.uint8) * 255, np.ones((3, 3), np.uint8)), (w // S, h // S), interpolation=cv2.INTER_AREA) > 60
    mpp = M_PER_PX * S; hs, ws = small.shape
    def to_m(cnt): return [[round((x - ws / 2) * mpp, 2), round((hs / 2 - y) * mpp, 2)] for x, y in cnt.reshape(-1, 2)]
    out = {'source': 'Hendrikson & Ko DP 20003753, põhijoonis 1:1500', 'units': 'm', 'axes': 'x = ida, y = põhi',
           'm_per_px': mpp, 'size_px': [ws, hs], 'extent': {'width': round(ws * mpp, 1), 'depth': round(hs * mpp, 1)}, 'classes': []}
    for i, (name, _, col, z) in enumerate(CLASSES):
        m = (small == i + 1).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        cnts, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        polys = [to_m(cv2.approxPolyDP(k, 1.2, True)) for k in cnts if cv2.contourArea(k) * mpp * mpp >= 12]
        polys = [p for p in polys if len(p) >= 3]
        area = float(m.sum()) * mpp * mpp
        out['classes'].append({'name': name, 'color': col, 'z': z, 'area_m2': round(area), 'polygons': polys})
        print(f'{name:22s} {len(polys):5d} hulknurka  {area / 10000:6.2f} ha')
    cnts, _ = cv2.findContours(redS.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    polys = [to_m(cv2.approxPolyDP(k, 0.8, True)) for k in cnts if cv2.arcLength(k, True) > 20]
    out['classes'].append({'name': 'Krundipiirid', 'color': (0.75, 0.10, 0.10), 'z': 0.10, 'area_m2': 0, 'polygons': [p for p in polys if len(p) >= 3]})
    print('Krundipiirid', len(polys))
    json.dump(out, open(os.path.join(OUT, 'layout.json'), 'w'))
    cv2.imwrite(os.path.join(OUT, 'labels.png'), small)
    cv2.imwrite(os.path.join(OUT, 'labels_known.png'), cv2.resize(np.where(label == 255, 255, label).astype(np.uint8), (ws, hs), interpolation=cv2.INTER_NEAREST))
    cv2.imwrite(os.path.join(OUT, 'pohijoonis.jpg'), cv2.cvtColor(cv2.resize(c, (ws, hs), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print('extent', out['extent'], 'px', ws, hs)
main()
