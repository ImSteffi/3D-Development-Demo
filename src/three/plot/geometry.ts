// Protseduuriline geomeetria: korterelamu (AR-5-01…AR-6-03) ja abihoone (AR-9-01).
// Maja kohalik teljestik: nullpunkt telgede A ja 1 ristumiskohas, +x piki telgi A→E (ida),
// +z telgede 1→4 suunas (lõuna), y = projekti kõrgusmärk (±0,00 = 1. korruse põrand, maapind −0,20).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {houseDims, type UnitSlot} from '../../data';

export type MatKey =
  | 'cladding' | 'accent' | 'panel' | 'roof' | 'plinth' | 'frame' | 'glass' | 'timber' | 'solar' | 'concrete';
export type Parts<K extends string = MatKey> = Partial<Record<K, THREE.BufferGeometry>>;
type V3 = [number, number, number];

export class Builder<K extends string = MatKey> {
  private parts: Partial<Record<K, THREE.BufferGeometry[]>> = {};
  constructor(private railMat: K = 'frame' as K) {}

  add(mat: K, g: THREE.BufferGeometry) {
    const n = g.index ? g.toNonIndexed() : g;
    if (g.index) g.dispose();
    (this.parts[mat] ??= []).push(n);
  }
  box(mat: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(mat, g);
  }
  /** Tala punktist a punkti b; w = laius (horisontaalis risti), h = kõrgus. */
  beam(mat: K, a: V3, b: V3, w: number, h: number) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const g = new THREE.BoxGeometry(w, h, len);
    const m = new THREE.Matrix4().lookAt(va, vb, new THREE.Vector3(0, 1, 0));
    g.applyMatrix4(m);
    const mid = va.add(vb).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.add(mat, g);
  }
  /** XY-kujund, venitatud piki z-telge vahemikus z0…z1. */
  extrude(mat: K, shape: THREE.Shape, z0: number, z1: number) {
    const g = new THREE.ExtrudeGeometry(shape, {depth: z1 - z0, bevelEnabled: false});
    g.translate(0, 0, z0);
    this.add(mat, g);
  }
  /** Piire: käsipuu + alumine vöö + püstvardad punktide a→b vahel (a, b = piirde alus). */
  railing(a: V3, b: V3, h = 1.0, step = 0.13) {
    const top = (p: V3, dy: number): V3 => [p[0], p[1] + dy, p[2]];
    this.beam(this.railMat, top(a, h), top(b, h), 0.05, 0.05);
    this.beam(this.railMat, top(a, 0.08), top(b, 0.08), 0.03, 0.03);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      const thick = i === 0 || i === n ? 0.045 : 0.018;
      this.box(this.railMat, x - thick / 2, x + thick / 2, y, y + h, z - thick / 2, z + thick / 2);
    }
  }
  build(): Parts<K> {
    const out: Parts<K> = {};
    for (const [key, list] of Object.entries(this.parts) as [K, THREE.BufferGeometry[]][]) {
      const merged = mergeGeometries(list, false);
      list.forEach(g => g.dispose());
      if (!merged) continue;
      metricUV(merged);
      merged.computeBoundingSphere();
      out[key] = merged;
    }
    return out;
  }
}

