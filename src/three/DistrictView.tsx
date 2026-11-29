// Uus-Raadi linnaosa 3D-ülevaade: detailplaneeringu põhijoonis aluskaardina, hooned mahtudena.
// Andmed: src/district.json (genereerib scripts/digitize-district.py).
import {Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, MutableRefObject, RefObject} from 'react';
import {Canvas, useFrame, useLoader, useThree} from '@react-three/fiber';
import type {ThreeEvent} from '@react-three/fiber';
import {Html, Line, OrbitControls} from '@react-three/drei';
import type {OrbitControls as OrbitControlsImpl} from 'three-stdlib';
import * as THREE from 'three';
import {STAGES, developedPlots} from '../data';
import type {Stage} from '../data';
import {TYPE_LABEL, buildingGeometry, district, mergedBuildings, plotGeometry, plotShape} from './district/model';
import type {Building} from './district/model';

export type DistrictViewProps = {
  /** Kasutaja avas arenduses oleva krundi (`developedPlots`, open: true) — sildilt või 3D-mahult. */
  onOpenPlot: () => void;
  /** false = vaade on ekraanilt väljas, renderdamine peatada. */
  active?: boolean;
  className?: string;
};

const PAPER = '#f4f1ea';
const INK = '#23302b';
const stage = (id: Stage) => STAGES.find(s => s.id === id)!;
const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

const PLANNED = stage('planeeritud');
const {width: W, depth: D} = district.extent;

// Arenduses olevad krundid (src/data.ts) + nende geomeetria district.json-ist; geomeetriata krunt jääb vahele.
const plots = developedPlots.flatMap(p => {
  const g = plotGeometry(p.planNumber);
  return g ? [{...p, ...g, stageInfo: stage(p.stage)}] : [];
});
type Plot = (typeof plots)[number];
const featuredIds = new Set(plots.flatMap(p => p.buildings.map(b => b.id)));
const planned = district.buildings.filter(b => !featuredIds.has(b.id));

const AZIMUTH = -0.42, POLAR = 0.96;
const MIN_DIST = 170, MAX_DIST = 2000;

type Portal = RefObject<HTMLElement>;
type Api = {controls: OrbitControlsImpl | null; zoom: (factor: number) => void; reset: () => void};

function useReducedMotion() {
  const [reduced, set] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => set(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

function PlanTexture() {
  const tex = useLoader(THREE.TextureLoader, district.texture);
  const gl = useThree(s => s.gl);
  const invalidate = useThree(s => s.invalidate);
  useLayoutEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    invalidate();
  }, [tex, gl, invalidate]);
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[W, D]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

/** Varjud arvutatakse üks kord — stseen on staatiline. */
function StaticShadows() {
  const gl = useThree(s => s.gl);
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => { gl.shadowMap.autoUpdate = true; };
  }, [gl, invalidate]);
  return null;
}

function PlannedBuildings({hover, setHover, portal}: {hover: Building | null; setHover: (b: Building | null) => void; portal: Portal}) {
  const {geometry, owner} = useMemo(
    () => mergedBuildings(planned, mix(PLANNED.color, '#ffffff', 0.72), mix(PLANNED.color, '#ffffff', 0.22)), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const pick = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.buttons !== 0 || e.faceIndex == null) return;
    const b = planned[owner[e.faceIndex]];
    if (b && b !== hover) setHover(b);
  };
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow onPointerMove={pick} onPointerOut={() => setHover(null)}>
        <meshLambertMaterial vertexColors />
      </mesh>
      {hover && (
        <>
          <mesh geometry={buildingGeometry(hover)}>
            <meshLambertMaterial color={mix(PLANNED.color, INK, 0.28)} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
          </mesh>
          <Html position={[hover.center[0], hover.height + 6, hover.center[1]]} center portal={portal} pointerEvents="none" zIndexRange={[30, 0]}
            style={{pointerEvents: 'none'}}>
            <div style={tooltipStyle}>
              <span style={{...dotStyle, background: stage(hover.stage).color}} />
              {TYPE_LABEL[hover.type]} · {stage(hover.stage).label.toLowerCase()}
            </div>
          </Html>
        </>
      )}
    </>
  );
}

