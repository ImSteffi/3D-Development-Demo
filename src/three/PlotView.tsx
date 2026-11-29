// Päeva tee 5/6/8 krundi ja majade interaktiivne 3D-vaade.
// Teljestik: +X = ida, −Z = põhi, +Y = üles, 1 ühik = 1 m (vt plot/layout.ts).
import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import * as THREE from 'three';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import type {OrbitControls as OrbitControlsImpl} from 'three-stdlib';
import {SALE_STATUS, apartmentTypes, apartments, houses, type Apartment, type House as HouseData} from '../data';
import {House, Outbuilding, type Level} from './plot/House';
import {NORTH, Site} from './plot/Site';
import {wings} from './plot/geometry';
import {HOUSE_ROT, houseToWorld, outbuildingPosition, trees} from './plot/layout';
import {CUT_H, FLOOR_Y, buildInterior} from './plot/interiorGeometry';

export type PlotViewProps = {
  /** Valitud maja id (houses[].id) — kaamera lendab selle juurde; undefined = kogu krunt. */
  houseId?: string;
  /** Valitud korteri id (apartments[].id) — tõstetakse esile. */
  apartmentId?: string;
  /** Väljastpoolt (nt nimekirjast) hõljutatud korteri id. */
  hoveredId?: string | null;
  onSelectHouse: (houseId: string) => void;
  onSelectApartment: (apartmentId: string) => void;
  onHoverApartment: (apartmentId: string | null) => void;
  /** Eelseatud kaameravaade; muutus (ka sama väärtuse uuesti seadmine `viewNonce` kaudu) lennutab kaamera. */
  view?: PlotViewPreset;
  /** Suurenda, et sama eelseadet uuesti rakendada pärast kasutaja pööramist. */
  viewNonce?: number;
  /** Läbilõige: 0/undefined = suletud maja; 1 = katus ja 2. korrus eemaldatud, näha 1. korruse plaan;
   *  2 = katus eemaldatud, näha 2. korruse plaan. Kehtib valitud majale (houseId), teised jäävad suletuks. */
  cutFloor?: 0 | 1 | 2;
  active?: boolean;
  className?: string;
};
export type PlotViewPreset = 'overview' | 'street' | 'yard' | 'terraces' | 'top';

const FOV = 30;
const MIN_DIST = 14, MAX_DIST = 240;
const area = (n: number) => n.toLocaleString('et-EE', {minimumFractionDigits: 1, maximumFractionDigits: 1});

// ───────────────────────── Kaamera ─────────────────────────

type Pose = {position: THREE.Vector3; target: THREE.Vector3};
const hc = Math.cos(HOUSE_ROT), hs = Math.sin(HOUSE_ROT);
/** Suund maja kohalikus teljestikus (x ida, z lõuna) → maailma suund. */
const houseDir = (lx: number, y: number, lz: number) => new THREE.Vector3(lx * hc + lz * hs, y, -lx * hs + lz * hc).normalize();

function poseFor(aspect: number, houseId?: string, apartmentId?: string): Pose {
  const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tanH = tanV * aspect;
  const fit = (halfW: number, halfH: number) => Math.max(halfW / tanH, halfH / tanV);
  const house = houses.find(h => h.id === houseId);
  const apt = apartmentId ? apartments.find(a => a.id === apartmentId) : undefined;
  if (apt && (!house || apt.house === house)) {
    const w = wings.find(x => x.id === apt.wing)!;
    const side = apt.wing === 'W' ? -1 : 1;
    const lx = apt.bay === 'end' ? (apt.wing === 'W' ? 2.2 : 18) : (apt.wing === 'W' ? 7.6 : 12.6);
    const [x, z] = houseToWorld(apt.house.pos, lx, w.z0 + 7);
    const target = new THREE.Vector3(x, apt.floors.length === 2 ? 3.2 : apt.floors[0] === 1 ? 1.8 : 4.6, z);
    const dir = houseDir(side * (apt.bay === 'end' ? 1.1 : 0.4), 0.72, 1);
    return {target, position: target.clone().addScaledVector(dir, fit(17, 11.5))};
  }
  if (house) {
    const [x, z] = houseToWorld(house.pos, 10.1, 9.5);
    const target = new THREE.Vector3(x, 2.6, z);
    return {target, position: target.clone().addScaledVector(houseDir(-0.42, 0.55, 1), fit(27, 16))};
  }
  const target = new THREE.Vector3(-2, 0, 3);
  return {target, position: target.clone().addScaledVector(new THREE.Vector3(-0.3, 0.72, 0.9).normalize(), fit(84, 44))};
}

