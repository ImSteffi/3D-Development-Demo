// Korterite siseplaneering läbilõikevaate jaoks — joonistelt AR-5-01 (1. korrus) ja AR-5-02 (2. korrus).
//
// Kõik mõõdud on MAHU kohalikus teljestikus (p, q), meetrites:
//   p = kaugus mahu välimisest otsateljest (A läänemahul, E idamahul) keskmise telje C suunas,
//   q = kaugus mahu põhjateljest (telg 1 läänemahul, telg 2 idamahul) lõuna suunas.
// Idamaht on läänemahu peegelpilt telje C suhtes ja 3,5 m lõuna pool, seega kirjeldatakse ainult
// kaks boksi: otsaboks (KRT 5/6 = KRT 1/2) ja keskmine boks (KRT 4 = KRT 3). Teisendus maja teljestikku
// on failis interiorGeometry.ts (läänemaht: x = p, z = q; idamaht: x = 20,2 − p, z = 3,5 + q).
//
// Siseseinte sisepinnad: välissein p = 0,01 / q = 0 / q = 11,66; korteritevaheline sein (telg B) 5,27…5,53;
// telje C poolne sein joonisel 9,97, mudelis 9,80 (välismudeli kest on seal paksem — keskmine boks on ~17 cm kitsam).
import {unitSlots, type UnitSlot} from '../../data';

/** [p0, q0, p1, q1] */
export type Rect = [number, number, number, number];
/** Külg mahu teljestikus: N = põhi (−q), S = lõuna (+q), O = välimine ots (−p), C = telje C pool (+p). */
export type Side = 'N' | 'S' | 'O' | 'C';

/** Sirge vahesein: dir 'p' = kulgeb piki p-telge kohal q = c; dir 'q' = kulgeb piki q-telge kohal p = c (c = seina telg). */
export type Wall = {
  dir: 'p' | 'q';
  c: number;
  from: number;
  to: number;
  /** paksus, vaikimisi 0,09 */
  t?: number;
  /** ukseavad [algus, lõpp] piki seina */
  gaps?: [number, number][];
};

export type Furniture =
  | {kind: 'bed'; rect: Rect; head: Side}
  | {kind: 'sofa'; rect: Rect; back: Side}
  | {kind: 'table'; at: [number, number]; r: number; h?: number; chairs?: number}
  | {kind: 'wc'; rect: Rect; back: Side}
  | {kind: 'shower'; rect: Rect}
  /** Lihtne plokk: tööpind, kapp, laud, saunalava, šaht … */
  | {kind: 'block'; rect: Rect; h: number; mat?: 'furn' | 'soft' | 'dark' | 'wood' | 'wall'; y0?: number}
  /** Tööpinna sisse süvistatud valamu/pliit (tume märk plokil kõrgusega h). */
  | {kind: 'inset'; rect: Rect; h: number};

export type RoomPlan = {
  /** ruumi numbri lõpp (KRT 5 → "505"): vastab andmetes unitSlots[].rooms[].nr = `${korter}${nr}` */
  nr: string;
  rects: Rect[];
  /** sildi asukoht; vaikimisi esimese ristküliku keskpunkt */
  at?: [number, number];
};

export type FloorPlan = {
  /** korteri põrandapind sellel korrusel (toonitav ja klikitav) */
  plate: Rect[];
  /** korteri piirjoon (seinte telgedel) */
  outline: Rect;
  rooms: RoomPlan[];
  walls: Wall[];
  furniture: Furniture[];
};

const COUNTER = 0.9, TALL = 1.25, DESK = 0.75;

