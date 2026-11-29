// Läbilõikes maja sisemudel: valge „arhitektuurimakett" + korterite toonitud põrandad ja piirjooned.
import * as THREE from 'three';
import type {ThreeEvent} from '@react-three/fiber';
import {SALE_STATUS, type Apartment, type House as HouseData} from '../../data';
import type {MatKey} from './geometry';
import {houseMaterials} from './materials';
import {OPEN_Y, buildInterior, type CutFloor, type IMat} from './interiorGeometry';

/** Maja kohta üks lõiketasand ja sellega lõigatavad materjalid (välismudeli kloonid + sisemudel). */
export type CutKit = {plane: THREE.Plane; house: Record<MatKey, THREE.Material>; interior: Record<IMat, THREE.Material>};
const kits = new Map<string, CutKit>();
export function cutKitFor(house: HouseData): CutKit {
  let kit = kits.get(house.id);
  if (!kit) {
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), OPEN_Y + 0.2);
    const clip = <M extends THREE.Material>(m: M) => { m.clippingPlanes = [plane]; m.clipShadows = true; return m; };
    const base = houseMaterials(house.tone);
    const std = (color: string, roughness = 0.95) => clip(new THREE.MeshStandardMaterial({color, roughness, metalness: 0}));
    kits.set(house.id, kit = {
      plane,
      house: Object.fromEntries((Object.keys(base) as MatKey[]).map(k => [k, clip(base[k].clone())])) as Record<MatKey, THREE.Material>,
      interior: {
        wall: std('#ebe8e1'), cap: std('#47484a', 0.8), slab: std('#d6d2c8'), furn: std('#e6e2d9', 0.85),
        soft: std('#c2bdb1', 1), dark: std('#55575b', 0.7), wood: std('#cfae84'),
      },
    });
  }
  return kit;
}

/** Korterite neutraalsed põrandatoonid (KRT NR 1…6), et kuus korterit eristuksid. */
const UNIT_TINT = ['#e2d3ba', '#cbd9c6', '#d6cbdd', '#c6d6df', '#e3cabb', '#d6d9b4'];
const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const noRaycast = () => null;

export type CutawayProps = {
  kit: CutKit;
  apartments: Apartment[];
  /** näidatav korrus (0 = sulgumise animatsioon, midagi ei saa valida) */
  floor: 0 | CutFloor;
  level: (a: Apartment) => 0 | 1 | 2 | 3;
  onOver: (a: Apartment) => void;
  onOut: (a: Apartment) => void;
  onPick: (a: Apartment) => void;
};
export function Cutaway({kit, apartments, floor, level, onOver, onOut, onPick}: CutawayProps) {
  const {parts, plates, outlines} = buildInterior();
  const clip = [kit.plane];
  return (
    <>
      {(Object.keys(parts) as IMat[]).map(k => (
        <mesh key={k} geometry={parts[k]} material={kit.interior[k]} castShadow={k !== 'cap' && k !== 'wall'} receiveShadow />
      ))}
      {apartments.map(a => ([1, 2] as const).map(f => {
        const geo = plates[a.nr]?.[f];
        if (!geo) return null;
        const live = f === floor, lv = live ? level(a) : 0, status = SALE_STATUS[a.status].color;
        const color = lv === 3 ? mix(status, '#ffffff', 0.3) : lv === 2 ? mix(status, '#ffffff', 0.55) : UNIT_TINT[(a.nr - 1) % 6];
        return (
          <group key={`${a.id}-${f}`}>
            <mesh
              geometry={geo}
              receiveShadow
              raycast={live ? THREE.Mesh.prototype.raycast : noRaycast}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onOver(a); }}
              onPointerOut={() => onOut(a)}
              onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta <= 6) onPick(a); }}
            >
              <meshStandardMaterial color={color} roughness={0.95} clippingPlanes={clip} clipShadows />
            </mesh>
            {lv >= 2 && (
              <mesh geometry={outlines[a.nr][f]} renderOrder={3}>
                <meshBasicMaterial color={lv === 3 ? status : mix(status, '#ffffff', 0.25)} clippingPlanes={clip} toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      }))}
    </>
  );
}
