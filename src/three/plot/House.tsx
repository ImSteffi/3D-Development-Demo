import {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {useFrame, useThree, type ThreeEvent} from '@react-three/fiber';
import {SALE_STATUS, type Apartment, type House as HouseData} from '../../data';
import {apartmentVolume, buildHouse, buildOutbuilding, type MatKey, type Parts} from './geometry';
import {houseMaterials} from './materials';
import {HOUSE_ROT, ROAD_ROT, housePosition, outbuildingPosition} from './layout';
import {Cutaway, cutKitFor} from './Cutaway';
import {OPEN_Y, cutY} from './interiorGeometry';

let houseParts: Parts | undefined, outParts: Parts | undefined;
const volumes = new Map<number, {geo: THREE.BufferGeometry; edges: THREE.EdgesGeometry}>();
function volumeFor(a: Apartment) {
  let v = volumes.get(a.nr);
  if (!v) {
    const geo = apartmentVolume(a);
    volumes.set(a.nr, v = {geo, edges: new THREE.EdgesGeometry(geo, 20)});
  }
  return v;
}

/** 0 = peidus, 1 = maja hõljutus (kõik korterid õrnalt), 2 = korter hõljutatud, 3 = korter valitud. */
export type Level = 0 | 1 | 2 | 3;
const OPACITY = [0, 0.16, 0.42, 0.5];

function PartMeshes({parts, tone, override}: {parts: Parts; tone: HouseData['tone']; override?: Record<MatKey, THREE.Material>}) {
  const shared = useMemo(() => houseMaterials(tone), [tone]);
  const mats = override ?? shared;
  return <>{(Object.keys(parts) as MatKey[]).map(k => (
    <mesh key={k} geometry={parts[k]} material={mats[k]} castShadow={k !== 'glass'} receiveShadow />
  ))}</>;
}

export function Outbuilding({house}: {house: HouseData}) {
  const parts = outParts ??= buildOutbuilding();
  const [x, z] = outbuildingPosition[house.pos];
  return <group position={[x, 0, z]} rotation-y={ROAD_ROT}><PartMeshes parts={parts} tone={house.tone} /></group>;
}

export type HouseProps = {
  house: HouseData;
  apartments: Apartment[];
  level: (a: Apartment) => Level;
  onOver: (a: Apartment) => void;
  onOut: (a: Apartment) => void;
  onPick: (a: Apartment) => void;
  /** Läbilõige: 0 = suletud, 1 / 2 = näha vastava korruse plaan. */
  cut?: 0 | 1 | 2;
  reducedMotion?: boolean;
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function House({house, apartments, level, onOver, onOut, onPick, cut = 0, reducedMotion = false}: HouseProps) {
  const parts = houseParts ??= buildHouse();
  const [x, z] = housePosition[house.pos];
  const invalidate = useThree(s => s.invalidate);

  // Lõiketasand pühib ülevalt alla (avamine) või alt üles (sulgemine); sisemudel on paigaldatud ainult selle aja ja avatud oleku jooksul.
  const [opened, setOpened] = useState(cut > 0);
  const tween = useRef<{from: number; to: number; t: number; dur: number} | null>(null);
  const planeY = useRef(OPEN_Y);
  const first = useRef(true);
  useEffect(() => {
    const to = cut ? cutY(cut) : OPEN_Y;
    if (cut) setOpened(true);
    if (first.current || reducedMotion || to === planeY.current) {
      tween.current = null;
      planeY.current = to;
      if (cut || opened) cutKitFor(house).plane.constant = to + 0.2;
      if (!cut) setOpened(false);
    } else {
      tween.current = {from: planeY.current, to, t: 0, dur: 0.42 + Math.abs(to - planeY.current) * 0.045};
    }
    first.current = false;
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut, reducedMotion]);
  useFrame((_, dt) => {
    const tw = tween.current;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + Math.min(dt, 0.05) / tw.dur);
    planeY.current = tw.from + (tw.to - tw.from) * ease(tw.t);
    cutKitFor(house).plane.constant = planeY.current + 0.2;
    if (tw.t >= 1) { tween.current = null; if (tw.to === OPEN_Y) setOpened(false); }
    invalidate();
  });
  const kit = opened || cut ? cutKitFor(house) : null;

  return (
    <group position={[x, 0.2, z]} rotation-y={HOUSE_ROT}>
      <PartMeshes parts={parts} tone={house.tone} override={kit?.house} />
      {kit && <Cutaway kit={kit} apartments={apartments} floor={cut} level={level} onOver={onOver} onOut={onOut} onPick={onPick} />}
      {!kit && apartments.map(a => {
        const lv = level(a), {geo, edges} = volumeFor(a), color = SALE_STATUS[a.status].color;
        return (
          <group key={a.id}>
            <mesh
              geometry={geo}
              renderOrder={2}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onOver(a); }}
              onPointerOut={() => onOut(a)}
              onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta <= 6) onPick(a); }}
            >
              <meshBasicMaterial color={color} transparent opacity={OPACITY[lv]} depthWrite={false} toneMapped={false} />
            </mesh>
            {lv >= 2 && (
              <lineSegments geometry={edges} renderOrder={3}>
                <lineBasicMaterial color={lv === 3 ? '#20211f' : color} transparent opacity={lv === 3 ? 0.9 : 0.75} toneMapped={false} />
              </lineSegments>
            )}
          </group>
        );
      })}
    </group>
  );
}