function PlotMass({plot: p, hot, setHot, onOpen, pulse}: {
  plot: Plot; hot: boolean; setHot: (id: string | null) => void; onOpen: () => void; pulse: boolean;
}) {
  const color = p.stageInfo.color;
  const geometry = useMemo(
    () => (p.buildings.length ? mergedBuildings(p.buildings, mix(color, '#ffffff', 0.5), color).geometry : null), [p, color]);
  const fill = useMemo(() => plotShape(p.polygon), [p]);
  const outline = useMemo(
    () => [...p.polygon, p.polygon[0]].map(([x, z]) => [x, 0.9, z] as [number, number, number]), [p]);
  useEffect(() => () => { geometry?.dispose(); fill.dispose(); }, [geometry, fill]);
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const fillMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({clock}) => {
    const k = pulse ? 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.1) : 0.5;
    if (mat.current) mat.current.emissiveIntensity = (hot ? 0.3 : 0.08) + 0.16 * k;
    if (fillMat.current) fillMat.current.opacity = (hot ? 0.36 : 0.18) + 0.12 * k;
  });
  const handlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHot(p.id); },
    onPointerOut: () => setHot(null),
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (p.open && e.delta <= 6) onOpen(); },
  };
  return (
    <group>
      <mesh geometry={fill} position-y={0.5} renderOrder={2} {...handlers}>
        <meshBasicMaterial ref={fillMat} color={color} transparent opacity={0.24} depthWrite={false} toneMapped={false} />
      </mesh>
      <Line points={outline} color={hot ? mix(color, '#ffffff', 0.22) : color} lineWidth={hot ? 4.5 : 2.5} />
      {geometry && (
        <mesh geometry={geometry} castShadow receiveShadow {...handlers}>
          <meshLambertMaterial ref={mat} vertexColors emissive={color} emissiveIntensity={0.15} />
        </mesh>
      )}
    </group>
  );
}

const clamp = THREE.MathUtils.clamp;
const EDGE = 8;   // px — sildi vähim kaugus lõuendi servast

/**
 * Projitseerib iga krundi ankru ekraanile ja paigutab DOM-sildi (pill + juhtjoon + täpp).
 * Sildi suurus on ekraaniruumis konstantne; lõuendi serva lähedal hoitakse pill piirides.
 */
function TagProjector({tags}: {tags: MutableRefObject<(HTMLDivElement | null)[]>}) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({camera, size}) => {
    const {width: w, height: h} = size;
    const wide = w / Math.max(h, 1) >= 1.25;
    plots.forEach((p, i) => {
      const el = tags.current[i];
      if (!el) return;
      const [dot, leader, pill] = el.children as unknown as HTMLElement[];
      v.set(p.anchor[0], 0.6, p.anchor[1]).project(camera);
      const gx = (v.x + 1) * 0.5 * w, gy = (1 - v.y) * 0.5 * h;
      const shown = Math.abs(v.z) <= 1 && gx > -12 && gx < w + 12 && gy > -12 && gy < h + 12;
      set(el, 'visibility', shown ? 'visible' : 'hidden');
      if (!shown) return;
      v.set(p.anchor[0], p.top + 30, p.anchor[1]).project(camera);
      const lift = clamp(gy - (1 - v.y) * 0.5 * h, 46, 120);
      const pw = pill.offsetWidth, ph = pill.offsetHeight;
      // Laial ekraanil on vasakul pealkiri: pill kasvab juhtjoonest paremale, mitte pealkirja alla.
      const hook = wide ? Math.min(22, pw / 2) : pw / 2;
      const left = Math.round(clamp(gx - hook, EDGE, Math.max(EDGE, w - EDGE - pw)));
      const top = Math.round(clamp(gy - lift - ph, EDGE, Math.max(EDGE, h - EDGE - ph)));
      const ax = clamp(gx, left + 14, left + pw - 14), ay = top + ph - 1;
      const dx = gx - ax, dy = gy - ay;
      set(pill, 'translate', `${left}px ${top}px`);
      set(dot, 'translate', `${gx.toFixed(1)}px ${gy.toFixed(1)}px`);
      set(leader, 'opacity', dy > 6 ? '1' : '0');
      set(leader, 'translate', `${ax.toFixed(1)}px ${ay.toFixed(1)}px`);
      set(leader, 'rotate', `${Math.atan2(dy, dx).toFixed(4)}rad`);
      set(leader, 'width', `${Math.hypot(dx, dy).toFixed(1)}px`);
      set(el, 'zIndex', String(Math.round(clamp(gy, 0, 9000))));   // lähem krunt peal
    });
  });
  return null;
}
const set = (el: HTMLElement, prop: 'visibility' | 'translate' | 'rotate' | 'opacity' | 'width' | 'zIndex', value: string) => {
  if (el.style[prop] !== value) el.style[prop] = value;
};