type Fit = (halfW: number, halfH: number) => number;
const fitter = (aspect: number): Fit => {
  const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tanH = tanV * aspect;
  return (halfW, halfH) => Math.min(MAX_DIST, Math.max(halfW / tanH, halfH / tanV));
};
const from = (target: THREE.Vector3, dir: THREE.Vector3, dist: number): Pose => ({target, position: target.clone().addScaledVector(dir, dist)});
const houseTarget = (pos: number, lx: number, y: number, lz: number) => { const [x, z] = houseToWorld(pos, lx, lz); return new THREE.Vector3(x, y, z); };
/** Tänavavaade: proovib mitut suunda ja valib selle, kus puud ja abihooned fassaadi kõige vähem varjavad. */
function streetPose(house: HouseData, dist: number): Pose {
  const target = houseTarget(house.pos, 10.1, 2.9, 2);
  const facade = [[1, -0.4], [5.5, -0.4], [10, 1.5], [14.5, 3.1], [19, 3.1]].map(([lx, lz]) => houseToWorld(house.pos, lx, lz));
  const blockers: [number, number, number][] = [
    ...trees.map(([[x, z], r]): [number, number, number] => [x, z, r * 0.85]),
    ...Object.values(outbuildingPosition).map(([x, z]): [number, number, number] => [x, z, 3.6]),
  ];
  let best: Pose | undefined, bestScore = Infinity;
  for (const lx of [-0.3, -0.12, 0.08, -0.5, 0.28, -0.72, 0.5, 0.75, -0.95]) {
    const pose = from(target, houseDir(lx, 0.045, -1), dist);
    const {x: cx, z: cz} = pose.position;
    let score = Math.abs(lx + 0.2) * 1.5;
    for (const [fx, fz] of facade) for (const [bx, bz, r] of blockers) {
      const dx = fx - cx, dz = fz - cz, t = THREE.MathUtils.clamp(((bx - cx) * dx + (bz - cz) * dz) / (dx * dx + dz * dz), 0, 1);
      const gap = Math.hypot(cx + dx * t - bx, cz + dz * t - bz);
      // lähedal olev takistus varjab rohkem
      if (gap < r) score += 1 + (1 - t) * 2;
    }
    if (score < bestScore) { bestScore = score; best = pose; }
  }
  return best!;
}

/** Läbilõike vaade: ~57° horisondist, vaatega valitud maja sisse. */
function cutPose(aspect: number, house: HouseData, floor: 1 | 2): Pose {
  const target = houseTarget(house.pos, 10.1, 0.2 + FLOOR_Y[floor] + 0.4, 7.9);
  return from(target, houseDir(-0.22, 1.58, 1), fitter(aspect)(15.5, 13.5));
}

/** Eelseatud vaated; maja olemasolul kadreeritakse see maja (v.a 'overview' = alati kogu krunt). */
function presetPose(aspect: number, view: PlotViewPreset, house?: HouseData): Pose {
  const fit = fitter(aspect);
  switch (view) {
    case 'street': {
      // Silmakõrguselt põhjapoolse sisetee / parkla poolt sissepääsude suunas; maja puudumisel keskmine maja laiemalt.
      const h = house ?? houses.find(x => x.pos === 2)!;
      return streetPose(h, fit(house ? 17 : 34, house ? 8 : 9));
    }
    case 'yard': {
      if (house) return from(houseTarget(house.pos, 10.1, 2, 11), houseDir(0.95, 0.42, 1), fit(22, 13));
      return from(new THREE.Vector3(2, 1, 12), new THREE.Vector3(0.74, 0.36, 0.62).normalize(), fit(62, 30));
    }
    case 'terraces': {
      const h = house ?? houses.find(x => x.pos === 2)!;
      return from(houseTarget(h.pos, 10.1, 2.3, 13.5), houseDir(0.16, 0.24, 1), fit(15, 8.6));
    }
    case 'top': {
      const top = new THREE.Vector3(0, 1, 0.012).normalize();   // otse ülalt, põhi üleval
      if (house) return from(houseTarget(house.pos, 10.1, 0, 8.6), top, fit(17, 15));
      return from(new THREE.Vector3(-5, 0, 3.7), top, fit(79, 57));
    }
    default: return poseFor(aspect);
  }
}

