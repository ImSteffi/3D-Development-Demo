import {useMemo} from 'react';
import * as THREE from 'three';
import {Builder} from './geometry';
import {SITE} from './materials';
import {ROAD_ROT, footpath, fromPx, houseToWorld, mounds, plotBoundary, roadOrigin, trees, type XZ} from './layout';

type SiteMat = 'asphalt' | 'paving' | 'grassPaver' | 'redPaver' | 'lawnDark' | 'trunk' | 'treeKept' | 'treeNew' | 'gravel' | 'ink';

const rc = Math.cos(ROAD_ROT), rs = Math.sin(ROAD_ROT);
/** Tee teljestik (s piki teed, v risti lõunasse) → krundi [x, z]. */
const road = (s: number, v: number): XZ => [roadOrigin[0] + s * rc + v * rs, roadOrigin[1] - s * rs + v * rc];
const toRoad = ([x, z]: XZ): XZ => { const dx = x - roadOrigin[0], dz = z - roadOrigin[1]; return [dx * rc - dz * rs, dx * rs + dz * rc]; };

function buildSite() {
  const b = new Builder<SiteMat>('ink');
  const strip = (mat: SiteMat, a: XZ, c: XZ, width: number, top: number) =>
    b.beam(mat, [a[0], top - 0.03, a[1]], [c[0], top - 0.03, c[1]], width, 0.06);

  // Kinnistusisene sõidutee (6 m) põhjapiiri ääres + sissesõit põhjast
  strip('asphalt', road(-67, -5.65), road(52.5, -5.65), 6.3, 0.05);
  strip('asphalt', road(-30, -12.4), road(-30, -8.6), 6, 0.05);
  // Parkimine: lõunaküljel risti (27 kohta), põhjaküljel piki teed (9 kohta) = 36
  for (const s0 of [-59.6, -25.6, 15.2]) {
    strip('paving', road(s0 - 0.1, 0), road(s0 + 22.6, 0), 5.1, 0.035);
    for (let i = 0; i < 9; i++) strip(i % 3 === 1 ? 'redPaver' : 'grassPaver', road(s0 + 1.25 + i * 2.5, -2.45), road(s0 + 1.25 + i * 2.5, 2.4), 2.3, 0.055);
  }
  for (const [s0, n] of [[-55, 2], [-19, 4], [20, 3]]) for (let i = 0; i < n; i++)
    strip(i % 2 ? 'redPaver' : 'grassPaver', road(s0 + i * 6.2, -10.1), road(s0 + i * 6.2 + 6, -10.1), 2.3, 0.055);

  // Kõnniteed parklast majade põhjakülje sissepääsudeni
  for (const pos of [1, 2, 3]) {
    strip('paving', houseToWorld(pos, -4.4, -1.9), houseToWorld(pos, 10.6, -1.9), 1.6, 0.03);
    strip('paving', houseToWorld(pos, 9.8, 1.6), houseToWorld(pos, 24.6, 1.6), 1.6, 0.03);
    strip('paving', houseToWorld(pos, 10.3, -2.6), houseToWorld(pos, 10.3, 2.3), 1.6, 0.03);
    for (const lx of [-1.1, 21.3]) {
      const a = houseToWorld(pos, lx, lx < 0 ? -1.2 : 2.3), [s] = toRoad(a);
      strip('paving', a, road(s, 2.5), 1.4, 0.03);
    }
  }

  // Maastikuvormid
  for (const [[x, z], rx, rz, h, rot] of mounds) {
    const g = new THREE.SphereGeometry(1, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(rx, h, rz); g.rotateY(rot); g.translate(x, 0, z);
    b.add('lawnDark', g);
  }
  // Puud
  trees.forEach(([[x, z], r0, kept], i) => {
    const r = r0 * 0.8;
    const hTrunk = 1.6 + r * 0.55;
    const t = new THREE.CylinderGeometry(0.1, 0.16, hTrunk, 6);
    t.translate(x, hTrunk / 2, z);
    b.add('trunk', t);
    const c = new THREE.IcosahedronGeometry(r, 1);
    c.scale(1, 1.05, 1); c.rotateY(i * 1.7); c.translate(x, hTrunk + r * 0.75, z);
    b.add(kept ? 'treeKept' : 'treeNew', c);
  });

  // Avalik garniitsõelmetest jalgtee (lint piki kõverat)
  const curve = new THREE.CatmullRomCurve3(footpath.map(([x, z]) => new THREE.Vector3(x, 0.045, z)));
  const N = 80, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N), t = curve.getTangent(i / N);
    const nx = -t.z, nz = t.x, w = 1.25;
    pos.push(p.x + nx * w, p.y, p.z + nz * w, p.x - nx * w, p.y, p.z - nz * w);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ribbon.setIndex(idx);
  ribbon.computeVertexNormals();
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 4), 2));
  b.add('gravel', ribbon);

  // Põhjanool
  const [ax, az] = NORTH;
  const arrow = new THREE.Shape();
  arrow.moveTo(0, 2.4); arrow.lineTo(1.1, -1.2); arrow.lineTo(0, -0.5); arrow.lineTo(-1.1, -1.2); arrow.closePath();
  const ag = new THREE.ShapeGeometry(arrow);
  ag.rotateX(-Math.PI / 2); ag.translate(ax, 0.03, az);
  b.add('ink', ag);
  return b.build();
}
export const NORTH: XZ = fromPx(262, 628);

function plotSlab() {
  const s = new THREE.Shape(plotBoundary.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.8, bevelEnabled: false});
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.8, 0);
  return g;
}

export function Site() {
  const {parts, slab, mats, slabMats} = useMemo(() => {
    const m = (color: string, flat = false) => new THREE.MeshStandardMaterial({color, roughness: 1, flatShading: flat});
    const mats: Record<SiteMat, THREE.Material> = {
      asphalt: m(SITE.asphalt), paving: m(SITE.paving), grassPaver: m(SITE.grassPaver), redPaver: m(SITE.redPaver),
      lawnDark: m(SITE.lawnDark), trunk: m(SITE.trunk), treeKept: m(SITE.treeKept, true), treeNew: m(SITE.treeNew, true),
      gravel: m(SITE.gravel), ink: m('#55564f'),
    };
    return {parts: buildSite(), slab: plotSlab(), mats, slabMats: [m(SITE.lawn), m(SITE.base)]};
  }, []);
  return (
    <group>
      <mesh geometry={slab} material={slabMats} receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.8} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <shadowMaterial transparent opacity={0.12} />
      </mesh>
      {(Object.keys(parts) as SiteMat[]).map(k => (
        <mesh key={k} geometry={parts[k]} material={mats[k]} receiveShadow castShadow={k === 'trunk' || k === 'treeKept' || k === 'treeNew'} />
      ))}
    </group>
  );
}
