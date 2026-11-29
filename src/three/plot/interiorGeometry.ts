// Läbilõike sisemudel: interior.ts andmetest ühendatud geomeetria (maja kohalikus teljestikus).
// Ehitatakse üks kord ja kasutatakse kõigi kolme maja jaoks (majad erinevad ainult tooni poolest).
import * as THREE from 'three';
import {houseDims as D, unitSlots} from '../../data';
import {Builder, HOOD_N, HOOD_S, LANDING_Z, SHELL, WALL_N, WALL_S, Y_F2, Y_GROUND, wings, type Parts, type Wing} from './geometry';
import {bayPlans, endWallOpenings, facadeOpenings, floorPlanOf, partyWall, stairwell, type Furniture, type Rect, type Side, type Wall} from './interior';

export type IMat = 'wall' | 'cap' | 'slab' | 'furn' | 'soft' | 'dark' | 'wood';
export type CutFloor = 1 | 2;

/** Lõike kõrgus korruse põrandast. */
export const CUT_H = 1.3;
export const FLOOR_Y: Record<CutFloor, number> = {1: 0, 2: Y_F2};
/** Lõiketasandi kõrgus maja teljestikus (napilt seinte ülaservast kõrgemal). */
export const cutY = (f: CutFloor) => FLOOR_Y[f] + CUT_H + 0.006;
/** Suletud maja: lõiketasand harjast kõrgemal. */
export const OPEN_Y = D.ridge + 0.6;

const CAP = 0.015;
const C_FACE = 9.8;     // telje C poolse seina sisepind (kesta sisepind)

/** Mahu (p, q) → maja (x, z) kast. */
type PB = (mat: IMat, p0: number, p1: number, y0: number, y1: number, q0: number, q1: number) => void;
const wingX = (w: Wing, p: number) => (w.id === 'W' ? p : 2 * D.wingWidth - p);
const wingXZ = (w: Wing, p: number, q: number): [number, number] => [wingX(w, p), w.z0 + q];

/** Lõigud [from, to] ilma avadeta. */
function solids(from: number, to: number, gaps: [number, number][] = []) {
  const out: [number, number][] = [];
  let at = from;
  for (const [a, b] of [...gaps].sort((x, y) => x[0] - y[0])) {
    if (a > at) out.push([at, Math.min(a, to)]);
    at = Math.max(at, b);
  }
  if (at < to) out.push([at, to]);
  return out;
}
/** Ristkülik a miinus ristkülik h → kuni neli ristkülikut. */
function minus(a: Rect, h: Rect): Rect[] {
  const [p0, q0, p1, q1] = a, [hp0, hq0, hp1, hq1] = h;
  if (hp0 >= p1 || hp1 <= p0 || hq0 >= q1 || hq1 <= q0) return [a];
  const out: Rect[] = [];
  if (hq0 > q0) out.push([p0, q0, p1, hq0]);
  if (hq1 < q1) out.push([p0, hq1, p1, q1]);
  const qa = Math.max(q0, hq0), qb = Math.min(q1, hq1);
  if (hp0 > p0) out.push([p0, qa, hp0, qb]);
  if (hp1 < p1) out.push([hp1, qa, p1, qb]);
  return out;
}

function wall(pb: PB, w: Wall, y0: number) {
  const t = (w.t ?? 0.09) / 2, top = y0 + CUT_H;
  for (const [a, b] of solids(w.from, w.to, w.gaps)) {
    const r: Rect = w.dir === 'p' ? [a, w.c - t, b, w.c + t] : [w.c - t, a, w.c + t, b];
    pb('wall', r[0], r[2], y0, top - CAP, r[1], r[3]);
    pb('cap', r[0], r[2], top - CAP, top, r[1], r[3]);
  }
}

/** Riba ristküliku küljel s laiusega d. */
function edge([p0, q0, p1, q1]: Rect, s: Side, d: number): Rect {
  return s === 'N' ? [p0, q0, p1, q0 + d] : s === 'S' ? [p0, q1 - d, p1, q1] : s === 'O' ? [p0, q0, p0 + d, q1] : [p1 - d, q0, p1, q1];
}

