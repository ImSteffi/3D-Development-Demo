#!/usr/bin/env python3
"""Digitise the Uus-Raadi detailed plan (ssc/JN100_Sute_p6hijoonis.pdf, 1:1500).

Outputs
  src/district.json            building footprints in metres (+ type, height, stage)
  public/district/plan.webp    cropped, lightened ground-plan texture
  <debug dir>/overlay.jpg      detections drawn over the plan (optional, --debug DIR)

Run:  python -I scripts/digitize-district.py [--debug DIR]
Needs: pymupdf, numpy, opencv-python-headless, pillow
"""
import argparse, json, math, os
import numpy as np, cv2, pymupdf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'ssc', 'JN100_Sute_p6hijoonis.pdf')
ZOOM = 3.0                               # render px per pt
M_PER_PT = 1500 * 0.0254 / 72            # 1:1500 -> 0.5292 m per pt
M_PER_PX = M_PER_PT / ZOOM               # 0.1764 m per px (checked against the 100 m scale bar)
# Crop of the planning area in page fractions (x0, y0, x1, y1); excludes table, legend, title block.
CROP = (0.035, 0.105, 0.810, 0.870)
# Building-rights table intrudes into the crop's top-right corner (page fractions) -> blanked.
TABLE = (0.737, 0.0, 1.0, 0.522)
PAPER = (234, 241, 244)                  # BGR of page background #f4f1ea
MIN_AREA_M2 = 55
# Plot 23 (Päeva tee 5/6/8) window in output metres (x0, z0, x1, z1); its three navy masses.
PLOT23 = (-305, -70, -200, -5)

# Plot 23 boundary, traced by hand from the plan (page px at ZOOM 3).
PLOT23_POLY = [(2578, 2967), (2846, 3055), (3053, 3146), (3245, 3223), (3156, 3493), (2887, 3483), (2649, 3417), (2396, 3352), (2482, 3160)]

HEIGHTS = {'apartment2': 8.3, 'apartment3': 11.5, 'rowhouse': 7.5, 'semi': 7.0, 'detached': 6.8,
           'commercial': 9.0, 'kindergarten': 7.5, 'pavilion': 4.5}
FLOORS = {'apartment2': 2, 'apartment3': 3, 'rowhouse': 2, 'semi': 2, 'detached': 2,
          'commercial': 2, 'kindergarten': 2, 'pavilion': 1}


def render():
    page = pymupdf.open(PDF)[0]
    pm = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), alpha=False)
    img = np.frombuffer(pm.samples, np.uint8).reshape(pm.height, pm.width, 3)
    return cv2.cvtColor(img, cv2.COLOR_RGB2BGR)


