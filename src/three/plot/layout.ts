// Krundi paigutus — AS-4-02 asendiplaani L-EST97 nurgakoordinaatidest.
// Kohalik teljestik: +X = ida, −Z = põhi, +Y = üles; 1 ühik = 1 m.
// Nullpunkt = L-EST97 (X/northing 6477812, Y/easting 661105), krundi keskkoha lähedal; maapind y = 0.
import {houses} from '../../data';

const ORIGIN_E = 661105;
const ORIGIN_N = 6477812;
export type XZ = [number, number];
/** L-EST97 (northing, easting) → kohalik [x, z]. */
export const fromLest = (northing: number, easting: number): XZ => [easting - ORIGIN_E, -(northing - ORIGIN_N)];
/** Asendiplaani väljalõike piksel (plot-site.png, 0,1408 m/px, põhi üleval) → kohalik [x, z]. */
export const fromPx = (px: number, py: number): XZ => [(px - 35) * 0.1408 - 105, (py - 155) * 0.1408 - 38];

// Majad on pööratud 14,51° päripäeva (telg A→E osutab ida-kagusse).
export const HOUSE_ROT = -14.51 * Math.PI / 180;
// Abihooned ja kinnistusisene tee järgivad põhjapiiri: 22,0°.
export const ROAD_ROT = -22 * Math.PI / 180;

// POS 1/2/3 nurgapunkt nr 1 (läänepoolse mahu loodenurk).
const corner1: Record<number, [number, number]> = {
  1: [6477825.62, 661054.63],
  2: [6477811.81, 661093.92],
  3: [6477796.49, 661139.02],
};
// Maja kohalik nullpunkt = telgede A ja 1 ristumiskoht; nurk 1 on sellest 0,34 m läänes ja 0,41 m põhjas.
const c = Math.cos(HOUSE_ROT), s = Math.sin(HOUSE_ROT);
/** Maja kohalik (x ida suunas piki telgi, z lõuna suunas) → krundi [x, z]. */
export function houseToWorld(pos: number, lx: number, lz: number): XZ {
  const [ox, oz] = housePosition[pos];
  return [ox + lx * c + lz * s, oz - lx * s + lz * c];
}
export const housePosition: Record<number, XZ> = Object.fromEntries(Object.entries(corner1).map(([pos, [n, e]]) => {
  const [x, z] = fromLest(n, e);
  return [pos, [x + 0.34 * c + 0.41 * s, z - 0.34 * s + 0.41 * c] as XZ];
}));

// Abihoonete keskpunktid (POS 1a/2a/3a nurkade keskmine; 1a tabelis on trükiviga, võetud 1.–2. nurga järgi).
export const outbuildingPosition: Record<number, XZ> = {
  1: [-42.25, -32.54],
  2: [15.9, -9.0],
  3: [54.8, 6.75],
};
// Tee teljestik: nullpunkt abihoone 2a keskel, s piki teed (ida-kagusse), v risti (lõunasse).
export const roadOrigin = outbuildingPosition[2];

// Kinnistu piir (digitud asendiplaanilt; pindala ≈ 8,8 tuh m²).
export const plotBoundary: XZ[] = [fromPx(410, 80), fromPx(1268, 410), fromPx(1162, 822), fromPx(222, 560)];

// Avalik garniitsõelmetest jalgtee põhjast lõunasse.
export const footpath: XZ[] = [
  fromPx(1062, 262), fromPx(1040, 300), fromPx(965, 335), fromPx(935, 400), fromPx(888, 452), fromPx(880, 500),
  fromPx(925, 565), fromPx(955, 620), fromPx(940, 670), fromPx(880, 705), fromPx(848, 752),
];

// Maastikuvormid (muldvallid): [x, z, raadius x, raadius z, kõrgus, pööre].
export const mounds: [XZ, number, number, number, number][] = [
  [fromPx(298, 492), 5.5, 8.5, 1.1, 0.3],
  [fromPx(596, 566), 6, 4, 0.8, -0.5],
  [fromPx(836, 622), 7, 4.5, 0.9, -0.4],
  [fromPx(925, 548), 4, 6, 0.8, 0.2],
  [fromPx(756, 318), 5, 3.2, 0.6, -0.4],
  [fromPx(1010, 420), 4.5, 3, 0.6, -0.4],
];

// Kõrghaljastus: [px, py, võra raadius, säilitatav?]
export const trees: [XZ, number, boolean][] = ([
  [440, 108, 2.4, true], [592, 152, 2.2, true], [668, 268, 2.6, false], [618, 298, 3.2, true],
  [338, 410, 3.0, true], [398, 546, 3.4, true], [436, 566, 2.2, true], [582, 540, 2.2, false],
  [618, 576, 3.2, true], [742, 300, 2.0, false], [832, 380, 2.2, false], [962, 388, 2.2, false],
  [1082, 346, 2.0, false], [1096, 446, 2.2, false], [916, 492, 2.6, true], [962, 576, 2.4, true],
  [884, 640, 3.2, true], [1010, 692, 3.0, true], [992, 748, 2.2, false], [1216, 436, 2.6, true],
  [1216, 492, 3.0, true], [1202, 546, 2.6, true], [1190, 602, 2.6, true], [1182, 660, 2.4, true],
  [1140, 782, 2.6, true], [1072, 760, 2.2, false], [352, 300, 2.0, false], [300, 600, 2.4, true],
  [540, 660, 2.4, false], [720, 712, 2.2, false], [556, 268, 2.0, false], [1132, 706, 2.2, false],
] as [number, number, number, boolean][]).map(([px, py, r, kept]) => [fromPx(px, py), r, kept]);

export const houseByPos = Object.fromEntries(houses.map(h => [h.pos, h]));