const priceFmt = new Intl.NumberFormat('et-EE', {maximumFractionDigits: 0});
const priceText = (p: Plot) => (p.priceFrom == null ? 'Hind täpsustamisel' : `alates ${priceFmt.format(p.priceFrom)} €`);

function PlotTags({tags, hot, setHot, onOpen}: {
  tags: MutableRefObject<(HTMLDivElement | null)[]>; hot: string | null; setHot: (id: string | null) => void; onOpen: () => void;
}) {
  return (
    <div data-district-tags style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 3}}>
      <style>{TAG_CSS}</style>
      {plots.map((p, i) => (
        <div key={p.id} ref={el => { tags.current[i] = el; }} className="dv-tag" data-hot={hot === p.id || undefined} data-plot={p.planNumber}
          style={{'--dv-c': p.stageInfo.color} as CSSProperties}>
          <span className="dv-tag__dot" aria-hidden="true" />
          <span className="dv-tag__leader" aria-hidden="true" />
          <button type="button" className="dv-tag__pill" data-open={p.open || undefined} aria-disabled={p.open ? undefined : true}
            aria-label={`${p.name} — ${p.stageInfo.label.toLowerCase()}, ${p.homes} kodu, ${priceText(p).toLowerCase()}${p.open ? '. Vaata kodusid' : ''}`}
            title={p.stageInfo.label}
            onClick={() => { if (p.open) onOpen(); }}
            onPointerEnter={() => setHot(p.id)} onPointerLeave={() => setHot(null)}
            onFocus={() => setHot(p.id)} onBlur={() => setHot(null)}>
            <span className="dv-tag__head">
              <span className="dv-tag__stage" />
              <span className="dv-tag__name">{p.name}</span>
              <span className="dv-tag__homes">{p.homes} kodu</span>
            </span>
            <span className="dv-tag__sub">
              <span>{priceText(p)}</span>
              {p.open && <span className="dv-tag__cta">Vaata kodusid <span aria-hidden="true">→</span></span>}
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}

function Rig({api, drift}: {api: MutableRefObject<Api>; drift: boolean}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  const size = useThree(s => s.size);
  const invalidate = useThree(s => s.invalidate);
  const touched = useRef(false);
  const time = useRef(0);
  const zoomGoal = useRef<number | null>(null);
  const target = useMemo(() => new THREE.Vector3(), []);

  const place = () => {
    const aspect = size.width / Math.max(size.height, 1);
    const hfov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * aspect);
    const dist = THREE.MathUtils.clamp(690 / Math.tan(hfov / 2), 760, 1900);
    const wide = aspect >= 1.25;   // laial ekraanil on vasakul pealkiri — nihuta stseen paremale
    target.set(aspect < 1 ? -230 : wide ? -90 : 30, 0, aspect < 1 ? 0 : wide ? 10 : 40);   // püstekraanil krunt 23 keskele
    if (wide) camera.setViewOffset(size.width, size.height, -0.2 * size.width, 0, size.width, size.height); else camera.clearViewOffset();
    camera.position.setFromSphericalCoords(dist, POLAR, AZIMUTH).add(target);
    camera.lookAt(target);
    if (controls.current) { controls.current.target.copy(target); controls.current.update(); }
    invalidate();
  };
  useLayoutEffect(() => { if (!touched.current) place(); }, [size.width, size.height]); // eslint-disable-line

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    // Üks sõrm kerib lehte; kaks sõrme pööravad / suumivad.
    c.touches = {ONE: -1 as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE};
    const el = c.domElement as HTMLElement | null;
    if (el) el.style.touchAction = 'pan-y';
    api.current.controls = c;
    api.current.zoom = factor => {
      touched.current = true;
      const d = zoomGoal.current ?? camera.position.distanceTo(c.target);
      zoomGoal.current = THREE.MathUtils.clamp(d * factor, MIN_DIST, MAX_DIST);
      invalidate();
    };
    api.current.reset = () => { touched.current = false; zoomGoal.current = null; time.current = 0; place(); };
    return () => { api.current.controls = null; };
  });

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const el = c.domElement as HTMLElement | null;   // OrbitControls.connect() paneb 'none'
    if (el && el.style.touchAction !== 'pan-y') el.style.touchAction = 'pan-y';
    if (zoomGoal.current != null) {
      const off = camera.position.clone().sub(c.target);
      const d = off.length(), g = zoomGoal.current;
      const next = Math.abs(g - d) < 1 ? g : THREE.MathUtils.damp(d, g, 9, Math.min(dt, 0.05));
      camera.position.copy(c.target).add(off.multiplyScalar(next / d));
      c.update();
      if (next === g) zoomGoal.current = null; else invalidate();
    } else if (drift && !touched.current) {
      time.current += Math.min(dt, 0.05);
      c.setAzimuthalAngle(AZIMUTH + 0.2 * Math.sin(time.current * 0.11));
      c.update();
    }
  });

  return (
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.09} enableZoom={false} zoomSpeed={0.7} rotateSpeed={0.55}
      minPolarAngle={0.3} maxPolarAngle={1.22} minDistance={MIN_DIST} maxDistance={MAX_DIST} screenSpacePanning={false}
      onStart={() => { touched.current = true; zoomGoal.current = null; }}
      onChange={() => {
        const t = controls.current?.target;
        if (t) { t.x = THREE.MathUtils.clamp(t.x, -W * 0.4, W * 0.45); t.z = THREE.MathUtils.clamp(t.z, -D * 0.38, D * 0.42); t.y = 0; }
      }} />
  );
}

