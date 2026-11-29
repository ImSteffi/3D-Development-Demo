// Ühised materjalid ja protseduurilised tekstuurid (lõuendilt, ilma välisfailideta).
import * as THREE from 'three';
import {materials as M, type Tone} from '../../data';
import type {MatKey} from './geometry';

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, repeat: [number, number]) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
let boards: THREE.Texture | undefined, tiles: THREE.Texture | undefined;
/** Peensaetud vertikaallaudis 18×95: 8 lauda tekstuuri kohta, 1 kordus = 0,8 m. */
const boardTexture = () => boards ??= canvasTexture(256, (c, s) => {
  const n = 8, w = s / n;
  for (let i = 0; i < n; i++) {
    const v = 232 + Math.round(Math.sin(i * 12.9898) * 43758.5453 % 1 * 18);
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(i * w, 0, w, s);
    c.fillStyle = 'rgba(0,0,0,0.42)';
    c.fillRect(i * w, 0, 3, s);
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillRect(i * w + 3, 0, 2, s);
  }
}, [1 / 0.8, 1]);
/** Sile betoonkatusekivi: 0,33 × 0,42 m, poole kivi nihkega. */
const tileTexture = () => tiles ??= canvasTexture(128, (c, s) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, s, s);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(0, 0, s, 2); c.fillRect(0, s / 2, s, 2);
  c.fillRect(0, 0, 2, s / 2); c.fillRect(s / 2, s / 2, 2, s / 2);
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.fillRect(0, 2, s, 2); c.fillRect(0, s / 2 + 2, s, 2);
}, [1 / 0.66, 1 / 0.84]);

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({color, roughness: 0.9, metalness: 0, ...o});

let shared: Record<Exclude<MatKey, 'cladding'>, THREE.Material> | undefined;
const claddingByTone = new Map<string, THREE.Material>();

export function houseMaterials(tone: Tone): Record<MatKey, THREE.Material> {
  shared ??= {
    accent: std('#3a3b3f', {map: boardTexture()}),
    panel: std(M.panel, {roughness: 0.95}),
    roof: std('#2b2c2f', {map: tileTexture(), roughness: 0.8}),
    plinth: std(M.plinth),
    frame: std(M.frame, {roughness: 0.7, metalness: 0.1}),
    glass: std('#93a9b4', {roughness: 0.18, metalness: 0.35}),
    timber: std(M.terrace, {roughness: 0.85}),
    solar: std('#1b2433', {roughness: 0.3, metalness: 0.5}),
    concrete: std('#b9b6ae'),
  };
  let cladding = claddingByTone.get(tone.id);
  if (!cladding) claddingByTone.set(tone.id, cladding = std(tone.cladding, {map: boardTexture()}));
  return {...shared, cladding};
}
export const SITE = {
  paper: '#f4f1ea',
  lawn: '#c3cba8',
  lawnDark: '#b4bf99',
  base: '#e6e0d2',
  asphalt: '#a9a8a4',
  paving: '#d2cec4',
  grassPaver: '#b5bf9c',
  redPaver: '#d9b9a2',
  gravel: '#e3d6c8',
  treeKept: '#8fa868',
  treeNew: '#b3c27a',
  trunk: '#7b6a58',
};