/** UV meetrites: püstpindadel u = x+z, v = y; kaldpindadel/horisontaalis u = z, v = x. */
function metricUV(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(nor.getY(i)) > 0.5) { uv[i * 2] = pos.getZ(i); uv[i * 2 + 1] = pos.getX(i); }
    else { uv[i * 2] = pos.getX(i) + pos.getZ(i); uv[i * 2 + 1] = pos.getY(i); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ───────────────────────── Viilkatusega maht ─────────────────────────

export type Gable = {xw: number; xr: number; xe: number; yBase: number; yEave: number; yRidge: number};
export const roofY = (g: Gable, x: number) => x <= g.xr
  ? g.yEave + (g.yRidge - g.yEave) * (x - g.xw) / (g.xr - g.xw)
  : g.yEave + (g.yRidge - g.yEave) * (g.xe - x) / (g.xe - g.xr);

function pentagon(g: Gable, inset = 0) {
  const s = new THREE.Shape();
  s.moveTo(g.xw + inset, g.yBase);
  s.lineTo(g.xe - inset, g.yBase);
  s.lineTo(g.xe - inset, roofY(g, g.xe - inset) - inset * 0.6);
  s.lineTo(g.xr, g.yRidge - inset * 0.9);
  s.lineTo(g.xw + inset, roofY(g, g.xw + inset) - inset * 0.6);
  s.closePath();
  return s;
}
/** Tagurpidi U-kujuline kest (külgseinad + katusealune) paksusega t. */
function shell(g: Gable, t: number) {
  const mW = (g.yRidge - g.yEave) / (g.xr - g.xw), mE = (g.yRidge - g.yEave) / (g.xe - g.xr);
  const dW = t * Math.hypot(1, mW), dE = t * Math.hypot(1, mE);
  const xi = (mW * g.xw + mE * g.xe + dW - dE) / (mW + mE);
  const yi = g.yEave - dW + mW * (xi - g.xw);
  const s = new THREE.Shape();
  s.moveTo(g.xw, g.yBase);
  s.lineTo(g.xw + t, g.yBase);
  s.lineTo(g.xw + t, g.yEave - dW + mW * t);
  s.lineTo(xi, yi);
  s.lineTo(g.xe - t, g.yEave - dE + mE * t);
  s.lineTo(g.xe - t, g.yBase);
  s.lineTo(g.xe, g.yBase);
  s.lineTo(g.xe, g.yEave);
  s.lineTo(g.xr, g.yRidge);
  s.lineTo(g.xw, g.yEave);
  s.closePath();
  return s;
}
function roofSkin(g: Gable, t = 0.12, lip = 0.05) {
  const s = new THREE.Shape();
  s.moveTo(g.xw - lip, g.yEave - 0.06);
  s.lineTo(g.xr, g.yRidge);
  s.lineTo(g.xe + lip, g.yEave - 0.06);
  s.lineTo(g.xe + lip, g.yEave + t);
  s.lineTo(g.xr, g.yRidge + t * 1.25);
  s.lineTo(g.xw - lip, g.yEave + t);
  s.closePath();
  return s;
}
/** Maht: kest zA…zB (koos eenduva viiluraamiga), täidis zN…zS. */
function gableVolume(b: Builder, g: Gable, zA: number, zB: number, zN: number, zS: number, shellMat: MatKey, t = 0.3) {
  const sh = shell(g, t);
  b.extrude(shellMat, sh, zA + 0.06, zB - 0.06);
  b.extrude('frame', sh, zA, zA + 0.06);
  b.extrude('frame', sh, zB - 0.06, zB);
  b.extrude('cladding', pentagon(g, t * 0.5), zN, zS);
  b.extrude('roof', roofSkin(g), zA - 0.03, zB + 0.03);
}

// ───────────────────────── Korterelamu ─────────────────────────

const D = houseDims;
export const SHELL = 0.34;            // kesta väljaulatus telgjoonest
export const Y_GROUND = D.ground;     // −0,20
export const Y_F2 = D.floor2;         // +3,02
const Y_EAVE = 6.21;                  // katuse alumine serv külgseinal (AR-6-02: +6,21)
const Y_RIDGE = D.ridge;              // +8,30
export const HOOD_N = 0.81, HOOD_S = 1.41;   // viiluraami eenduvus telgedest 1 / 3
export const WALL_N = 0.41, WALL_S = 0.2;    // fassaadipind telgede suhtes
export const LANDING_Z = 4.04;        // telg 1 → 1A
const STAIR_RUN = 5.4;

export type Wing = {id: 'W' | 'E'; x0: number; z0: number; gable: Gable; sign: 1 | -1; outerX: number; sideDepth: number};
export const wings: Wing[] = (['W', 'E'] as const).map(id => {
  const x0 = id === 'W' ? 0 : D.wingWidth;
  const z0 = id === 'W' ? 0 : D.wingShift;
  // Mõlemal mahul on hari nihutatud läände: 27,5° lääne-, 17° idakalle.
  const xw = id === 'W' ? -SHELL : x0;
  const xe = id === 'W' ? D.wingWidth : x0 + D.wingWidth + SHELL;
  const gable: Gable = {xw, xr: xw + 3.94, xe, yBase: Y_GROUND, yEave: Y_EAVE, yRidge: Y_RIDGE};
  return {id, x0, z0, gable, sign: id === 'W' ? -1 : 1, outerX: id === 'W' ? xw : xe, sideDepth: id === 'W' ? 3.36 : 2.36};
});
/** p = kaugus mahu välimisest otsateljest (A või E) keskmise telje C suunas → maja x. */
const px = (w: Wing, p: number) => (w.id === 'W' ? p : 2 * D.wingWidth - p);

function windowZ(b: Builder, xa: number, xb: number, y0: number, y1: number, z: number, dir: 1 | -1, transom = true) {
  const [x0, x1] = xa < xb ? [xa, xb] : [xb, xa];
  b.box('frame', x0, x1, y0, y1, z - dir * 0.05, z + dir * 0.05);
  b.box('glass', x0 + 0.07, x1 - 0.07, y0 + 0.07, y1 - 0.07, z, z + dir * 0.07);
  if (transom && y1 - y0 > 1.7) b.box('frame', x0, x1, y0 + 0.82, y0 + 0.89, z, z + dir * 0.085);
  if (x1 - x0 > 1.9) b.box('frame', (x0 + x1) / 2 - 0.035, (x0 + x1) / 2 + 0.035, y0, y1, z, z + dir * 0.085);
}
function windowX(b: Builder, za: number, zb: number, y0: number, y1: number, x: number, dir: 1 | -1, transom = false) {
  b.box('frame', x - dir * 0.05, x + dir * 0.05, y0, y1, za, zb);
  b.box('glass', x, x + dir * 0.07, y0 + 0.07, y1 - 0.07, za + 0.07, zb - 0.07);
  if (transom && y1 - y0 > 1.7) b.box('frame', x, x + dir * 0.085, y0 + 0.82, y0 + 0.89, za, zb);
}
const panelZ = (b: Builder, mat: MatKey, xa: number, xb: number, y0: number, y1: number, z: number, dir: 1 | -1) =>
  b.box(mat, Math.min(xa, xb), Math.max(xa, xb), y0, y1, z - dir * 0.04, z + dir * 0.045);

export function buildHouse(): Parts {
  const b = new Builder();
  for (const w of wings) {
    const {z0, gable: g} = w;
    const zA = z0 - HOOD_N, zB = z0 + D.wingDepth + HOOD_S;
    const zN = z0 - WALL_N, zS = z0 + D.wingDepth + WALL_S;
    gableVolume(b, g, zA, zB, zN, zS, 'panel');
    // Sokkel
    // Sokkel: rõngas ümber mahu (mitte täisplaat — läbilõikes peab 1. korruse põrand näha jääma)
    b.box('plinth', g.xw - 0.015, g.xe + 0.015, Y_GROUND, 0.12, zA + 0.1, zN + 0.02);
    b.box('plinth', g.xw - 0.015, g.xw + 0.1, Y_GROUND, 0.12, zN + 0.02, zS - 0.05);
    b.box('plinth', g.xe - 0.1, g.xe + 0.015, Y_GROUND, 0.12, zN + 0.02, zS - 0.05);
    b.box('plinth', g.xw + 0.1, g.xe - 0.1, Y_GROUND, 0.12, zS - 0.15, zS - 0.05);

    // ── Põhjafassaad (AR-6-02): aknad põrandast, uks keskmise telje pool ──
    const N = -1 as const;
    const f1: [number, number] = [0.02, 2.12], f2: [number, number] = [Y_F2 + 0.02, Y_F2 + 2.1];
    for (const [a, c] of [[0.7, 1.9], [3.4, 4.6], [6.1, 7.3]]) windowZ(b, px(w, a), px(w, c), ...f1, zN, N);
    panelZ(b, 'accent', px(w, 1.9), px(w, 3.4), ...f1, zN, N);
    panelZ(b, 'accent', px(w, 8.4), px(w, 9.95), 0.02, 2.65, zN, N);
    windowZ(b, px(w, 8.67), px(w, 9.67), 0.02, 2.5, zN - 0.045, N, false);     // välisuks
    b.box('frame', Math.min(px(w, 8.2), px(w, 10.05)), Math.max(px(w, 8.2), px(w, 10.05)), 2.68, 2.76, zN - 0.9, zN); // varikatus
    for (const [a, c] of [[0.7, 1.9], [3.4, 4.6], [6.1, 7.3]]) windowZ(b, px(w, a), px(w, c), ...f2, zN, N);
    panelZ(b, 'accent', px(w, 4.6), px(w, 6.1), ...f2, zN, N);
    windowZ(b, px(w, 8.7), px(w, 9.3), ...f2, zN, N);

    // ── Lõunafassaad (AR-6-03): suured avad, mustad laudisepinnad vahel ──
    const S = 1 as const;
    const s1: [number, number] = [0.02, 2.3];
    for (const [a, c] of [[0.36, 2.66], [3.36, 4.56], [5.79, 7.44], [8.14, 9.34]]) windowZ(b, px(w, a), px(w, c), ...s1, zS, S, a === 3.36 || a === 8.14);
    for (const [a, c] of [[2.66, 3.36], [4.56, 5.3], [7.44, 8.14]]) panelZ(b, 'accent', px(w, a), px(w, c), ...s1, zS, S);
    for (const [a, c] of [[0.36, 2.66], [3.36, 4.56], [8.14, 9.34]]) windowZ(b, px(w, a), px(w, c), ...f2, zS, S);
    for (const [a, c] of [[2.66, 3.36], [6.1, 8.14]]) panelZ(b, 'accent', px(w, a), px(w, c), ...f2, zS, S);

    // Liimpuitraam ja päikesevarjestus viilu all (1. ja 2. korruse akende kohal)
    const xi0 = g.xw + 0.3, xi1 = g.xe - 0.3;
    for (const y of [2.52, 5.3]) {
      b.box('frame', xi0, xi1, y, y + 0.2, zB - 0.22, zB - 0.06);
      for (let z = zS + 0.22; z < zB - 0.3; z += 0.2) b.box('timber', xi0, xi1, y + 0.06, y + 0.15, z, z + 0.06);
    }
    const bayX = px(w, D.bayEnd);
    b.box('frame', bayX - 0.08, bayX + 0.08, Y_GROUND, 2.52, zB - 0.22, zB - 0.06);

    // ── Lõunaterrass: 1,41 m viilu all + 3,5 m pergola all ──
    const zT = zB + D.terraceDepth;
    b.box('timber', w.x0 + 0.02, w.x0 + D.wingWidth - 0.02, -0.14, -0.02, zS, zT);
    const posts = [w.x0 + 0.1, bayX, w.x0 + D.wingWidth - 0.1];
    for (const x of posts) {
      b.box('frame', x - 0.08, x + 0.08, Y_GROUND, 2.45, zT - 0.16, zT);
      b.box('frame', x - 0.07, x + 0.07, 2.25, 2.45, zB, zT - 0.16);
      // privaatsussein terrasside vahel + hoovipiire
      for (let z = zS + 0.1; z < zT - 0.2; z += 0.16) b.box('timber', x - 0.025, x + 0.025, -0.02, z < zB ? 2.45 : 1.15, z, z + 0.09);
      b.box('timber', x - 0.03, x + 0.03, 1.1, 1.17, zB, zT - 0.16);
      for (let z = zT + 0.1; z < zT + 3.9; z += 0.22) b.box('timber', x - 0.02, x + 0.02, Y_GROUND, 0.85, z, z + 0.1);
      b.box('timber', x - 0.03, x + 0.03, 0.82, 0.88, zT, zT + 4.0);
    }
    b.box('frame', posts[0] - 0.08, posts[2] + 0.08, 2.25, 2.45, zT - 0.16, zT);
    for (let z = zB + 0.25; z < zT - 0.3; z += 0.28) b.box('timber', posts[0], posts[2], 2.45, 2.54, z, z + 0.07);

    // ── Külgfassaad (AR-6-02 lääs / AR-6-03 ida, peegelpildis) ──
    const X = w.outerX, sd = w.sign, z = (q: number) => z0 + q;
    windowX(b, z(0.25), z(0.8), 1.65, 2.15, X, sd);
    windowX(b, z(2.05), z(2.7), 3.92, 4.72, X, sd);
    windowX(b, z(5.1), z(6.0), Y_F2 + 0.02, 5.1, X, sd);                         // 2. korruse korteri uks
    b.box('cladding', X - sd * 0.02, X + sd * 0.04, 3.67, 5.1, z(6.0), z(8.35));
    windowX(b, z(8.35), z(9.8), 3.67, 5.1, X, sd);
    windowX(b, z(8.35), z(9.7), 0.55, 2.05, X, sd);
    b.box('accent', X - sd * 0.02, X + sd * 0.045, 0.45, 2.15, z(9.7), z(10.9));
    windowX(b, z(4.97), z(5.97), 0.02, 2.12, X, sd);                              // 1. korruse otsakorteri uks
    b.box('frame', X, X + sd * 1.0, 5.26, 5.36, z(4.4), z(6.6));                 // varikatus ukse kohal

    // ── 1-korruseline külgmaht (tehnoruum / panipaik) ja sissepääsuterrass +3,02 ──
    const xNear = X, xGap = w.x0 + (w.id === 'W' ? 0 : D.wingWidth) + sd * D.sideVolume.gap;
    const xFar = xGap + sd * D.sideVolume.width;
    const zL0 = z(LANDING_Z), zL1 = zL0 + w.sideDepth;
    const lo = Math.min, hi = Math.max;
    b.box('roof', lo(xGap, xFar), hi(xGap, xFar), Y_GROUND, 2.25, zL0 + 0.04, zL1 - 0.04);
    b.box('accent', lo(xNear, xFar), hi(xNear, xFar), 2.25, 2.9, zL0, zL1);
    b.box('frame', lo(xNear, xFar + sd * 0.04), hi(xNear, xFar + sd * 0.04), 2.9, Y_F2, zL0 - 0.04, zL1 + 0.04);
    windowX(b, zL0 + 0.9, zL0 + 1.8, 0, 2.05, xGap, -sd as 1 | -1);              // külgmahu uks läbikäigus
    const xStairIn = X + sd * 0.12, xStairOut = X + sd * 1.42;
    b.railing([xFar, Y_F2, zL0], [xFar, Y_F2, zL1]);
    b.railing([xFar, Y_F2, zL1], [xNear + sd * 0.05, Y_F2, zL1]);
    b.railing([xFar, Y_F2, zL0], [xStairOut, Y_F2, zL0]);

    // ── Välistrepp: 19 astet, laskub põhja suunas ──
    const risers = 19, rise = (Y_F2 - Y_GROUND) / risers, going = STAIR_RUN / (risers - 1);
    for (let i = 0; i < risers - 1; i++) {
      const y = Y_F2 - (i + 1) * rise;
      b.box('concrete', lo(xStairIn, xStairOut), hi(xStairIn, xStairOut), y - 0.06, y, zL0 - (i + 1) * going, zL0 - i * going + 0.02);
    }
    const zFoot = zL0 - STAIR_RUN;
    for (const x of [xStairIn, xStairOut]) b.beam('frame', [x, Y_F2 - 0.16, zL0], [x, Y_GROUND - 0.02, zFoot - 0.1], 0.06, 0.26);
    b.railing([xStairOut, Y_F2, zL0], [xStairOut, Y_GROUND + rise, zFoot + going], 1.0, 0.15);
    const tWall = (zL0 - zA) / STAIR_RUN;   // seinast põhja poole jääv trepiosa saab ka sisekülje piirde
    b.railing([xStairIn, Y_F2 - (Y_F2 - Y_GROUND) * tWall, zA], [xStairIn, Y_GROUND + rise, zFoot + going], 1.0, 0.15);
    b.box('concrete', lo(xStairIn, xStairOut) - 0.1, hi(xStairIn, xStairOut) + 0.1, Y_GROUND, Y_GROUND + 0.04, zFoot - 1.2, zFoot + 0.1);
  }

  // Päikesepaneelid läänepoolse mahu idakaldel (AR-5-03)
  const g = wings[0].gable;
  const slope = Math.atan2(g.yRidge - g.yEave, g.xe - g.xr);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.BoxGeometry(1.62, 0.04, 1.04);
    p.rotateZ(-slope);
    const x = 6.8;
    p.translate(x, roofY(g, x) + 0.22, 3.2 + i * 1.1);
    b.add('solar', p);
  }
  // Katusesild / lumetõke harja lähedal
  b.beam('frame', [5.3, roofY(g, 5.3) + 0.2, 2.6], [5.3, roofY(g, 5.3) + 0.2, 9.4], 0.3, 0.04);
  return b.build();
}