function furnish(b: Builder<IMat>, pb: PB, w: Wing, f: Furniture, y0: number) {
  const box = (mat: IMat, r: Rect, h0: number, h1: number) => pb(mat, r[0], r[2], y0 + h0, y0 + h1, r[1], r[3]);
  switch (f.kind) {
    case 'block': box(f.mat ?? 'furn', f.rect, f.y0 ?? 0, Math.min(f.h, CUT_H)); break;
    case 'inset': box('dark', f.rect, f.h - 0.02, f.h + 0.012); break;
    case 'bed': {
      const r = f.rect, along = f.head === 'N' || f.head === 'S';
      box('furn', r, 0.06, 0.3);
      box('soft', [r[0] + 0.03, r[1] + 0.03, r[2] - 0.03, r[3] - 0.03], 0.3, 0.48);
      box('furn', edge(r, f.head, 0.06), 0, 0.85);
      // padjad: üks (kitsas voodi) või kaks
      const width = along ? r[2] - r[0] : r[3] - r[1], n = width > 1.3 ? 2 : 1;
      const strip = edge([r[0] + 0.1, r[1] + 0.1, r[2] - 0.1, r[3] - 0.1], f.head, 0.42);
      for (let i = 0; i < n; i++) {
        const a = i / n, c = (i + 1) / n, g = n > 1 ? 0.05 : 0;
        const pr: Rect = along
          ? [strip[0] + (strip[2] - strip[0]) * a + g, strip[1], strip[0] + (strip[2] - strip[0]) * c - g, strip[3]]
          : [strip[0], strip[1] + (strip[3] - strip[1]) * a + g, strip[2], strip[1] + (strip[3] - strip[1]) * c - g];
        box('furn', pr, 0.48, 0.58);
      }
      // tekk jalutsi pool
      const foot: Side = ({N: 'S', S: 'N', O: 'C', C: 'O'} as const)[f.head];
      const len = along ? r[3] - r[1] : r[2] - r[0];
      box('furn', edge([r[0] + 0.02, r[1] + 0.02, r[2] - 0.02, r[3] - 0.02], foot, len * 0.55), 0.48, 0.52);
      break;
    }
    case 'sofa': {
      box('soft', f.rect, 0.08, 0.42);
      box('soft', edge(f.rect, f.back, 0.22), 0.08, 0.78);
      const arms: Side[] = f.back === 'N' || f.back === 'S' ? ['O', 'C'] : ['N', 'S'];
      for (const s of arms) box('soft', edge(f.rect, s, 0.16), 0.08, 0.6);
      break;
    }
    case 'table': {
      const h = f.h ?? 0.74, [x, z] = wingXZ(w, ...f.at);
      const top = new THREE.CylinderGeometry(f.r, f.r, 0.04, 28);
      top.translate(x, y0 + h - 0.02, z);
      b.add('furn', top);
      const leg = new THREE.CylinderGeometry(0.05, 0.16, h - 0.04, 10);
      leg.translate(x, y0 + (h - 0.04) / 2, z);
      b.add('furn', leg);
      for (let i = 0; i < (f.chairs ?? 0); i++) {
        const a = Math.PI / 4 + i * Math.PI * 2 / f.chairs!, d = f.r + 0.22;
        const seat = new THREE.CylinderGeometry(0.21, 0.17, 0.45, 12);
        seat.translate(x + Math.cos(a) * d, y0 + 0.225, z + Math.sin(a) * d);
        b.add('soft', seat);
      }
      break;
    }
    case 'wc': {
      const r = f.rect;
      box('furn', edge(r, f.back, 0.18), 0, 0.8);
      const along = f.back === 'N' || f.back === 'S';
      const bowl: Rect = along ? [r[0], r[1] + (f.back === 'N' ? 0.18 : 0), r[2], r[3] - (f.back === 'S' ? 0.18 : 0)]
        : [r[0] + (f.back === 'O' ? 0.18 : 0), r[1], r[2] - (f.back === 'C' ? 0.18 : 0), r[3]];
      box('furn', bowl, 0.08, 0.42);
      break;
    }
    case 'shower': {
      box('furn', f.rect, 0, 0.05);
      const r = f.rect;
      box('dark', [(r[0] + r[2]) / 2 - 0.06, (r[1] + r[3]) / 2 - 0.06, (r[0] + r[2]) / 2 + 0.06, (r[1] + r[3]) / 2 + 0.06], 0.05, 0.056);
      break;
    }
  }
}