type RigProps = Pick<PlotViewProps, 'houseId' | 'apartmentId' | 'view' | 'viewNonce'> & {cut: 0 | 1 | 2; reducedMotion: boolean};
function Rig({houseId, apartmentId, view, viewNonce, cut, reducedMotion}: RigProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const {camera, gl, invalidate, size} = useThree();
  const goal = useRef<Pose | null>(null);
  const userMoved = useRef(false);
  const mounted = useRef(false);
  const aspect = size.width / Math.max(1, size.height);

  const apply = useCallback((p: Pose) => {
    camera.position.copy(p.position);
    controls.current?.target.copy(p.target);
    controls.current?.update();
    camera.lookAt(p.target);
    invalidate();
  }, [camera, invalidate]);

  // Viimati rakendatud kadreering (valik, läbilõige või eelseade) — kasutatakse ka mõõdu muutumisel.
  const framing = useRef<(aspect: number) => Pose>(poseFor);
  const fly = (fn: (aspect: number) => Pose) => {
    framing.current = fn;
    userMoved.current = false;
    const pose = fn(aspect);
    if (!mounted.current || reducedMotion) { goal.current = null; apply(pose); } else { goal.current = pose; invalidate(); }
  };
  const house = houses.find(h => h.id === houseId);
  const cutOn = cut > 0 && !!house;
  const selectionPose = (a: number) => (cutOn ? cutPose(a, house!, cut as 1 | 2) : poseFor(a, houseId, apartmentId));
  // Kolm käivitajat; viimasena muutunud omadus võidab (efektid jooksevad selles järjekorras).
  // 1) Valiku muutus → lenda (või hüppa, kui liikumist tuleb vähendada). Läbilõikes korteri vahetus kaamerat ei liiguta.
  const lastHouse = useRef(houseId);
  useEffect(() => {
    const sameHouse = lastHouse.current === houseId;
    lastHouse.current = houseId;
    if (mounted.current && cutOn && sameHouse) return;
    fly(selectionPose);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [houseId, apartmentId, reducedMotion]);
  // 2) Läbilõike avamine → kõrgem vaade maja sisse (kui kasutaja pole juba ise piisavalt ülevalt vaatama pööranud);
  //    sulgemine → tagasi maja vaatesse (kui kasutaja pole vahepeal ise vaadet liigutanud).
  useEffect(() => {
    if (!mounted.current) return;
    if (cutOn) {
      const t = controls.current?.target ?? new THREE.Vector3();
      const elevation = Math.asin(THREE.MathUtils.clamp((camera.position.y - t.y) / Math.max(1, camera.position.distanceTo(t)), -1, 1));
      if (userMoved.current && elevation > THREE.MathUtils.degToRad(38)) return;
    } else if (userMoved.current) return;
    fly(selectionPose);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutOn]);
  // 3) Eelseatud vaade: `view` või `viewNonce` muutus.
  useEffect(() => {
    if (!mounted.current && (!view || view === 'overview')) return;
    const v = view ?? 'overview';
    fly(a => presetPose(a, v, house));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewNonce]);
  useEffect(() => { mounted.current = true; }, []);
  // Konteineri mõõdu muutus → kadreeri uuesti, kui kasutaja pole ise vaadet liigutanud.
  useEffect(() => {
    if (!mounted.current || userMoved.current) return;
    const pose = framing.current(aspect);
    if (goal.current) goal.current = pose; else apply(pose);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect]);

  useFrame((_, dt) => {
    const g = goal.current, c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3.4);
    camera.position.lerp(g.position, k);
    c.target.lerp(g.target, k);
    if (camera.position.distanceTo(g.position) < 0.05) { camera.position.copy(g.position); c.target.copy(g.target); goal.current = null; }
    c.update();
    invalidate();
  });

  // Rullik ei kaaperda lehe kerimist: suum ainult Ctrl/⌘ + rullik (ka puuteplaadi näpuliigutus).
  useEffect(() => {
    const el = gl.domElement;
    el.style.touchAction = 'pan-y';   // OrbitControls paneb ühendamisel 'none' — kirjutame üle
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !controls.current) return;
      e.preventDefault();
      const t = controls.current.target, off = camera.position.clone().sub(t);
      off.setLength(THREE.MathUtils.clamp(off.length() * Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025)), MIN_DIST, MAX_DIST));
      camera.position.copy(t).add(off);
      goal.current = null; userMoved.current = true;
      controls.current.update();
      invalidate();
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [gl, camera, invalidate]);

  return (
    <OrbitControls
      ref={controls}
      domElement={gl.domElement}
      makeDefault
      enableZoom={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      rotateSpeed={0.6}
      minDistance={MIN_DIST}
      maxDistance={MAX_DIST}
      // 'top' vajab peaaegu otsevaadet, 'street' madalat vaadet; sihtpunkt on alati maapinnast kõrgemal, nii et kaamera maa alla ei lähe.
      minPolarAngle={0.01}
      maxPolarAngle={Math.PI / 2 - 0.02}
      // Üks sõrm kerib lehte; kaks sõrme pööravad ja suumivad.
      touches={{ONE: -1 as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE}}
      onStart={() => { goal.current = null; userMoved.current = true; gl.domElement.style.touchAction = 'pan-y'; }}
    />
  );
}

