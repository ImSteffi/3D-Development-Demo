#!/usr/bin/env python3
"""Päeva tee 5/6/8 välismaterjalide tekstuurid mõõtkavas 1:1 (iga tekstuuri füüsiline suurus on teada).
Allikas: seletuskiri p 3.4 ja 2.8, joonise AR-6-03 materjalitabel (toonid võetud arhitekti värviproovidelt).
Väljund: export/tekstuurid/<nimi>_albedo.jpg, _normal.png, _rough.jpg + materjalid.json + eelvaade.jpg
Käivita: python -I scripts/make-textures.py      Vajab: numpy, opencv-python-headless, pillow"""
import os, json, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'export', 'tekstuurid')
os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(23)

def noise(h, w, beta=1.6, ax=1.0, ay=1.0, seed=None):
    """Sujuvalt korduv (tileable) fraktaalmüra 0..1; ax/ay venitavad müra x/y suunas."""
    r = np.random.default_rng(seed if seed is not None else int(rng.integers(1 << 30)))
    fy = np.fft.fftfreq(h)[:, None] * h * ay; fx = np.fft.rfftfreq(w)[None, :] * w * ax
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    spec = (r.normal(size=(h, w // 2 + 1)) + 1j * r.normal(size=(h, w // 2 + 1))) / f ** beta; spec[0, 0] = 0
    n = np.fft.irfft2(spec, s=(h, w)); n -= n.min(); return n / n.max()
def GB(a, _k, s, borderType=None):
    """Gaussi hägu, mis kordub üle servade (tileable)."""
    p = int(3 * s) + 2; b = cv2.GaussianBlur(np.pad(a, p, mode='wrap'), (0, 0), s); return b[p:-p, p:-p]
def white(h, w, s=1): return GB(rng.random((h, w)).astype(np.float32), (0, 0), s, borderType=cv2.BORDER_WRAP) if s else rng.random((h, w))
def col(c): return np.array(c, np.float32)[None, None, :] / 255
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]
def normal_from(hm, strength, ppm):
    dx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) * 0.5 * ppm; dy = (np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) * 0.5 * ppm
    n = np.dstack([-dx * strength, dy * strength, np.ones_like(hm)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)
MANIFEST = []
def save(name, alb, height_m, rough, size_m, src, note, nstr=1.0):
    h, w = alb.shape[:2]; ppm = w / size_m[0]
    Image.fromarray((np.clip(alb, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + '_albedo.jpg'), quality=92)
    Image.fromarray(normal_from(height_m.astype(np.float32), nstr, ppm)).save(os.path.join(OUT, name + '_normal.png'))
    Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + '_rough.jpg'), quality=90)
    MANIFEST.append({'nimi': name, 'laius_m': size_m[0], 'korgus_m': size_m[1], 'px': [w, h], 'px_per_m': round(ppm), 'allikas': src, 'markus': note})
    print(f'{name:28s} {size_m[0]:.3f} x {size_m[1]:.3f} m  {w}x{h}px')

# ───────── A/B: peensaetud vertikaallaudis UTS 18x95 (kattev laius 85 mm) ─────────
def boards(name, base, dark, opaque, src):
    cover, nb, Hm = 0.085, 10, 2.0; ppm = 1200; W, H = int(cover * nb * ppm), int(Hm * ppm); bw = W // nb
    alb = np.zeros((H, W, 3), np.float32); hm = np.zeros((H, W), np.float32); ro = np.zeros((H, W), np.float32)
    for i in range(nb):
        g = noise(H, bw, 1.3, ax=1.0, ay=0.035)                       # pikikiud
        g2 = noise(H, bw, 1.0, ax=1.0, ay=0.012)
        saw = noise(H, bw, 0.6, ax=0.05, ay=1.0)                      # peensaagimise põikijäljed
        fuzz = white(H, bw, 0.6)
        t = np.clip(0.5 * g + 0.3 * g2 + 0.12 * saw + 0.08 * fuzz + rng.uniform(-0.10, 0.10), 0, 1)
        a = mix(col(base), col(dark), t if not opaque else 0.35 * t)
        if not opaque:                                                 # poolkattev: üksikud oksakohad paistavad läbi
            for _ in range(rng.integers(0, 3)):
                cy, cx, ry, rx = rng.integers(0, H), rng.integers(bw // 4, 3 * bw // 4), rng.integers(14, 26), rng.integers(9, 15)
                yy, xx = np.ogrid[:H, :bw]; dy = np.minimum(abs(yy - cy), H - abs(yy - cy)); k = np.exp(-((dy / ry) ** 2 + ((xx - cx) / rx) ** 2))
                a = a * (1 - 0.45 * k[..., None])
        x = np.arange(bw) / ppm; edge = np.minimum(x, cover - x)       # 4 mm V-soon laudade vahel
        groove = np.clip(1 - edge / 0.004, 0, 1)[None, :]
        a *= (1 - 0.55 * groove)[..., None]
        s = slice(i * bw, (i + 1) * bw); alb[:, s] = a
        hm[:, s] = -0.004 * groove + 0.0005 * g + 0.00025 * saw + 0.0002 * fuzz + rng.uniform(-0.0006, 0.0006)
        ro[:, s] = 0.78 + 0.12 * fuzz + 0.06 * groove
    save(name, alb, hm, ro, (cover * nb, Hm), src, 'Laud 18×95 mm, kattev laius 85 mm (eeldus, UTS-profiili täpset katvust ei leitud); 10 lauda × 2 m; lauad vertikaalselt.')
SRC_A = 'Seletuskiri 3.4 tähis A + AR-6-03 värviproov'
boards('laudis_A_mand_helepruun', (226, 219, 208), (193, 184, 170), False, SRC_A)
boards('laudis_A_pahkel_tumepruun', (172, 134, 98), (140, 102, 66), False, SRC_A)
boards('laudis_A_tamm_pruun', (195, 172, 148), (160, 135, 108), False, SRC_A)
boards('laudis_B_must_kattev', (38, 38, 37), (22, 22, 21), True, 'Seletuskiri 3.4 tähis B')

# ───────── C: sile must betoonkatusekivi (420×330 mm, kattelaius 300, roovisamm 320) ─────────
def roof():
    cw, gauge, nx, ny = 0.300, 0.320, 4, 4; ppm = 1600; W, H = int(cw * nx * ppm), int(gauge * ny * ppm); tw, th = W // nx, H // ny
    alb = np.zeros((H, W, 3), np.float32); hm = np.zeros((H, W), np.float32); ro = np.zeros((H, W), np.float32)
    grain = noise(H, W, 0.9); speck = white(H, W, 0.7)
    for j in range(ny):
        off = (tw // 2) if j % 2 else 0
        for i in range(nx):
            tone = rng.uniform(-0.012, 0.012); y0 = j * th; xs = (np.arange(tw) + i * tw + off) % W
            yy = np.arange(th)[:, None] / ppm; xx = np.arange(tw)[None, :] / ppm
            ex = np.minimum(xx, cw - xx); joint = np.clip(1 - ex / 0.0025, 0, 1)                 # külgvuuk
            lip = np.clip(1 - (gauge - yy) / 0.006, 0, 1)                                       # alumine serv (varjuserv)
            top = np.clip(1 - yy / 0.010, 0, 1)                                                 # ülemise kivi vari
            base = col((37, 38, 42)) + tone
            a = base * (1 + 0.10 * (grain[y0:y0 + th][:, xs] - 0.5)[..., None] + 0.05 * (speck[y0:y0 + th][:, xs] - 0.5)[..., None])
            a = a * (1 - 0.6 * joint - 0.45 * top)[..., None] + 0.03 * lip[..., None]
            alb[y0:y0 + th][:, xs] = a
            hm[y0:y0 + th][:, xs] = 0.022 * (yy / gauge) - 0.006 * joint + 0.0003 * speck[y0:y0 + th][:, xs]   # kivi tõuseb alumise serva suunas (ülekate)
            ro[y0:y0 + th][:, xs] = 0.62 + 0.15 * speck[y0:y0 + th][:, xs]
    save('katusekivi_C_sile_betoon_must', alb, hm, ro, (cw * nx, gauge * ny), 'Seletuskiri 3.4 tähis C; K-1 roovisamm 312–325 mm',
         'Kivi 420×330 mm, kattelaius 300 mm, roovisamm 320 mm (vastab nt Monier Tegalit); 4×4 kivi, poole kivi nihkega. Y-telg = räästast harja suunas.', 0.6)
roof()

# ───────── D/E: kiudtsemendist fassaadi- ja sokliplaat (Swisspearl Patina P 045 / P 070) ─────────
def patina(name, rgb, src, note):
    ppm = 1024; W = H = int(1.25 * ppm)
    cloud = noise(H, W, 1.8); lines = noise(H, W, 0.7, ax=1.0, ay=0.01); fine = white(H, W, 0.5)
    t = 0.55 * cloud + 0.30 * lines + 0.15 * fine
    alb = col(rgb) * (1 + 0.16 * (t - 0.5))[..., None]
    save(name, alb, 0.0003 * lines + 0.00015 * fine, 0.72 + 0.14 * fine + 0.08 * lines, (1.25, 1.25), src, note, 1.0)
patina('fassaadiplaat_D_patina_P045_keskmine_hall', (147, 147, 147), 'Seletuskiri 3.4 tähis D + AR-6-03 värviproov',
       'Pind peene lihvimisjoonega (vertikaalne). 1,25 × 1,25 m, ilma vuukideta; plaat 8 mm, max formaat 3050×1250 mm — vuugid modelleerida eraldi vaadete jooniste järgi.')
patina('sokliplaat_E_patina_P070_tumehall', (112, 112, 112), 'Seletuskiri 3.4 tähis E + AR-6-03 värviproov', 'Sama pind, tumehall; sokkel kuni 40 cm.')

# ───────── F/G: grafiithall RAL 7024 ─────────
def ral(name, wood, src, note):
    ppm = 1024; W, H = int(0.4 * ppm), int(1.0 * ppm); g = noise(H, W, 1.2, ax=1.0, ay=0.03); f = white(H, W, 0.6)
    lam = np.zeros((H, W), np.float32)
    if wood:
        x = (np.arange(W) / ppm) % 0.040; lam = np.clip(1 - np.minimum(x, 0.040 - x) / 0.0012, 0, 1)[None, :].repeat(H, 0)   # liimpuidu lamellid 40 mm
    k = (0.10 * (g - 0.5) + 0.04 * (f - 0.5)) if wood else 0.03 * (f - 0.5)
    alb = col((71, 74, 81)) * (1 + k)[..., None] * (1 - 0.10 * lam)[..., None]
    save(name, alb, (0.0003 * g if wood else 0) - 0.0004 * lam + 0.00005 * f, (0.55 if wood else 0.38) + 0.1 * f, (0.4, 1.0), src, note, 1.0)
ral('liimpuit_F_RAL7024_kattev', True, 'Seletuskiri 3.4 tähis F', 'RAL 7024 = sRGB 71,74,81. Arhitekti värviproov tabelis on heledam (153,153,153) — siin kasutatud RAL-i väärtust. Lamellid 40 mm, kiud pikki Y-telge.')
ral('metall_G_RAL7024', False, 'Seletuskiri 3.4 tähis G', 'Vihmaveetorud, plekid, käsipuud, piirded. Sile pulbervärv.')

# ───────── Terrassilaud ja varjestusprussid ─────────
def deck():
    bwm, gap, nb, Hm = 0.120, 0.005, 8, 2.0; ppm = 1024; mod = bwm + gap; W, H = int(mod * nb * ppm), int(Hm * ppm); bw = W // nb
    alb = np.zeros((H, W, 3), np.float32); hm = np.zeros((H, W), np.float32); ro = np.zeros((H, W), np.float32)
    for i in range(nb):
        g = noise(H, bw, 1.4, ax=1.0, ay=0.03); f = white(H, bw, 0.6); t = np.clip(0.75 * g + 0.25 * f + rng.uniform(-0.12, 0.12), 0, 1)
        a = mix(col((186, 150, 110)), col((140, 104, 68)), t)
        x = np.arange(bw) / ppm; e = np.minimum(x, mod - x); gp = (e < gap / 2)[None, :].astype(np.float32); rnd = np.clip(1 - (e - gap / 2) / 0.004, 0, 1)[None, :] * (1 - gp)
        a = a * (1 - 0.92 * gp - 0.25 * rnd)[..., None]; s = slice(i * bw, (i + 1) * bw); alb[:, s] = a
        hm[:, s] = -0.02 * gp - 0.002 * rnd + 0.0004 * g; ro[:, s] = 0.7 + 0.15 * f
    save('terrassilaud_puit', alb, hm, ro, (mod * nb, Hm), 'Seletuskiri 3.19 (puitterrassid) — laua mõõt projektis määramata',
         'EELDUS: laud 28×120 mm, vahe 5 mm, õlitatud lehis/mänd. 8 lauda × 2 m.')
deck()

# ───────── Katendid: asfalt, sillutiskivi, murukivi, graniitsõelmed, betoon ─────────
def asphalt():
    ppm = 1024; W = H = 2 * ppm; n = noise(H, W, 1.2); st = (rng.random((H, W)) > 0.90).astype(np.float32); st = GB(st, (0, 0), 1.3, borderType=cv2.BORDER_WRAP)
    st2 = GB((rng.random((H, W)) > 0.985).astype(np.float32), (0, 0), 2.2, borderType=cv2.BORDER_WRAP)
    v = 0.20 + 0.05 * (n - 0.5) + 0.22 * st + 0.5 * st2; alb = np.dstack([v, v * 1.0, v * 1.02])
    save('asfalt_soidutee', alb, 0.002 * st + 0.003 * st2 + 0.001 * n, 0.85 - 0.25 * st2, (2.0, 2.0), 'Seletuskiri 2.8.1', 'Asfalteeritud sõidutee, täitematerjal 0–11 mm.', 1.0)
def paver(name, rgb, src, note):
    L, Bm, j = 0.200, 0.100, 0.003; ppm = 1280; W, H = int(0.8 * ppm), int(0.8 * ppm); pw, ph = int(L * ppm), int(Bm * ppm)
    alb = np.zeros((H, W, 3), np.float32); hm = np.zeros((H, W), np.float32); ro = np.zeros((H, W), np.float32); gr = white(H, W, 0.8); cl = noise(H, W, 1.5)
    for r in range(H // ph):
        off = (pw // 2) if r % 2 else 0
        for c in range(W // pw):
            xs = (np.arange(pw) + c * pw + off) % W; y0 = r * ph
            xx = np.arange(pw)[None, :] / ppm; yy = np.arange(ph)[:, None] / ppm
            e = np.minimum(np.minimum(xx, L - xx), np.minimum(yy, Bm - yy)); jt = (e < j / 2).astype(np.float32); ch = np.clip(1 - (e - j / 2) / 0.004, 0, 1) * (1 - jt)
            tone = rng.uniform(-0.07, 0.07); g = gr[y0:y0 + ph][:, xs]; c2 = cl[y0:y0 + ph][:, xs]
            a = col(rgb) * (1 + tone + 0.16 * (g - 0.5) + 0.10 * (c2 - 0.5))[..., None]
            a = a * (1 - 0.30 * ch)[..., None] * (1 - jt)[..., None] + col((70, 66, 60)) * jt[..., None]
            alb[y0:y0 + ph][:, xs] = a; hm[y0:y0 + ph][:, xs] = -0.006 * jt - 0.003 * ch + 0.0005 * g; ro[y0:y0 + ph][:, xs] = 0.82 + 0.12 * g
    save(name, alb, hm, ro, (0.8, 0.8), src, note, 1.0)
def grass_px(H, W, ppm, base=(74, 112, 46), tip=(128, 160, 72), dens=1.0, flowers=False):
    cl = noise(H, W, 1.7); img = (col(base) * (0.75 + 0.5 * cl)[..., None]).repeat(1, 0).copy(); img = np.ascontiguousarray((img * 255).astype(np.uint8))
    n = int(H * W / (ppm * ppm) * 9000 * dens); big = np.tile(img, (3, 3, 1))
    xs = rng.integers(W, 2 * W, n); ys = rng.integers(H, 2 * H, n); ang = rng.normal(0, 0.9, n); ln = rng.uniform(0.012, 0.035, n) * ppm * (1.6 if flowers else 1)
    tt = rng.random(n)
    for x, y, a, l, t in zip(xs, ys, ang, ln, tt):
        c = tuple(int(v) for v in (np.array(base) * (1 - t) + np.array(tip) * t) * rng.uniform(0.8, 1.15))
        for dx in (-W, 0, W):
            for dy in (-H, 0, H): cv2.line(big, (int(x + dx), int(y + dy)), (int(x + dx + np.sin(a) * l), int(y + dy - np.cos(a) * l)), c, 1, cv2.LINE_AA)
    if flowers:
        for _ in range(int(H * W / (ppm * ppm) * 60)):
            x, y = int(rng.integers(W, 2 * W)), int(rng.integers(H, 2 * H)); c = [(240, 240, 235), (236, 204, 70), (150, 120, 190), (225, 120, 150)][rng.integers(4)]
            for dx in (-W, 0, W):
                for dy in (-H, 0, H): cv2.circle(big, (x + dx, y + dy), int(rng.integers(2, 5)), c, -1, cv2.LINE_AA)
    return big[H:2 * H, W:2 * W].astype(np.float32) / 255
def grasspaver():
    Lm, Bm = 0.600, 0.400; ppm = 1024; W, H = int(1.2 * ppm), int(0.8 * ppm); g = grass_px(H, W, ppm, dens=0.9); gr = white(H, W, 0.8)
    conc = col((150, 148, 142)) * (1 + 0.16 * (gr - 0.5) + 0.1 * (noise(H, W, 1.5) - 0.5))[..., None]
    xx = (np.arange(W)[None, :] / ppm) % Lm; yy = (np.arange(H)[:, None] / ppm) % Bm
    hx = ((xx % 0.150) > 0.040) & ((xx % 0.150) < 0.130); hy = ((yy % 0.200) > 0.045) & ((yy % 0.200) < 0.175); hole = (hx & hy).astype(np.float32)   # 4×2 ava 90×130 mm
    e = np.minimum(np.minimum(xx, Lm - xx), np.minimum(yy, Bm - yy)); jt = (e < 0.002).astype(np.float32) * np.ones((H, W), np.float32)
    hole = GB(hole, (0, 0), 1.2, borderType=cv2.BORDER_WRAP)
    alb = conc * (1 - hole)[..., None] * (1 - 0.6 * jt)[..., None] + g * hole[..., None]
    save('murukivi_600x400', alb, 0.012 * (1 - hole) - 0.004 * jt + 0.0005 * gr, 0.85 + 0.1 * gr, (1.2, 0.8), 'Seletuskiri 2.8.1 (sõidutee keskosa 1,4 m riba, osa parkimiskohti)',
         'EELDUS: kärgkivi 600×400×100 mm, 8 ava kivi kohta, avad murustatud. 2×2 kivi.', 1.0)
def gravel():
    ppm = 1024; W = H = ppm; a = np.zeros((H, W, 3), np.float32) + col((150, 142, 134)); hm = np.zeros((H, W), np.float32)
    big = np.tile((a * 255).astype(np.uint8), (3, 3, 1)); hb = np.zeros((3 * H, 3 * W), np.float32)
    pal = [(172, 160, 150), (140, 132, 126), (190, 170, 158), (118, 112, 108), (200, 192, 184), (160, 130, 120)]
    for _ in range(26000):
        x, y, r = int(rng.integers(W, 2 * W)), int(rng.integers(H, 2 * H)), int(rng.integers(1, 5)); c = tuple(int(v * rng.uniform(0.85, 1.1)) for v in pal[rng.integers(len(pal))])
        for dx in (-W, 0, W):
            for dy in (-H, 0, H): cv2.circle(big, (x + dx, y + dy), r, c, -1, cv2.LINE_AA); cv2.circle(hb, (x + dx, y + dy), r, float(r) * 0.0012, -1)
    alb = big[H:2 * H, W:2 * W].astype(np.float32) / 255; f = white(H, W, 0.6)
    save('graniitsoelmed_jalgtee', alb * (0.9 + 0.2 * f)[..., None], hb[H:2 * H, W:2 * W], 0.9 + 0.08 * f, (1.0, 1.0), 'Seletuskiri 2.8.1 (avalik jalgtee)', 'Graniitsõelmed 0–5 mm, hallikasroosa.', 1.0)
def concrete():
    ppm = 1024; W = H = ppm; g = white(H, W, 0.7); c = noise(H, W, 1.6); alb = col((158, 156, 150)) * (1 + 0.14 * (g - 0.5) + 0.12 * (c - 0.5))[..., None]
    save('betoon_aarekivi_hall', alb, 0.0005 * g, 0.8 + 0.12 * g, (1.0, 1.0), 'Seletuskiri 2.8.2', 'Madalad hallid äärekivid; kasutatav ka välistrepi betoonastmetel.', 1.0)
asphalt()
paver('sillutiskivi_hall_200x100', (148, 147, 143), 'Seletuskiri 2.8.1 (liikumisteed hoonete ümber)', 'EELDUS: kivi 200×100×60 mm, pooles kivis side, vuuk 3 mm. 4×8 kivi.')
paver('sillutiskivi_punane_200x100', (150, 84, 68), 'Seletuskiri 2.8.1 (parkimiskohad vaheldumisi murukiviga, korterite välialad)', 'EELDUS: kivi 200×100×60 mm, punane. 4×8 kivi.')
grasspaver(); gravel(); concrete()

# ───────── Haljastus: muru, niit, puukoor ─────────
def lawn(name, flowers, src, note):
    ppm = 768; W = H = 2 * ppm; a = grass_px(H, W, ppm, dens=1.2 if not flowers else 1.0, flowers=flowers,
                                            base=(70, 108, 44) if not flowers else (84, 110, 50), tip=(126, 160, 70) if not flowers else (160, 168, 90))
    f = white(H, W, 1.0); save(name, a, 0.004 * cv2.cvtColor(a, cv2.COLOR_RGB2GRAY), 0.9 + 0.08 * f, (2.0, 2.0), src, note, 0.8)
lawn('muru', False, 'Seletuskiri 2.9.2 (hoonete vahetu ümbrus)', 'Niidetud muru, 2 × 2 m.')
lawn('niit_rohttaimestik', True, 'Seletuskiri 2.9.2 (vahetsoonid, puudealused)', 'Niidu põhimõttel rohttaimestik õitega, 2 × 2 m.')
def bark(name, kind, src, note):
    ppm = 1024; W, H = int(0.5 * ppm), int(1.0 * ppm); f = white(H, W, 0.7)
    if kind == 'kask':
        a = np.zeros((H, W, 3), np.float32) + col((226, 222, 212)); a *= (0.92 + 0.16 * noise(H, W, 1.4, ax=0.2, ay=1.0))[..., None]
        m = np.zeros((H, W), np.uint8); big = np.tile(m, (3, 3))
        for _ in range(240):
            x, y = int(rng.integers(W, 2 * W)), int(rng.integers(H, 2 * H)); l, t = int(rng.integers(8, 60)), int(rng.integers(1, 4))
            for dx in (-W, 0, W):
                for dy in (-H, 0, H): cv2.ellipse(big, (x + dx, y + dy), (l, t), rng.uniform(-4, 4), 0, 360, 255, -1, cv2.LINE_AA)
        for _ in range(3):
            x, y = int(rng.integers(W, 2 * W)), int(rng.integers(H, 2 * H)); l, t = int(rng.integers(18, 40)), int(rng.integers(14, 30))
            for dx in (-W, 0, W):
                for dy in (-H, 0, H): cv2.ellipse(big, (x + dx, y + dy), (l, t), rng.uniform(0, 180), 0, 360, 255, -1, cv2.LINE_AA)
        k = GB(big[H:2 * H, W:2 * W].astype(np.float32) / 255, (0, 0), 1.0, borderType=cv2.BORDER_WRAP)
        alb = a * (1 - k)[..., None] + col((40, 38, 36)) * k[..., None]; hm = -0.003 * k + 0.0005 * f; ro = 0.6 + 0.3 * k
    else:
        pl = noise(H, W, 1.1, ax=1.0, ay=0.22 if kind == 'mand' else 0.45); cr = np.abs(pl - GB(pl, (0, 0), 9, borderType=cv2.BORDER_WRAP)); cr = np.clip(1 - cr / cr.mean() * 0.7, 0, 1) ** 3
        base, deep = ((150, 104, 78), (62, 44, 36)) if kind == 'mand' else ((112, 100, 90), (52, 46, 42))
        alb = mix(col(base), col(deep), cr) * (0.88 + 0.24 * f)[..., None] * (0.9 + 0.2 * noise(H, W, 1.5))[..., None]; hm = -0.008 * cr + 0.001 * f; ro = 0.85 + 0.1 * f
    save(name, alb, hm, ro, (0.5, 1.0), src, note, 1.0)
SRC_T = 'Seletuskiri 2.9.1 (kased, haavad, lepad, pajud; harilik kuusk ja mänd)'
bark('puukoor_kask', 'kask', SRC_T, 'Kase tüvi, 0,5 × 1,0 m (Y = tüve pikisuund).')
bark('puukoor_mand', 'mand', SRC_T, 'Männi korp, 0,5 × 1,0 m.')
bark('puukoor_kuusk', 'kuusk', SRC_T, 'Kuuse koor, 0,5 × 1,0 m.')

json.dump({'projekt': 'Päeva tee 5/6/8 — välismaterjalid', 'mootkava': '1:1 — UV-kaardistus: 1 tekstuuri kordus = laius_m × korgus_m', 'materjalid': MANIFEST}, open(os.path.join(OUT, 'materjalid.json'), 'w'), ensure_ascii=False, indent=1)

# ───────── Eelvaade: iga tekstuur 1 m mõõdulatiga ─────────
f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 19); f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
cols, cell = 5, 420; rows = (len(MANIFEST) + cols - 1) // cols; sheet = Image.new('RGB', (cols * cell, rows * (cell + 62)), '#22302a'); d = ImageDraw.Draw(sheet)
for i, m in enumerate(MANIFEST):
    im = Image.open(os.path.join(OUT, m['nimi'] + '_albedo.jpg')); vm = 1.5; ppm = m['px_per_m']; n = int(vm * ppm)       # näita 1,5 × 1,5 m ala
    tile = Image.new('RGB', (n, n))
    for x in range(0, n, im.width):
        for y in range(0, n, im.height): tile.paste(im, (x, y))
    tile = tile.resize((cell - 8, cell - 8), Image.LANCZOS); x0, y0 = (i % cols) * cell + 4, (i // cols) * (cell + 62) + 4; sheet.paste(tile, (x0, y0))
    bar = int((cell - 8) / vm); d.rectangle([x0 + 10, y0 + cell - 34, x0 + 10 + bar, y0 + cell - 26], fill='white', outline='black'); d.text((x0 + 14 + bar, y0 + cell - 42), '1 m', fill='white', font=f1, stroke_width=2, stroke_fill='black')
    d.text((x0 + 2, y0 + cell - 2), m['nimi'][:40], fill='#f4f1ea', font=f2); d.text((x0 + 2, y0 + cell + 20), f"{m['laius_m']:.2f} × {m['korgus_m']:.2f} m", fill='#b9b4a6', font=f2)
sheet.save(os.path.join(OUT, 'eelvaade.jpg'), quality=88); print(len(MANIFEST), 'materjali')