/** Korteri valikumaht: boks × korrus(ed), järgib katuse profiili. */
export function apartmentVolume(slot: Pick<UnitSlot, 'wing' | 'bay' | 'floors'>): THREE.BufferGeometry {
  const w = wings.find(x => x.id === slot.wing)!;
  const g = w.gable, pad = 0.09;
  const pa = slot.bay === 'end' ? -SHELL - pad : D.bayEnd, pb = slot.bay === 'end' ? D.bayEnd : D.wingWidth;
  const xa = Math.min(px(w, pa), px(w, pb)), xb = Math.max(px(w, pa), px(w, pb));
  const lower = slot.floors.includes(1), upper = slot.floors.includes(2);
  const y0 = lower ? Y_GROUND + 0.02 : Y_F2 - 0.06;
  const top = (x: number) => roofY(g, Math.min(Math.max(x, g.xw), g.xe)) + 0.3;
  const s = new THREE.Shape();
  s.moveTo(xa, y0); s.lineTo(xb, y0);
  if (upper) {
    s.lineTo(xb, top(xb));
    if (g.xr > xa && g.xr < xb) s.lineTo(g.xr, top(g.xr));
    s.lineTo(xa, top(xa));
  } else { s.lineTo(xb, Y_F2 - 0.06); s.lineTo(xa, Y_F2 - 0.06); }
  s.closePath();
  const zA = w.z0 - HOOD_N - pad, zB = w.z0 + D.wingDepth + HOOD_S + pad;
  const geo = new THREE.ExtrudeGeometry(s, {depth: zB - zA, bevelEnabled: false});
  geo.translate(0, 0, zA);
  geo.computeBoundingBox();
  return geo;
}