// ───────────────────────── Sildid ─────────────────────────
// Sildid on tavaline DOM lõuendi kohal; Projector kirjutab nende asukoha otse stiili (ilma React-renderduseta).

type Anchors = Map<string, {el: HTMLElement; pos: THREE.Vector3}>;
const labelWrap: CSSProperties = {position: 'absolute', left: 0, top: 0, opacity: 0, willChange: 'transform', pointerEvents: 'none'};
const labelBase: CSSProperties = {
  whiteSpace: 'nowrap', userSelect: 'none', fontSize: 12, lineHeight: 1.3, padding: '5px 9px', borderRadius: 6, textAlign: 'center',
};
const houseLabel: CSSProperties = {...labelBase, background: 'rgba(250,248,243,0.92)', color: '#2a2b28', boxShadow: '0 1px 6px rgba(40,36,28,0.16)'};
const aptLabel: CSSProperties = {...labelBase, background: '#24251f', color: '#f7f4ec', boxShadow: '0 2px 10px rgba(30,28,22,0.28)'};

function aptAnchor(a: Apartment, cut: 0 | 1 | 2 = 0): THREE.Vector3 {
  const w = wings.find(x => x.id === a.wing)!;
  const lx = a.bay === 'end' ? (a.wing === 'W' ? 2.6 : 17.6) : (a.wing === 'W' ? 7.7 : 12.5);
  const [x, z] = houseToWorld(a.house.pos, lx, w.z0 + 12.6);
  return new THREE.Vector3(x, cut ? 0.2 + FLOOR_Y[cut] + CUT_H + 0.5 : a.floors.includes(2) ? 7.6 : 3.8, z);
}
/** Läbilõikes ei tohi maja silt plaani katta: tõstetakse põhjaseina taha lõike kõrgusele. */
const cutHouseAnchor = (h: HouseData, cut: 1 | 2) => { const [x, z] = houseToWorld(h.pos, 6, -2.2); return new THREE.Vector3(x, 0.2 + FLOOR_Y[cut] + CUT_H, z); };
const roomLabel: CSSProperties = {
  whiteSpace: 'nowrap', userSelect: 'none', fontSize: 10.5, lineHeight: 1.25, padding: '2px 6px', borderRadius: 4, textAlign: 'center',
  background: 'rgba(255,255,255,0.86)', color: '#2a2b28', boxShadow: '0 1px 3px rgba(40,36,28,0.18)', transform: 'translateY(50%)',
};
const houseAnchor = Object.fromEntries(houses.map(h => {
  const [x, z] = houseToWorld(h.pos, 10.1, 6);
  return [h.id, new THREE.Vector3(x, 10.6, z)];
}));
const NORTH_ANCHOR = new THREE.Vector3(NORTH[0], 0.2, NORTH[1] - 3.2);

function Projector({anchors}: {anchors: React.RefObject<Anchors>}) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({camera, size}) => {
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    anchors.current.forEach(({el, pos}) => {
      v.copy(pos).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width, y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
      el.style.opacity = v.z < 1 ? '1' : '0';
    });
  });
  return null;
}

