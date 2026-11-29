// Linnaosa mahtude geomeetria: src/district.json (scripts/digitize-district.py) → three.js.
// Maailm: x = ida, z = lõuna (põhi on −z), y = üles; ühik meeter; nullpunkt aluskaardi keskel.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import raw from '../../district.json';
import type {Stage} from '../../data';

export type BuildingType =
  | 'apartment2' | 'apartment3' | 'rowhouse' | 'semi' | 'detached' | 'commercial' | 'kindergarten' | 'pavilion';

export type Building = {
  id: number;
  type: BuildingType;
  stage: Stage;
  plot: number | null;
  floors: number;
  height: number;
  area: number;
  center: [number, number];
  rect: {w: number; d: number; angle: number; fill: number};
  polygon: [number, number][];
};

export const district = raw as unknown as {
  extent: {width: number; depth: number};
  texture: string;
  /** Algne üksik esiletõstetud krunt; uued krundid lisa massiivi `plots`. */
  highlightPlot?: {number: number; label?: string; polygon: [number, number][]};
  /** Valikuline: krundipiirid numbri järgi (sama kuju mis highlightPlot). */
  plots?: {number: number; label?: string; polygon: [number, number][]}[];
  buildings: Building[];
};

export const TYPE_LABEL: Record<BuildingType, string> = {
  apartment2: '2-korruseline kortermaja',
  apartment3: '3-korruseline kortermaja',
  rowhouse: 'Ridaelamu',
  semi: 'Kaksikelamu',
  detached: 'Üksikelamu',
  commercial: 'Äri- ja teenindushoone',
  kindergarten: 'Lasteaed ja kogukonnahoone',
  pavilion: 'Paviljon',
};

const FLAT_ROOF = new Set<BuildingType>(['apartment3', 'commercial', 'kindergarten', 'pavilion']);

function extrude(points: [number, number][], depth: number, bevel?: {t: number; s: number}) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, bevel
    ? {depth: depth - bevel.t, bevelEnabled: true, bevelThickness: bevel.t, bevelSize: bevel.s, bevelOffset: -bevel.s, bevelSegments: 1}
    : {depth, bevelEnabled: false});
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Viilkatus ristkülikule: räästas kõrgusel `eaves`, hari piki pikemat telge kõrgusel `ridge`. */
function gable(b: Building, eaves: number, ridge: number) {
  const a = (b.rect.angle * Math.PI) / 180;
  const [cx, cz] = b.center;
  const over = 0.5; // räästa üleulatus
  const hw = b.rect.w / 2 + over, hd = b.rect.d / 2 + over;
  const u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  const P = (su: number, sv: number, y: number) =>
    new THREE.Vector3(cx + u[0] * su * hw + v[0] * sv * hd, y, cz + u[1] * su * hw + v[1] * sv * hd);
  const e0 = eaves - 0.25;
  const A = P(-1, -1, e0), B = P(1, -1, e0), C = P(1, 1, e0), D = P(-1, 1, e0), R0 = P(-1, 0, ridge), R1 = P(1, 0, ridge);
  const centre = new THREE.Vector3(cx, e0, cz);
  const pos: number[] = [];
  const n = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), mid = new THREE.Vector3();
  const tri = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => {
    n.crossVectors(ab.subVectors(q, p), ac.subVectors(r, p));
    mid.copy(p).add(q).add(r).divideScalar(3).sub(centre);
    const flip = n.dot(mid) < 0;
    for (const w of flip ? [p, r, q] : [p, q, r]) pos.push(w.x, w.y, w.z);
  };
  tri(A, B, R1); tri(A, R1, R0);      // põhjapoolne kalle
  tri(D, C, R1); tri(D, R1, R0);      // lõunapoolne kalle
  tri(A, D, R0); tri(B, C, R1);       // viilud
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function rectCorners(b: Building): [number, number][] {
  const a = (b.rect.angle * Math.PI) / 180;
  const [cx, cz] = b.center;
  const hw = b.rect.w / 2, hd = b.rect.d / 2;
  const u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) =>
    [cx + u[0] * su * hw + v[0] * sv * hd, cz + u[1] * su * hw + v[1] * sv * hd] as [number, number]);
}