// ───────────────────────── Abihoone ─────────────────────────
// Kohalik nullpunkt hoone keskel maapinnal (y = 0), x piki 5,3 m külge, z piki 4,5 m külge.
export function buildOutbuilding(): Parts {
  const b = new Builder();
  const W = D.outbuilding.width, L = D.outbuilding.depth;
  const g: Gable = {xw: -W / 2, xr: -W / 2 + 1.95, xe: W / 2, yBase: 0, yEave: 2.71, yRidge: 3.75};
  gableVolume(b, g, -L / 2 - 0.25, L / 2 + 0.25, -L / 2, L / 2, 'roof', 0.16);
  b.box('plinth', -W / 2 - 0.02, W / 2 + 0.02, 0, 0.12, -L / 2 - 0.2, L / 2 + 0.2);
  for (const dir of [1, -1] as const) for (let i = 0; i < 3; i++) {
    const x0 = -W / 2 + 0.42 + i * 1.66, z = dir * L / 2;
    for (const x of [x0, x0 + 1.1]) b.box('frame', x - 0.02, x + 0.02, 0.12, 2.22, z, z + dir * 0.02);
    b.box('frame', x0, x0 + 1.1, 2.2, 2.24, z, z + dir * 0.02);
    b.box('frame', x0 + 0.92, x0 + 0.98, 1.05, 1.2, z, z + dir * 0.05);
  }
  return b.build();
}