// ── Otsaboks: 3-toaline korter (KRT 1, 5 = 1. korrus; KRT 2, 6 = 2. korrus — plaan on sama) ──
const endBay: FloorPlan = {
  plate: [[0, 0, 5.27, 11.66]],
  outline: [-0.17, -0.2, 5.4, 11.76],
  rooms: [
    {nr: '01', rects: [[1.47, 4.17, 4.25, 6.07], [0.01, 4.87, 1.47, 6.07]]},
    {nr: '02', rects: [[0.01, 3.52, 1.4, 4.78]]},
    {nr: '03', rects: [[0.01, 0, 2.56, 3.44], [1.47, 3.44, 2.56, 4.09]]},
    {nr: '04', rects: [[2.68, 0, 5.27, 4.09]]},
    {nr: '05', rects: [[0.01, 6.15, 3.14, 11.66], [3.14, 8.95, 5.27, 11.66]], at: [2.3, 9.6]},
    {nr: '06', rects: [[3.24, 6.63, 5.27, 8.85], [3.24, 6.15, 4.25, 6.63]]},
    {nr: '07', rects: [[4.33, 5.02, 5.27, 6.37]]},
    {nr: '08', rects: [[4.33, 4.17, 5.04, 4.95]]},
  ],
  walls: [
    {dir: 'q', c: 2.62, from: 0, to: 4.09, t: 0.12},                                   // magamistubade vahel
    {dir: 'p', c: 4.13, from: 1.47, to: 5.27, gaps: [[1.6, 2.43], [2.8, 3.65]]},       // magamistoad | esik
    {dir: 'p', c: 3.48, from: 0.01, to: 1.47},                                         // garderoob
    {dir: 'q', c: 1.435, from: 3.44, to: 4.87},
    {dir: 'p', c: 4.825, from: 0.01, to: 1.47, gaps: [[0.3, 1.2]]},
    {dir: 'q', c: 4.29, from: 4.17, to: 6.63, gaps: [[4.32, 4.72], [5.2, 5.95]]},      // vent. ja WC uksed
    {dir: 'p', c: 4.985, from: 4.33, to: 5.27},
    {dir: 'p', c: 6.41, from: 4.33, to: 5.27},
    {dir: 'p', c: 6.11, from: 0.01, to: 4.25, gaps: [[1.64, 2.55], [3.37, 4.1]]},      // esik | köök, duširuumi uks
    {dir: 'q', c: 3.19, from: 6.15, to: 8.95, t: 0.1},                                 // duširuumi läänesein
    {dir: 'p', c: 8.9, from: 3.14, to: 5.27, t: 0.1},
  ],
  furniture: [
    // 03 magamistuba
    {kind: 'bed', rect: [0.06, 0.08, 0.96, 2.08], head: 'N'},
    {kind: 'block', rect: [1.92, 0.1, 2.54, 1.5], h: DESK},
    {kind: 'block', rect: [0.03, 2.86, 1.45, 3.42], h: TALL},
    // 04 magamistuba
    {kind: 'bed', rect: [3.25, 1.02, 5.25, 2.62], head: 'C'},
    {kind: 'block', rect: [4.85, 0.52, 5.25, 0.94], h: 0.45},
    {kind: 'block', rect: [4.85, 2.7, 5.25, 3.12], h: 0.45},
    {kind: 'block', rect: [3.85, 3.5, 5.25, 4.06], h: TALL},
    // 02 garderoob, 08 vent
    {kind: 'block', rect: [0.03, 3.55, 0.5, 4.75], h: TALL},
    {kind: 'block', rect: [4.6, 4.2, 5.02, 4.9], h: 1.1, mat: 'dark'},
    // 07 WC
    {kind: 'wc', rect: [4.62, 5.72, 5.0, 6.35], back: 'S'},
    {kind: 'block', rect: [4.95, 5.08, 5.25, 5.45], h: 0.8},
    {kind: 'block', rect: [4.33, 6.45, 5.27, 6.63], h: 1.3, mat: 'wall'},              // tehnošaht
    // 06 duširuum
    {kind: 'shower', rect: [4.37, 6.66, 5.25, 7.54]},
    {kind: 'block', rect: [3.26, 8.28, 5.25, 8.84], h: 0.85},
    {kind: 'inset', rect: [3.7, 8.38, 4.25, 8.74], h: 0.85},
    // 05 köök-elutuba
    {kind: 'block', rect: [0.03, 6.16, 1.64, 6.76], h: COUNTER},
    {kind: 'inset', rect: [0.5, 6.26, 1.1, 6.66], h: COUNTER},
    {kind: 'block', rect: [2.55, 6.16, 3.13, 6.76], h: TALL},
    {kind: 'block', rect: [2.55, 6.76, 3.13, 8.85], h: COUNTER},
    {kind: 'inset', rect: [2.65, 7.55, 3.03, 8.05], h: COUNTER},
    {kind: 'table', at: [1.05, 8.16], r: 0.5, chairs: 4},
    {kind: 'sofa', rect: [0.12, 9.24, 0.97, 11.54], back: 'O'},
    {kind: 'block', rect: [0.97, 10.77, 1.45, 11.54], h: 0.4, mat: 'soft'},
    {kind: 'table', at: [1.72, 10.05], r: 0.4, h: 0.38},
    {kind: 'sofa', rect: [3.05, 10.45, 3.85, 11.25], back: 'S'},
    {kind: 'block', rect: [3.3, 8.97, 4.62, 9.3], h: 0.8},
    {kind: 'block', rect: [4.92, 9.5, 5.25, 11.25], h: 0.5, mat: 'dark'},
  ],
};

// ── Keskmine boks: 4-toaline läbi kahe korruse (KRT 3, 4) ──
/** Trepiava 2. korruse vahelaes (ja trepi asukoht). */
export const stairwell: Rect = [5.53, 3.89, 8.22, 6.05];