const strip = (g: THREE.BufferGeometry) => {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  out.clearGroups();
  return out;
};

const cache = new Map<number, THREE.BufferGeometry>();
/** Ühe hoone mass (asukoht maailmakoordinaatides, värvita). */
export function buildingGeometry(b: Building): THREE.BufferGeometry {
  let g = cache.get(b.id);
  if (g) return g;
  if (FLAT_ROOF.has(b.type)) {
    g = strip(extrude(b.polygon, b.height));
  } else if (b.rect.fill >= 0.92) {
    const eaves = b.height * 0.64;
    g = mergeGeometries([strip(extrude(rectCorners(b), eaves)), gable(b, eaves, b.height)])!;
  } else {
    // liigendatud põhiplaan: kelpkatuse vihje faasitud ülaservana
    g = strip(extrude(b.polygon, b.height, {t: 2.3, s: Math.min(3.6, b.rect.d * 0.26)}));
  }
  cache.set(b.id, g);
  return g;
}

function painted(b: Building, wall: THREE.Color, roof: THREE.Color) {
  const g = buildingGeometry(b).clone();
  const nrm = g.getAttribute('normal');
  const col = new Float32Array(nrm.count * 3);
  for (let i = 0; i < nrm.count; i++) (nrm.getY(i) > 0.2 ? roof : wall).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Mitu hoonet üheks võrguks; `owner[kolmnurk]` = hoone indeks massiivis `list`. */
export function mergedBuildings(list: Building[], wall: string, roof: string) {
  const w = new THREE.Color(wall), r = new THREE.Color(roof);
  const parts = list.map(b => painted(b, w, r));
  const geometry = mergeGeometries(parts)!;
  const owner = new Uint16Array(geometry.getAttribute('position').count / 3);
  let t = 0;
  parts.forEach((p, i) => {
    const n = p.getAttribute('position').count / 3;
    owner.fill(i, t, t + n);
    t += n;
    p.dispose();
  });
  return {geometry, owner};
}

export function plotShape(polygon: [number, number][]) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(polygon.map(([x, z]) => new THREE.Vector2(x, -z))));
  g.rotateX(-Math.PI / 2);
  return g;
}

export function polygonCentre(polygon: [number, number][]): [number, number] {
  const s = polygon.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
  return [s[0] / polygon.length, s[1] / polygon.length];
}

/** Kumer kate (monotone chain) — krundi ligikaudne piir, kui JSON-is hulknurka pole. */
function convexHull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half(pts.reverse())];
}

export type PlotGeometry = {
  number: number;
  /** Krundipiir; `exact: false` = tuletatud hoonete ümbrisest. */
  polygon: [number, number][];
  exact: boolean;
  buildings: Building[];
  /** Sildi ankur maapinnal [x, z]. */
  anchor: [number, number];
  /** Kõrgeima hoone kõrgus krundil (m). */
  top: number;
};

/**
 * Detailplaneeringu krundi geomeetria numbri järgi: hulknurk `plots` / `highlightPlot` alt,
 * selle puudumisel krundi numbriga märgitud hoonete ümbris. `null`, kui midagi ei leidu.
 */
export function plotGeometry(number: number): PlotGeometry | null {
  const buildings = district.buildings.filter(b => b.plot === number);
  const top = buildings.reduce((m, b) => Math.max(m, b.height), 0);
  const known = district.plots?.find(p => p.number === number)
    ?? (district.highlightPlot?.number === number ? district.highlightPlot : undefined);
  if (known && known.polygon.length >= 3) {
    return {number, polygon: known.polygon, exact: true, buildings, anchor: polygonCentre(known.polygon), top};
  }
  if (!buildings.length) return null;
  const anchor = polygonCentre(buildings.map(b => b.center));
  const hull = convexHull(buildings.flatMap(b => b.polygon));
  if (hull.length < 3) return null;
  const pad = 6; // m — ümbris veidi hoonetest väljapoole
  const polygon = hull.map(([x, z]) => {
    const dx = x - anchor[0], dz = z - anchor[1], d = Math.hypot(dx, dz) || 1;
    return [x + (dx / d) * pad, z + (dz / d) * pad] as [number, number];
  });
  return {number, polygon, exact: false, buildings, anchor, top};
}