def plot_class(bgr):
    """Classify the plot background colour around a building."""
    b, g, r = [float(v) for v in bgr]
    if r > 225 and g > 225 and b < 225: return 'yellow' if b < 180 else 'lightyellow'
    if r > 225 and b > 215 and g < 215: return 'magenta'
    if r > 225 and 185 <= g <= 215 and 185 <= b <= 215: return 'pink'
    if r > 225 and g < 195 and b < 130: return 'orange'
    if r > 225 and g < 215 and b < 185: return 'peach'
    if r > 225 and g >= 215 and b >= 185: return 'lightpeach'
    return 'other'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--debug'); args = ap.parse_args()
    page = render(); H, W = page.shape[:2]
    x0, y0, x1, y1 = int(CROP[0]*W), int(CROP[1]*H), int(CROP[2]*W), int(CROP[3]*H)
    img = page[y0:y1, x0:x1].copy(); h, w = img.shape[:2]
    tx0, ty1 = int(TABLE[0]*W) - x0, int(TABLE[3]*H) - y0
    img[:max(ty1, 0), tx0:] = 255

    # --- building masses: dark fills (navy / brown / black), thicker than text and line work
    mx = img.max(axis=2)
    dark = (mx < 112).astype(np.uint8) * 255
    k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    # pure-black marker dots (r ~3 m) often touch a building corner -> remove them first
    blk = cv2.morphologyEx((mx < 40).astype(np.uint8) * 255, cv2.MORPH_OPEN, k(23))
    n, lab, st, _ = cv2.connectedComponentsWithStats(blk)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 1700 and max(st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT]) < 48:
            dark[cv2.dilate((lab == i).astype(np.uint8), k(17)) > 0] = 0
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, k(7))      # heal spot-height dots / text inside fills
    mass = cv2.morphologyEx(dark, cv2.MORPH_OPEN, k(19))      # drop text, dashes, hatching
    mass = cv2.morphologyEx(mass, cv2.MORPH_CLOSE, k(15))
    cnts, _ = cv2.findContours(mass, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    cx_m, cz_m = w * M_PER_PX / 2, h * M_PER_PX / 2
    out, dbg = [], img.copy()
    for c in cnts:
        area = cv2.contourArea(c) * M_PER_PX**2
        if area < MIN_AREA_M2: continue
        (rx, ry), (rw, rh), ra = cv2.minAreaRect(c)
        fill = cv2.contourArea(c) / max(rw*rh, 1)
        per = cv2.arcLength(c, True)
        circ = 4*math.pi*cv2.contourArea(c) / (per*per)
        if circ > 0.86 and area < 150: continue                # black marker dots
        m = np.zeros((h, w), np.uint8); cv2.drawContours(m, [c], -1, 255, -1)
        bx, by, bw, bh = cv2.boundingRect(c); pad = 60
        sl = (slice(max(by-pad, 0), by+bh+pad), slice(max(bx-pad, 0), bx+bw+pad))
        ms, im_s, hsv_s = m[sl], img[sl], hsv[sl]
        inner = cv2.erode(ms, k(9)) > 0
        col = np.median(im_s[inner & (im_s.max(axis=2) < 112)], axis=0)   # BGR
        ring = (cv2.dilate(ms, k(101)) > 0) & ~(cv2.dilate(ms, k(21)) > 0)
        px = im_s[ring]; hv = hsv_s[ring]
        keep = (px[:, 2] > 225) & (hv[:, 1] > 18) & (px.min(axis=1) > 60)   # warm plot fills only
        cls = {}
        for p in px[keep][::7]:
            n = plot_class(p); cls[n] = cls.get(n, 0) + 1
        cls.pop('other', None)
        plot = max(cls, key=cls.get) if cls else 'other'
        b, g, r = col
        tone = 'navy' if b > r + 8 else ('brown' if r > b + 12 else 'black')
        if plot == 'pink': typ = 'kindergarten'
        elif plot == 'magenta' or tone == 'black': typ = 'commercial'
        elif tone == 'navy': typ = 'apartment3' if plot == 'orange' else 'apartment2'
        elif plot == 'yellow': typ = 'semi'
        elif plot == 'lightyellow': typ = 'detached'
        elif plot in ('peach', 'orange', 'lightpeach'): typ = 'rowhouse'
        else: typ = 'detached'
        if typ == 'detached' and area > 300: typ = 'rowhouse'   # row house next to a yellow plot
        if typ == 'rowhouse' and area < 140: typ = 'pavilion'

        eps = max(0.6 / M_PER_PX, 0.012 * per)
        poly = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(float)
        if len(poly) < 3: continue
        if rw < rh: rw, rh, ra = rh, rw, ra + 90
        mx_, mz_ = rx*M_PER_PX - cx_m, ry*M_PER_PX - cz_m
        in23 = tone == 'navy' and PLOT23[0] < mx_ < PLOT23[2] and PLOT23[1] < mz_ < PLOT23[3]
        out.append({
            'type': typ, 'tone': tone, 'plotColor': plot,
            'stage': 'projekteerimisel' if in23 else 'planeeritud',
            'plot': 23 if in23 else None,
            'floors': FLOORS[typ], 'height': HEIGHTS[typ], 'area': round(area),
            'center': [round(rx*M_PER_PX - cx_m, 2), round(ry*M_PER_PX - cz_m, 2)],
            'rect': {'w': round(rw*M_PER_PX, 2), 'd': round(rh*M_PER_PX, 2), 'angle': round(ra, 1), 'fill': round(fill, 2)},
            'polygon': [[round(px_*M_PER_PX - cx_m, 2), round(py_*M_PER_PX - cz_m, 2)] for px_, py_ in poly],
        })
        colr = {'apartment2': (255, 120, 0), 'apartment3': (255, 0, 160), 'rowhouse': (0, 0, 255), 'semi': (0, 160, 255),
                'detached': (0, 220, 255), 'commercial': (200, 0, 200), 'kindergarten': (0, 200, 0), 'pavilion': (120, 120, 120)}[typ]
        cv2.polylines(dbg, [poly.astype(np.int32)], True, (0, 255, 0) if in23 else colr, 8)
    out.sort(key=lambda b: (b['center'][1], b['center'][0]))
    for i, b in enumerate(out): b['id'] = i
    counts = {}
    for b in out: counts[b['type']] = counts.get(b['type'], 0) + 1

    poly23 = [[round((px_*ZOOM/3 - x0)*M_PER_PX - cx_m, 1), round((py_*ZOOM/3 - y0)*M_PER_PX - cz_m, 1)] for px_, py_ in PLOT23_POLY]
    cv2.polylines(dbg, [np.array([[(a + cx_m)/M_PER_PX, (b_ + cz_m)/M_PER_PX] for a, b_ in poly23], np.int32)], True, (0, 255, 0), 6)
    a23 = abs(sum(poly23[i][0]*poly23[(i+1) % len(poly23)][1] - poly23[(i+1) % len(poly23)][0]*poly23[i][1] for i in range(len(poly23)))) / 2
    print('plot 23 traced area m2:', round(a23), '(plan: 8983)')
    data = {
        'source': 'Hendrikson & Ko DP 20003753, põhijoonis 1:1500 (04.10.2023)',
        'units': 'm', 'axes': 'x = east, z = south (north is -z); origin = centre of the ground texture',
        'extent': {'width': round(w*M_PER_PX, 1), 'depth': round(h*M_PER_PX, 1)},
        'texture': '/district/plan.webp',
        'highlightPlot': {'number': 23, 'label': 'Päeva tee 5 · 6 · 8', 'polygon': poly23},
        'counts': counts, 'buildings': out,
    }
    with open(os.path.join(ROOT, 'src', 'district.json'), 'w') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(len(out), counts, data['extent'])

    # --- ground texture: lighten + desaturate, soften the edges towards the paper tone
    tex = cv2.resize(img, (4096, round(4096*h/w)), interpolation=cv2.INTER_AREA).astype(np.float32)
    gray = cv2.cvtColor(tex.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None]
    tex = gray + (tex - gray) * 0.62                      # desaturate
    tex = 255 - (255 - tex) * 0.72                        # lift blacks
    tex = tex * (np.array(PAPER, np.float32) / 255)       # white -> paper
    th, tw = tex.shape[:2]
    yy, xx = np.mgrid[0:th, 0:tw].astype(np.float32)
    edge = np.minimum(np.minimum(xx, tw-1-xx), np.minimum(yy, th-1-yy)) / (0.07*tw)
    a = np.clip(edge, 0, 1)[..., None]; a = a*a*(3-2*a)
    tex = tex*a + np.array(PAPER, np.float32)*(1-a)
    Image.fromarray(cv2.cvtColor(tex.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB)).save(
        os.path.join(ROOT, 'public', 'district', 'plan.webp'), quality=80, method=6)
    if args.debug:
        os.makedirs(args.debug, exist_ok=True)
        cv2.imwrite(os.path.join(args.debug, 'overlay.jpg'), cv2.resize(dbg, (w//2, h//2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 85])
        cv2.imwrite(os.path.join(args.debug, 'mass.png'), cv2.resize(mass, (w//4, h//4)))


if __name__ == '__main__':
    main()
