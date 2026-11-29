// Uus-Raadi / Päeva tee 5, 6, 8 — kesksed andmed.
// Allikas: Kolm Koma Arhitektid eelprojekt A26-09 v02 (06.11.2026) ja
// Hendrikson & Ko detailplaneering 20003753. Hinnad ja müügistaatused EI OLE
// lähteandmetes — need on näidisväärtused, kuni SSC OÜ need kinnitab.

export const TOUR_URL = '/3d/viewer/index.html'; // Paketi README-s toodud iframe-aadress (näidistuur).

export type Stage = 'planeeritud' | 'projekteerimisel' | 'ehituses' | 'valmis';
export const STAGES: {id: Stage; label: string; color: string}[] = [
  {id: 'planeeritud', label: 'Planeeritud', color: '#b9b4a6'},
  {id: 'projekteerimisel', label: 'Projekteerimisel', color: '#c98a3c'},
  {id: 'ehituses', label: 'Ehituses', color: '#3f7f8c'},
  {id: 'valmis', label: 'Valmis', color: '#4f7a4a'},
];

export type SaleStatus = 'vaba' | 'broneeritud' | 'müüdud';
export const SALE_STATUS: Record<SaleStatus, {label: string; color: string}> = {
  vaba: {label: 'Vaba', color: '#4f7a4a'},
  broneeritud: {label: 'Broneeritud', color: '#c98a3c'},
  müüdud: {label: 'Müüdud', color: '#8d8d86'},
};

export type Room = {nr: string; name: string; area: number; floor: 1 | 2};
export type ApartmentTypeId = '3T-1K' | '3T-2K' | '4T';
export type ApartmentType = {
  id: ApartmentTypeId;
  title: string;
  rooms: number;
  levels: string;
  summary: string;
  highlights: string[];
};

export const apartmentTypes: Record<ApartmentTypeId, ApartmentType> = {
  '3T-1K': {
    id: '3T-1K', title: '3-toaline, 1. korrus', rooms: 3, levels: '1. korrus',
    summary: 'Otsakorter oma sissepääsu ja lõunapoolse puitterrassiga. Avatud köök-elutuba avaneb päikese poole, kaks magamistuba jäävad vaiksele põhjaküljele.',
    highlights: ['Oma sissepääs otse õuest', 'Lõunaterrass ja privaatne tagahoov', 'Aknad kolme ilmakaarde', 'Garderoob ja panipaik'],
  },
  '3T-2K': {
    id: '3T-2K', title: '3-toaline, 2. korrus', rooms: 3, levels: '2. korrus',
    summary: 'Teise korruse otsakorter eraldi välistrepi ja sissepääsuterrassiga. Avatud köök-elutuba lõunas, kaks magamistuba põhjas.',
    highlights: ['Oma välistrepp ja terrass sissepääsu ees', 'Aknad kolme ilmakaarde', 'Avatud köök-elutuba lõunasse', 'Panipaik abihoones'],
  },
  '4T': {
    id: '4T', title: '4-toaline, läbi kahe korruse', rooms: 4, levels: '1.–2. korrus',
    summary: 'Ridaelamu tunnetusega kodu maja keskel: all köök-elutuba terrassiga ja üks magamistuba, üleval kaks magamistuba, hall ning saun.',
    highlights: ['Läbi kahe korruse', 'Oma saun ja pesuruum 2. korrusel', 'Lõunaterrass ja privaatne tagahoov', 'Kolm magamistuba'],
  },
};

// Ruumide eksplikatsioon joonistelt AR-5-01 / AR-5-02 (suletud netopind).
const r = (nr: string, name: string, area: number, floor: 1 | 2 = 1): Room => ({nr, name, area, floor});
const threeRoom = (p: number, bed1: number, floor: 1 | 2): Room[] => [
  r(`${p}01`, 'Esik', 7.0, floor), r(`${p}02`, 'Garderoob', 1.7, floor), r(`${p}03`, 'Magamistuba', bed1, floor),
  r(`${p}04`, 'Magamistuba', 10.8, floor), r(`${p}05`, 'Köök-elutuba', 23.5, floor), r(`${p}06`, 'Duširuum', 5.0, floor),
  r(`${p}07`, 'WC', 1.3, floor), r(`${p}08`, 'Vent.', 0.6, floor),
];
const fourRoom = (p: number, esik: number): Room[] => [
  r(`${p}01`, 'Esik', esik), r(`${p}02`, 'Magamistuba', 10.1), r(`${p}03`, 'WC', 1.5), r(`${p}04`, 'Köök-elutuba', 24.8),
  r(`${p}05`, '2. korruse hall', 12.2, 2), r(`${p}06`, 'Magamistuba', 17.0, 2), r(`${p}07`, 'Duširuum', 5.3, 2),
  r(`${p}08`, 'Leiliruum', 1.8, 2), r(`${p}09`, 'Magamistuba', 13.1, 2),
];