/** 4-toalise korteri trepp: 5 astet lääne suunas, 7 pöördastet, 5 astet tagasi (18 tõusu). */
function stairs(pb: PB) {
  const [p0, q0, p1, q1] = stairwell, rise = Y_F2 / 18, mid = (q0 + q1) / 2, turn = p1 - 1.5;
  const steps: Rect[] = [];
  for (let i = 0; i < 5; i++) steps.push([p1 - 0.3 * (i + 1), mid + 0.08, p1 - 0.3 * i, q1]);
  const pm = p0 + (turn - p0) * 0.58;
  steps.push(
    [pm, mid + 0.08, turn, q1], [p0, q1 - 0.5, pm, q1], [p0, mid + 0.08, pm, q1 - 0.5], [p0, mid - 0.37, pm, mid + 0.08],
    [p0, q0 + 0.42, pm, mid - 0.37], [p0, q0, pm, q0 + 0.42], [pm, q0, turn, mid - 0.08],
  );
  for (let i = 0; i < 5; i++) steps.push([turn + 0.3 * i, q0, turn + 0.3 * (i + 1), mid - 0.08]);
  steps.forEach(([a, c, d, e], i) => {
    const y = (i + 1) * rise;
    pb('furn', a, d, i < 6 ? 0 : y - 0.2, y, c, e);
  });
}

export type RoomAnchor = {nr: string; x: number; z: number; y: number};
export type Interior = {
  /** seinad, vahelaed, mööbel — üks ühendatud võrk materjali kohta */
  parts: Parts<IMat>;
  /** korteri põrandapind korrusel (toonitav, klikitav): plates[KRT NR][korrus] */
  plates: Record<number, Partial<Record<CutFloor, THREE.BufferGeometry>>>;
  /** korteri piirjoon seinte ülaserval */
  outlines: Record<number, Partial<Record<CutFloor, THREE.BufferGeometry>>>;
  /** ruumisiltide ankrud maja teljestikus */
  rooms: Record<number, Partial<Record<CutFloor, RoomAnchor[]>>>;
};