function Scene({onOpenPlot, hot, setHot, api, motion, portal, tags}: {
  onOpenPlot: () => void; hot: string | null; setHot: (id: string | null) => void; api: MutableRefObject<Api>; motion: boolean; portal: Portal;
  tags: MutableRefObject<(HTMLDivElement | null)[]>;
}) {
  const [hover, setHover] = useState<Building | null>(null);
  return (
    <>
      <fog attach="fog" args={[PAPER, 1500, 3600]} />
      <hemisphereLight args={['#ffffff', '#f1ebde', 2.6]} />
      <directionalLight position={[600, 520, 380]} intensity={1.25} color="#fff4e2" castShadow
        shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.5}>
        <orthographicCamera attach="shadow-camera" args={[-820, 820, 700, -700, 100, 2200]} />
      </directionalLight>
      <StaticShadows />
      <Suspense fallback={null}><PlanTexture /></Suspense>
      <mesh rotation-x={-Math.PI / 2} position-y={0.2} receiveShadow renderOrder={1}>
        <planeGeometry args={[W, D]} />
        <shadowMaterial transparent opacity={0.34} color="#3b3324" depthWrite={false} />
      </mesh>
      <PlannedBuildings hover={hover} setHover={setHover} portal={portal} />
      {plots.map(p => <PlotMass key={p.id} plot={p} hot={hot === p.id} setHot={setHot} onOpen={onOpenPlot} pulse={motion} />)}
      <Rig api={api} drift={motion} />
      <TagProjector tags={tags} />
    </>
  );
}

export function DistrictView({onOpenPlot, active = true, className}: DistrictViewProps) {
  const reduced = useReducedMotion();
  const [hot, setHot] = useState<string | null>(null);
  const tags = useRef<(HTMLDivElement | null)[]>([]);
  const hotOpen = plots.some(p => p.id === hot && p.open);
  const api = useRef<Api>({controls: null, zoom: () => {}, reset: () => {}});
  // Sildid ja kohtspikrid renderdatakse sellesse kihti (stabiilne portaal drei <Html> jaoks).
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const portal = useMemo(() => ({current: overlay}), [overlay]) as Portal;
  return (
    <div className={className} data-district-view
      style={{position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden', touchAction: 'pan-y', cursor: hotOpen ? 'pointer' : 'grab'}}
      // Kerimine jääb lehele; suum ainult Ctrl/⌘ + rullikuga (või puuteplaadi näpuliigutusega).
      onWheelCapture={e => { if (api.current.controls) api.current.controls.enableZoom = e.ctrlKey || e.metaKey; }}>
      <Canvas flat shadows dpr={[1, 1.75]} frameloop={!active ? 'never' : reduced ? 'demand' : 'always'}
        gl={{antialias: true, alpha: true, powerPreference: 'high-performance'}}
        camera={{fov: 30, near: 10, far: 7000, position: [-500, 700, 1000]}}
        style={{position: 'absolute', inset: 0, touchAction: 'pan-y'}}
        aria-label="Uus-Raadi linnaosa 3D-ülevaade" role="img">
        {overlay && <Scene onOpenPlot={onOpenPlot} hot={hot} setHot={setHot} api={api} motion={!reduced} portal={portal} tags={tags} />}
      </Canvas>
      <div ref={setOverlay} data-district-labels style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 2}} />
      <PlotTags tags={tags} hot={hot} setHot={setHot} onOpen={onOpenPlot} />
      <div style={zoomBarStyle} data-district-zoom>
        <button type="button" style={zoomBtnStyle} aria-label="Suumi sisse" title="Suumi sisse (Ctrl + rullik)" onClick={() => api.current.zoom(0.72)}>+</button>
        <button type="button" style={zoomBtnStyle} aria-label="Suumi välja" title="Suumi välja (Ctrl + rullik)" onClick={() => api.current.zoom(1 / 0.72)}>−</button>
        <button type="button" style={{...zoomBtnStyle, fontSize: 15}} aria-label="Algvaade" title="Algvaade" onClick={() => api.current.reset()}>⟲</button>
      </div>
    </div>
  );
}