// Korteri asukoht majas: lääne-/idapoolne maht, ots või keskmine boks, korrus(ed).
export type UnitSlot = {
  nr: number;                 // KRT NR projektis (1–6)
  type: ApartmentTypeId;
  wing: 'W' | 'E';            // läänepoolne maht (teljed A–C) / idapoolne maht (teljed C–E)
  bay: 'end' | 'middle';      // otsaboks 5,4 m / keskmine boks 4,7 m
  floors: (1 | 2)[];
  area: number;
  rooms: Room[];
};
export const unitSlots: UnitSlot[] = [
  {nr: 1, type: '3T-1K', wing: 'E', bay: 'end', floors: [1], area: 59.6, rooms: threeRoom(1, 9.7, 1)},
  {nr: 2, type: '3T-2K', wing: 'E', bay: 'end', floors: [2], area: 59.4, rooms: threeRoom(2, 9.5, 2)},
  {nr: 3, type: '4T', wing: 'E', bay: 'middle', floors: [1, 2], area: 94.2, rooms: fourRoom(3, 8.4)},
  {nr: 4, type: '4T', wing: 'W', bay: 'middle', floors: [1, 2], area: 93.8, rooms: fourRoom(4, 8.0)},
  {nr: 5, type: '3T-1K', wing: 'W', bay: 'end', floors: [1], area: 59.6, rooms: threeRoom(5, 9.7, 1)},
  {nr: 6, type: '3T-2K', wing: 'W', bay: 'end', floors: [2], area: 59.4, rooms: threeRoom(6, 9.5, 2)},
];

export type Tone = {id: 'mand' | 'pahkel' | 'tamm'; label: string; cladding: string; claddingDark: string};
export type House = {
  id: string;           // URL-is: paeva-tee-5
  pos: 1 | 2 | 3;       // POS asendiplaanil (läänest itta)
  address: string;
  tone: Tone;
  stage: Stage;
};
export const houses: House[] = [
  {id: 'paeva-tee-5', pos: 1, address: 'Päeva tee 5', stage: 'projekteerimisel', tone: {id: 'mand', label: 'Mänd — helepruun', cladding: '#d9cdb8', claddingDark: '#bfb29b'}},
  {id: 'paeva-tee-6', pos: 2, address: 'Päeva tee 6', stage: 'projekteerimisel', tone: {id: 'pahkel', label: 'Pähkel — tumepruun', cladding: '#9a6a3f', claddingDark: '#7d5430'}},
  {id: 'paeva-tee-8', pos: 3, address: 'Päeva tee 8', stage: 'projekteerimisel', tone: {id: 'tamm', label: 'Tamm — pruun', cladding: '#b8997a', claddingDark: '#9c7f62'}},
];

// Ühised välisviimistluse toonid (seletuskiri p 3.4).
export const materials = {
  roof: '#1f2022',        // C — must sile betoonkatusekivi
  accent: '#26272a',      // B — must vertikaallaudis
  panel: '#8a8b8c',       // D — kiudtsementplaat, keskmine hall
  plinth: '#5f6062',      // E — sokliplaat, tumehall
  frame: '#474a51',       // F/G — grafiithall RAL 7024
  glass: '#aebfc6',
  terrace: '#b08f6a',
};

export type Apartment = UnitSlot & {
  id: string;            // paeva-tee-5-1
  house: House;
  label: string;         // "Päeva tee 5 – 1"
  status: SaleStatus;    // NÄIDIS
  price: number | null;  // lähteandmetes puudub
};
// Näidisstaatused — ainult värvikoodi demonstreerimiseks.
const demoStatus: Record<string, SaleStatus> = {'paeva-tee-5-3': 'broneeritud', 'paeva-tee-5-6': 'broneeritud', 'paeva-tee-6-1': 'broneeritud'};
export const apartments: Apartment[] = houses.flatMap(house => unitSlots.map(slot => {
  const id = `${house.id}-${slot.nr}`;
  return {...slot, id, house, label: `${house.address} – ${slot.nr}`, status: demoStatus[id] ?? 'vaba', price: null};
}));
export const DATA_IS_DEMO = true; // staatused ja hinnad kinnitamata