const middleBay1: FloorPlan = {
  plate: [[5.53, 0, 9.8, 11.66]],
  outline: [5.4, -0.2, 9.95, 11.76],
  rooms: [
    {nr: '01', rects: [[8.22, 0, 9.8, 6.13]], at: [9.0, 2.2]},
    {nr: '02', rects: [[5.53, 0, 8.14, 3.8]]},
    {nr: '03', rects: [[6.62, 3.89, 8.14, 4.97]]},
    {nr: '04', rects: [[5.53, 6.13, 9.8, 11.66]], at: [7.4, 9.4]},
  ],
  walls: [
    {dir: 'q', c: 8.18, from: 0, to: 5.05, gaps: [[2.36, 3.05], [4.03, 4.75]]},        // magamistuba, WC | esik
    {dir: 'p', c: 3.845, from: 5.53, to: 8.22},
    {dir: 'q', c: 6.58, from: 3.89, to: 4.97},                                         // trepialune | WC
    {dir: 'p', c: 5.01, from: 6.54, to: 8.22},
    {dir: 'p', c: 6.09, from: 5.53, to: 9.8, gaps: [[8.37, 9.3]]},                     // trepp | köök, läbikäik esikust
  ],
  furniture: [
    {kind: 'bed', rect: [5.57, 0.1, 6.47, 2.1], head: 'N'},
    {kind: 'block', rect: [7.5, 0.1, 8.12, 1.5], h: DESK},
    {kind: 'block', rect: [5.55, 3.22, 7.95, 3.78], h: TALL},
    {kind: 'wc', rect: [6.64, 4.2, 7.3, 4.6], back: 'O'},
    {kind: 'block', rect: [7.45, 4.68, 7.95, 4.95], h: 0.8},
    {kind: 'block', rect: [9.27, 3.3, 9.78, 6.0], h: TALL},                            // esiku garderoobikapp
    {kind: 'block', rect: [5.74, 6.14, 8.37, 6.74], h: COUNTER},
    {kind: 'inset', rect: [5.92, 6.24, 6.42, 6.64], h: COUNTER},
    {kind: 'inset', rect: [7.15, 6.24, 7.7, 6.64], h: COUNTER},
    {kind: 'block', rect: [9.22, 6.14, 9.78, 7.93], h: TALL},
    {kind: 'table', at: [7.38, 8.16], r: 0.5, chairs: 4},
    {kind: 'sofa', rect: [8.9, 9.27, 9.75, 11.57], back: 'C'},
    {kind: 'block', rect: [8.42, 10.8, 8.9, 11.57], h: 0.4, mat: 'soft'},
    {kind: 'table', at: [7.95, 10.0], r: 0.4, h: 0.38},
    {kind: 'block', rect: [5.55, 7.76, 5.85, 9.06], h: 0.8},
    {kind: 'block', rect: [5.55, 9.56, 5.85, 11.15], h: 0.5, mat: 'dark'},
  ],
};