let cached: Interior | undefined;
export function buildInterior(): Interior {
  if (cached) return cached;
  const b = new Builder<IMat>('dark');
  const plates: Interior['plates'] = {}, outlines: Interior['outlines'] = {}, rooms: Interior['rooms'] = {};

  for (const w of wings) {
    const pb: PB = (mat, p0, p1, y0, y1, q0, q1) => b.box(mat, wingX(w, p0), wingX(w, p1), y0, y1, w.z0 + q0, w.z0 + q1);
    const qN = -WALL_N + 0.012, qS = D.wingDepth + WALL_S - 0.012;     // fassaadipinnad (napilt seespool)
    const qA = -HOOD_N + 0.012, qB = D.wingDepth + HOOD_S - 0.012;     // viiluraami otsad
    const pIn = -0.04;

    for (const floor of [1, 2] as const) {
      const y0 = FLOOR_Y[floor], top = y0 + CUT_H;
      // Vahelagi / põrandaplaat (2. korrusel trepiavaga)
      const slab: Rect = [pIn, qN, C_FACE, qS];
      for (const r of floor === 2 ? minus(slab, stairwell) : [slab]) pb('slab', r[0], r[2], y0 - (floor === 2 ? 0.3 : 0.1), y0, r[1], r[3]);

      // Kesta küljeseinte täidis (lõikepind) kogu viiluraami pikkuses
      const base = floor === 1 ? Y_GROUND + 0.01 : y0 - 0.3;
      for (const [a, c] of [[-SHELL + 0.012, 0], [C_FACE - 0.01, D.wingWidth - 0.006]]) {
        pb('wall', a, c, base, top - CAP, qA, qB);
        pb('cap', a, c, top - CAP, top, qA, qB);
      }
      // Otsaseina uksed-aknad: tume märk sisepinnal
      for (const [a, c, sill] of endWallOpenings[floor]) pb('dark', 0, 0.025, y0 + sill, top - CAP, a, c);

      // Põhja- ja lõunasein fassaadiavadega; avades raami lõikepind
      const fo = facadeOpenings[floor];
      for (const [gaps, qa, qc, qFrame] of [[fo.N, qN, 0, -WALL_N], [fo.S, D.wingDepth, qS, D.wingDepth + WALL_S]] as const) {
        for (const [a, c] of solids(0, C_FACE - 0.01, [...gaps])) {
          pb('wall', a, c, y0, top - CAP, qa, qc);
          pb('cap', a, c, top - CAP, top, qa, qc);
        }
        for (const [a, c] of gaps) pb('cap', a, c, top - CAP, top, qFrame - 0.05, qFrame + 0.05);
      }
      wall(pb, partyWall, y0);

      for (const bay of ['end', 'middle'] as const) {
        const plan = bayPlans[bay][floor];
        if (!plan) continue;
        plan.walls.forEach(x => wall(pb, x, y0));
        plan.furniture.forEach(f => furnish(b, pb, w, f, y0));
      }
    }
    stairs(pb);

    // 1-korruseline külgmaht (tehnoruum / panipaik): seinad + põrand, nähtav 1. korruse lõikes
    const sd = w.sign, xGap = w.outerX - sd * SHELL + sd * D.sideVolume.gap, xFar = xGap + sd * D.sideVolume.width;
    const x0 = Math.min(xGap, xFar) + 0.012, x1 = Math.max(xGap, xFar) - 0.012;
    const z0 = w.z0 + LANDING_Z + 0.052, z1 = w.z0 + LANDING_Z + w.sideDepth - 0.052, t = 0.16, top = CUT_H;
    b.box('slab', x0, x1, Y_GROUND + 0.01, -0.02, z0, z1);
    for (const [a, c, d, e] of [[x0, x1, z0, z0 + t], [x0, x1, z1 - t, z1], [x0, x0 + t, z0 + t, z1 - t], [x1 - t, x1, z0 + t, z1 - t]]) {
      b.box('wall', a, c, -0.02, top - CAP, d, e);
      b.box('cap', a, c, top - CAP, top, d, e);
    }
  }

  // Korterite põrandapinnad, piirjooned ja ruumisiltide ankrud
  for (const u of unitSlots) {
    const w = wings.find(x => x.id === u.wing)!;
    plates[u.nr] = {}; outlines[u.nr] = {}; rooms[u.nr] = {};
    for (const floor of [1, 2] as const) {
      const plan = floorPlanOf(u, floor);
      if (!plan) continue;
      const y0 = FLOOR_Y[floor];
      const pl = new Builder<'x'>('x');
      for (const [p0, q0, p1, q1] of plan.plate) pl.box('x', wingX(w, p0), wingX(w, p1), y0 + 0.001, y0 + 0.014, w.z0 + q0, w.z0 + q1);
      plates[u.nr][floor] = pl.build().x!;
      const ol = new Builder<'x'>('x'), [p0, q0, p1, q1] = plan.outline, d = 0.07, ya = y0 + CUT_H - 0.03, yb = y0 + CUT_H + 0.004;
      const xa = Math.min(wingX(w, p0), wingX(w, p1)), xb = Math.max(wingX(w, p0), wingX(w, p1)), za = w.z0 + q0, zb = w.z0 + q1;
      ol.box('x', xa - d, xb + d, ya, yb, za - d, za + d);
      ol.box('x', xa - d, xb + d, ya, yb, zb - d, zb + d);
      ol.box('x', xa - d, xa + d, ya, yb, za + d, zb - d);
      ol.box('x', xb - d, xb + d, ya, yb, za + d, zb - d);
      outlines[u.nr][floor] = ol.build().x!;
      rooms[u.nr][floor] = plan.rooms.map(r => {
        const [a, c, d2, e] = r.rects[0];
        const [x, z] = wingXZ(w, ...(r.at ?? [(a + d2) / 2, (c + e) / 2]));
        return {nr: `${u.nr}${r.nr}`, x, z, y: y0 + 0.5};
      });
    }
  }
  return cached = {parts: b.build(), plates, outlines, rooms};
}