const dotStyle: CSSProperties = {display: 'inline-block', width: 8, height: 8, borderRadius: '50%', flex: 'none'};
const tooltipStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, padding: '5px 9px', borderRadius: 6, background: INK, color: PAPER,
  fontWeight: 500, fontSize: 12, lineHeight: 1.2, fontFamily: 'inherit', whiteSpace: 'nowrap', pointerEvents: 'none', userSelect: 'none',
  boxShadow: '0 2px 10px rgba(35,48,43,.25)',
};
// Krundisiltide stiilid (hover / fookus / pulss vajavad päris CSS-i). Asukoha seab TagProjector `translate` kaudu.
const TAG_CSS = `
.dv-tag{position:absolute;inset:0;pointer-events:none;visibility:hidden}
.dv-tag>*{position:absolute;left:0;top:0}
.dv-tag__dot{width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--dv-c);box-shadow:0 0 0 2px rgba(255,253,248,.95),0 1px 5px rgba(35,48,43,.45)}
.dv-tag__dot::after{content:'';position:absolute;inset:-2px;border-radius:50%;border:2px solid var(--dv-c);animation:dv-tag-pulse 2.4s cubic-bezier(.2,.6,.3,1) infinite}
@keyframes dv-tag-pulse{0%{transform:scale(1);opacity:.8}75%,100%{transform:scale(3.4);opacity:0}}
.dv-tag__leader{height:0;border-top:1.5px solid rgba(35,48,43,.62);transform-origin:0 0}
.dv-tag__pill{display:flex;flex-direction:column;align-items:flex-start;gap:3px;margin:0;padding:8px 13px 9px 11px;border:1px solid color-mix(in srgb,var(--dv-c) 55%,#fff);border-radius:13px;background:rgba(255,253,248,.97);color:${INK};font:inherit;line-height:1.2;white-space:nowrap;text-align:left;pointer-events:auto;cursor:default;-webkit-tap-highlight-color:transparent;box-shadow:0 3px 12px rgba(35,48,43,.18);transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.dv-tag__pill[data-open]{cursor:pointer}
.dv-tag[data-hot] .dv-tag__pill,.dv-tag__pill:focus-visible{transform:translateY(-3px);box-shadow:0 8px 24px rgba(35,48,43,.28);border-color:var(--dv-c)}
.dv-tag__pill:focus-visible{outline:2px solid ${INK};outline-offset:2px}
.dv-tag__head{display:flex;align-items:center;gap:7px;font-weight:600;font-size:14px;letter-spacing:.01em}
.dv-tag__stage{width:9px;height:9px;border-radius:50%;background:var(--dv-c);flex:none}
.dv-tag__homes{margin-left:3px;padding:2px 7px;border-radius:99px;background:rgba(35,48,43,.08);font-weight:600;font-size:11.5px;letter-spacing:.02em}
.dv-tag__sub{display:flex;align-items:center;gap:6px;padding-left:16px;font-size:11.5px;color:rgba(35,48,43,.72)}
.dv-tag__cta{font-weight:600;color:${INK}}
.dv-tag__cta::before{content:'·';margin-right:6px;font-weight:400;opacity:.6}
.dv-tag__cta>span{display:inline-block;transition:transform .18s ease}
.dv-tag[data-hot] .dv-tag__cta>span{transform:translateX(3px)}
@media (prefers-reduced-motion:reduce){.dv-tag__dot::after{animation:none;transform:scale(1.7);opacity:.45}.dv-tag__pill,.dv-tag__cta>span{transition:none}}
`;
const zoomBarStyle: CSSProperties = {
  position: 'absolute', right: 16, bottom: 16, zIndex: 45, display: 'flex', flexDirection: 'column', borderRadius: 9, overflow: 'hidden',
  background: 'rgba(255,253,248,.94)', border: '1px solid rgba(35,48,43,.14)', boxShadow: '0 2px 10px rgba(35,48,43,.12)',
};
const zoomBtnStyle: CSSProperties = {
  width: 36, height: 36, border: 0, background: 'transparent', color: INK, fontWeight: 500, fontSize: 19, lineHeight: 1, fontFamily: 'inherit', cursor: 'pointer',
};