const middleBay2: FloorPlan = {
  plate: [[5.53, 0, 9.8, 3.89], [8.22, 3.89, 9.8, 6.05], [5.53, 6.05, 9.8, 11.66]],
  outline: [5.4, -0.2, 9.95, 11.76],
  rooms: [
    {nr: '05', rects: [[8.22, 3.89, 9.8, 7.76]], at: [8.95, 5.6]},
    {nr: '06', rects: [[5.53, 0, 9.8, 3.8]], at: [7.6, 0.7]},
    {nr: '07', rects: [[5.53, 6.13, 8.14, 7.76], [7.22, 7.76, 8.14, 9.16]], at: [6.9, 7.2]},
    {nr: '08', rects: [[5.6, 7.84, 7.14, 9.16]]},
    {nr: '09', rects: [[5.53, 9.24, 9.8, 11.66], [8.22, 7.84, 9.8, 9.24]], at: [7.9, 10.9]},
  ],
  walls: [
    {dir: 'p', c: 3.845, from: 5.53, to: 9.8, gaps: [[8.37, 9.22]]},                   // magamistuba 06 | trepp, hall
    {dir: 'p', c: 6.09, from: 5.53, to: 8.22},                                         // trepp | duširuum
    {dir: 'q', c: 8.18, from: 6.05, to: 9.24, gaps: [[6.9, 7.59]]},                    // duširuum | hall
    {dir: 'p', c: 7.8, from: 8.22, to: 9.8, gaps: [[8.37, 9.22]]},                     // hall | magamistuba 09
    {dir: 'p', c: 7.8, from: 5.53, to: 7.22, gaps: [[6.46, 7.0]]},                     // leiliruum
    {dir: 'q', c: 7.18, from: 7.76, to: 9.24},
    {dir: 'p', c: 9.2, from: 5.53, to: 8.22},
  ],
  furniture: [
    // 06 magamistuba
    {kind: 'bed', rect: [5.57, 1.1, 7.57, 2.7], head: 'O'},
    {kind: 'block', rect: [5.55, 0.6, 5.95, 1.02], h: 0.45},
    {kind: 'block', rect: [5.55, 2.78, 5.95, 3.2], h: 0.45},
    {kind: 'block', rect: [8.12, 0.9, 8.18, 2.9], h: 1.2, mat: 'dark'},                // telerisein
    {kind: 'block', rect: [8.18, 1.5, 8.65, 2.3], h: DESK},
    {kind: 'block', rect: [9.27, 0.05, 9.78, 3.75], h: TALL},
    // 05 hall: piirded trepi ümber, kapp, šaht
    {kind: 'block', rect: [8.19, 4.95, 8.24, 6.05], h: 1.0, mat: 'dark'},
    {kind: 'block', rect: [6.72, 4.95, 8.22, 4.99], h: 1.0, mat: 'dark'},
    {kind: 'block', rect: [9.27, 4.0, 9.78, 5.9], h: TALL},
    {kind: 'block', rect: [9.3, 6.05, 9.8, 6.63], h: 1.3, mat: 'wall'},
    // 07 duširuum
    {kind: 'block', rect: [6.25, 6.14, 7.1, 6.62], h: 0.85},
    {kind: 'inset', rect: [6.45, 6.22, 6.9, 6.54], h: 0.85},
    {kind: 'block', rect: [7.5, 6.14, 8.12, 6.72], h: 0.85},
    {kind: 'wc', rect: [5.55, 6.95, 6.2, 7.35], back: 'O'},
    {kind: 'shower', rect: [7.24, 8.24, 8.12, 9.14]},
    // 08 leiliruum: kaks lavaastet ja keris
    {kind: 'block', rect: [5.6, 8.42, 7.14, 9.16], h: 0.5, mat: 'wood'},
    {kind: 'block', rect: [5.6, 8.76, 7.14, 9.16], h: 0.95, mat: 'wood'},
    {kind: 'block', rect: [5.64, 7.88, 5.98, 8.22], h: 0.65, mat: 'dark'},
    // 09 magamistuba
    {kind: 'bed', rect: [5.57, 9.28, 7.57, 10.18], head: 'O'},
    {kind: 'block', rect: [5.55, 10.4, 6.15, 11.55], h: DESK},
    {kind: 'block', rect: [7.15, 11.28, 8.15, 11.64], h: 0.8},
    {kind: 'block', rect: [9.27, 7.9, 9.78, 11.6], h: TALL},
  ],
};

/** Korteritevaheline sein teljel B (mõlemal korrusel). */
export const partyWall: Wall = {dir: 'q', c: 5.4, from: 0, to: 11.66, t: 0.26};

export const bayPlans: Record<UnitSlot['bay'], Partial<Record<1 | 2, FloorPlan>>> = {
  end: {1: endBay, 2: endBay},
  middle: {1: middleBay1, 2: middleBay2},
};

/** Korteri (KRT NR) plaan antud korrusel; undefined, kui korteril sellel korrusel ruume pole. */
export function floorPlanOf(slot: Pick<UnitSlot, 'bay' | 'floors'>, floor: 1 | 2): FloorPlan | undefined {
  return slot.floors.includes(floor) ? bayPlans[slot.bay][floor] : undefined;
}
export const unitsOnFloor = (floor: 1 | 2) => unitSlots.filter(u => u.floors.includes(floor));

/** Fassaadiavad piki p-telge (samad, mis välismudelis geometry.ts → buildHouse). */
export const facadeOpenings: Record<1 | 2, {N: [number, number][]; S: [number, number][]}> = {
  1: {N: [[0.7, 1.9], [3.4, 4.6], [6.1, 7.3], [8.67, 9.67]], S: [[0.36, 2.66], [3.36, 4.56], [5.79, 7.44], [8.14, 9.34]]},
  2: {N: [[0.7, 1.9], [3.4, 4.6], [6.1, 7.3], [8.7, 9.3]], S: [[0.36, 2.66], [3.36, 4.56], [8.14, 9.34]]},
};
/** Otsaseina avad piki q-telge: [algus, lõpp, rinnatise kõrgus põrandast]. */
export const endWallOpenings: Record<1 | 2, [number, number, number][]> = {
  1: [[4.97, 5.97, 0], [8.35, 9.7, 0.55]],
  2: [[2.05, 2.7, 0.9], [5.1, 6.0, 0], [8.35, 9.8, 0.65]],
};