// Maja põhimõõdud (m) joonistelt AR-5-01, AR-6-01…03 — 3D-mudeli alus.
export const houseDims = {
  bayEnd: 5.4, bayMiddle: 4.7,          // teljed A–B / B–C
  wingWidth: 10.1,                      // ühe mahu laius (ida-lääs)
  wingDepth: 11.66,                     // ühe mahu sügavus (põhi-lõuna)
  wingShift: 3.5,                       // idapoolne maht on 3,5 m lõuna pool
  terraceDepth: 3.5,
  floor2: 3.02, eaves: 5.32, ridge: 8.3, ground: -0.2,
  roofPitchSteep: 27.5, roofPitchShallow: 17,   // nihestatud harjajoon, viilud põhja ja lõunasse
  sideVolume: {width: 2.1, depth: 3.36, height: 2.25, gap: 1.84}, // tehnoruum (lääs) / panipaik (ida), välistrepp vahel
  outbuilding: {width: 5.3, depth: 4.5, height: 3.8},
};

export const project = {
  name: 'Uus-Raadi',
  plot: 'Päeva tee 5, 6 ja 8',
  location: 'Raadi alev, Tartu vald',
  developer: 'SSC OÜ',
  architect: 'Kolm Koma Arhitektid',
  plotArea: 8983,
  facts: [
    {value: 'A', label: 'energiaklass', note: '109 kWh/m²·a'},
    {value: '18', label: 'kodu kolmes majas', note: '12 × 3-toalist, 6 × 4-toalist'},
    {value: '59–94', label: 'm² suletud netopinda', note: 'kõik korterid läbi maja'},
    {value: '36', label: 'parkimiskohta', note: 'igale kodule oma + külaliskoht'},
    {value: '60%', label: 'krundist haljastus', note: 'säilib enamik kõrghaljastusest'},
    {value: '3 kW', label: 'päikesepaneelid majal', note: 'maaküte ja põrandaküte'},
  ],
  features: [
    {title: 'Igal kodul oma uks', text: 'Trepikodasid ei ole — kõik kuus korterit avanevad otse õue, teise korruse kodudel on oma välistrepp ja terrass.'},
    {title: 'Elutuba päikese poole', text: 'Avatud köök-elutoad on lõunas, puitprussidest varjestus ja üleulatuv viil hoiavad suvel jahedust.'},
    {title: 'Maaküte ja värske õhk', text: 'Soojuspuuraukudel põhinev maaküte, vesipõrandaküte, igal korteril soojustagastusega ventilatsioon ja jahutus.'},
    {title: 'Kolm maja, kolm tooni', text: 'Peensaetud vertikaallaudis männi, pähkli ja tamme toonis, must katusekivi ja grafiithallid detailid.'},
    {title: 'Hoov ilma aedadeta', text: 'Muldvallist kujundatud maastikuvormid, privaatsed tagahoovid ja avalik jalgtee läbi krundi.'},
    {title: 'Panipaik ja rattad', text: 'Iga maja juures abihoone korterite panipaikadega — kaks rattakohta kodu kohta.'},
  ],
  districtStats: [
    {value: '126', label: 'krunti'},
    {value: '~150', label: 'hoonet'},
    {value: '10+', label: 'aastat arendust'},
  ],
};

// Linnaosa vaates sildiga esile tõstetud (arenduses olevad) krundid. Aastate jooksul lisandub siia uusi.
export type DevelopedPlot = {
  id: string;
  planNumber: number;        // krundi number detailplaneeringu põhijoonisel
  name: string;
  homes: number;
  stage: Stage;
  priceFrom: number | null;  // lähteandmetes puudub
  open: boolean;             // true = krundil on oma 3D-vaade sellel lehel
};
export const developedPlots: DevelopedPlot[] = [
  {id: 'paeva-tee', planNumber: 23, name: 'Päeva tee 5 · 6 · 8', homes: 18, stage: 'projekteerimisel', priceFrom: null, open: true},
];

// Jagatav valik URL-is: ?maja=paeva-tee-5&korter=3
export function readRoute(search: string) {
  const p = new URLSearchParams(search);
  const house = houses.find(h => h.id === p.get('maja'));
  const apartment = house ? apartments.find(a => a.house === house && a.nr === Number(p.get('korter'))) : undefined;
  return {house, apartment};
}
export function writeRoute(house?: House, apartment?: Apartment) {
  const p = new URLSearchParams();
  if (house) p.set('maja', house.id);
  if (apartment) p.set('korter', String(apartment.nr));
  const q = p.toString();
  return q ? `?${q}` : location.pathname;
}