// ───────────────────────── Stseen ─────────────────────────

type SceneProps = Pick<PlotViewProps, 'houseId' | 'apartmentId' | 'view' | 'viewNonce'> & {
  cut: 0 | 1 | 2;
  reducedMotion: boolean;
  level: (a: Apartment) => Level;
  onOver: (a: Apartment) => void;
  onOut: (a: Apartment) => void;
  onPick: (a: Apartment) => void;
  anchors: React.RefObject<Anchors>;
};
const byHouse = houses.map(h => ({house: h, list: apartments.filter(a => a.house === h)}));

function Scene({houseId, apartmentId, view, viewNonce, cut, reducedMotion, level, onOver, onOut, onPick, anchors}: SceneProps) {
  const invalidate = useThree(s => s.invalidate);
  const gl = useThree(s => s.gl);
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  useEffect(() => { invalidate(); });   // esiletõstu/siltide muutus → üks uus kaader (frameloop="demand")
  return (
    <>
      <hemisphereLight args={['#fffaf0', '#cfc8b4', 1.8]} />
      <directionalLight
        position={[-75, 95, 70]} intensity={2.5} color="#fff3df" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.06}
        shadow-camera-left={-95} shadow-camera-right={95} shadow-camera-top={75} shadow-camera-bottom={-75}
        shadow-camera-near={10} shadow-camera-far={320}
      />
      <Site />
      {byHouse.map(({house, list}) => (
        <group key={house.id}>
          <House
            house={house} apartments={list} level={level} onOver={onOver} onOut={onOut} onPick={onPick}
            cut={house.id === houseId ? cut : 0} reducedMotion={reducedMotion}
          />
          <Outbuilding house={house} />
        </group>
      ))}
      <Rig houseId={houseId} apartmentId={apartmentId} view={view} viewNonce={viewNonce} cut={cut} reducedMotion={reducedMotion} />
      <Projector anchors={anchors} />
    </>
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function PlotView({
  className, active = true, houseId, apartmentId, hoveredId, onSelectHouse, onSelectApartment, onHoverApartment, view, viewNonce, cutFloor,
}: PlotViewProps) {
  const reducedMotion = useReducedMotion();
  const [overApt, setOverApt] = useState<Apartment | null>(null);
  // Läbilõige kehtib ainult valitud majale; ilma majata eiratakse.
  const focused = houses.find(h => h.id === houseId);
  const cut: 0 | 1 | 2 = focused && (cutFloor === 1 || cutFloor === 2) ? cutFloor : 0;
  // Läbilõike vahetumisel vahetuvad ka klikitavad pinnad — vana hõljutus ei pruugi „lahkumise" sündmust saada.
  useEffect(() => { setOverApt(null); }, [cut, houseId]);
  const selected = apartments.find(a => a.id === apartmentId);
  const roomLabels = cut && selected && selected.house === focused
    ? (buildInterior().rooms[selected.nr][cut] ?? []).flatMap(r => {
      const room = selected.rooms.find(x => x.nr === r.nr);
      if (!room || room.area < 2) return [];   // pisiruumid (WC, garderoob, vent.) jäävad sildita
      const [x, z] = houseToWorld(selected.house.pos, r.x, r.z);
      return [{key: `room-${selected.id}-${r.nr}`, room, pos: new THREE.Vector3(x, 0.2 + r.y, z)}];
    })
    : [];
  const cb = useRef({onSelectHouse, onSelectApartment, onHoverApartment, houseId});
  cb.current = {onSelectHouse, onSelectApartment, onHoverApartment, houseId};

  // Korterit saab valida fookuses oleva maja seest; muidu käitub terve maja ühe sihtmärgina.
  const pointerApt = overApt && overApt.house.id === houseId ? overApt : null;
  const pointerHouse = overApt && overApt.house.id !== houseId ? overApt.house : null;
  const hoverAptId = pointerApt?.id ?? hoveredId ?? null;
  const labelApt = apartments.find(a => a.id === hoverAptId) ?? null;

  // Teata hõljutusest ainult muutuse korral (mitte esmasel renderdusel) ja puhasta lahkumisel.
  const reported = useRef<string | null>(null);
  useEffect(() => {
    const id = pointerApt?.id ?? null;
    if (id !== reported.current) { reported.current = id; cb.current.onHoverApartment(id); }
  }, [pointerApt]);
  useEffect(() => () => { if (reported.current) cb.current.onHoverApartment(null); }, []);

  const level = (a: Apartment): Level =>
    a.id === apartmentId ? 3 : a.id === hoverAptId ? 2 : pointerHouse === a.house ? 1 : 0;
  const onOver = useCallback((a: Apartment) => setOverApt(a), []);
  const onOut = useCallback((a: Apartment) => setOverApt(cur => (cur === a ? null : cur)), []);
  const onPick = useCallback((a: Apartment) => {
    if (a.house.id === cb.current.houseId) cb.current.onSelectApartment(a.id); else cb.current.onSelectHouse(a.house.id);
  }, []);

  const anchors = useRef<Anchors>(new Map());
  const anchor = (key: string, pos: THREE.Vector3) => (el: HTMLElement | null) => {
    if (el) anchors.current.set(key, {el, pos}); else anchors.current.delete(key);
  };

  return (
    <div className={className} style={{touchAction: 'pan-y', cursor: overApt ? 'pointer' : 'grab'}}>
      <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
        <Canvas
          flat
          shadows
          dpr={[1, 2]}
          frameloop={active ? 'demand' : 'never'}
          gl={{antialias: true, alpha: true}}
          camera={{fov: FOV, near: 1, far: 900, position: [-40, 90, 110]}}
          style={{touchAction: 'pan-y'}}
          aria-label="Päeva tee 5, 6 ja 8 krundi 3D-mudel"
          role="img"
          onCreated={s => { if ((import.meta as unknown as {env?: {DEV?: boolean}}).env?.DEV) (window as unknown as {__plotScene?: unknown}).__plotScene = s.scene; }}   // GLB-ekspordi jaoks (scripts/export-glb.mjs)
        >
          <Scene
            houseId={houseId} apartmentId={apartmentId} view={view} viewNonce={viewNonce} cut={cut} reducedMotion={reducedMotion}
            level={level} onOver={onOver} onOut={onOut} onPick={onPick} anchors={anchors}
          />
        </Canvas>
        <div aria-hidden style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
          <div ref={anchor('north', NORTH_ANCHOR)} style={labelWrap}>
            <span style={{fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: '#55564f'}}>N</span>
          </div>
          {houses.map(house => (
            <div key={house.id} ref={anchor(house.id, cut && house === focused ? cutHouseAnchor(house, cut) : houseAnchor[house.id])} style={labelWrap}>
              <div style={{...houseLabel, opacity: houseId && house.id !== houseId ? 0.6 : 1, outline: pointerHouse === house ? '1.5px solid #2a2b28' : 'none'}}>
                <strong style={{fontWeight: 600, fontSize: 13}}>{house.address}</strong>
                <br />
                <span style={{opacity: 0.72, fontSize: 11}}>
                  <i style={{display: 'inline-block', width: 8, height: 8, borderRadius: 2, marginRight: 5, background: house.tone.cladding, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.18)'}} />
                  {pointerHouse === house ? 'Vaata kortereid' : house.tone.label}
                </span>
              </div>
            </div>
          ))}
          {roomLabels.map(({key, room, pos}) => (
            <div key={key} ref={anchor(key, pos)} style={labelWrap}>
              <div style={roomLabel}>{room.name}<br /><span style={{opacity: 0.7}}>{area(room.area)} m²</span></div>
            </div>
          ))}
          {labelApt && (
            <div key={labelApt.id} ref={anchor('apt', aptAnchor(labelApt, labelApt.house === focused ? cut : 0))} style={labelWrap}>
              <div style={aptLabel}>
                <strong style={{fontWeight: 600}}>Korter {labelApt.nr}</strong>
                {' · '}{apartmentTypes[labelApt.type].rooms} tuba · {area(labelApt.area)} m²
                <br />
                <span style={{fontSize: 11, opacity: 0.85}}>
                  <i style={{display: 'inline-block', width: 7, height: 7, borderRadius: '50%', marginRight: 5, background: SALE_STATUS[labelApt.status].color}} />
                  {apartmentTypes[labelApt.type].levels} · {SALE_STATUS[labelApt.status].label}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
