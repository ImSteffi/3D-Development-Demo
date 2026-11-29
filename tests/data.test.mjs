import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import ts from 'typescript';

const source = await readFile(new URL('../src/data.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const data = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const {houses, apartments, apartmentTypes, unitSlots, STAGES, SALE_STATUS, TOUR_URL, project, developedPlots, readRoute, writeRoute} = data;

test('Kolm maja, igas kuus korterit — kokku 18 unikaalset kodu', () => {
  assert.equal(houses.length, 3);
  assert.equal(apartments.length, 18);
  assert.equal(new Set(apartments.map(a => a.id)).size, 18);
  for (const house of houses) {
    const units = apartments.filter(a => a.house === house);
    assert.equal(units.length, 6);
    assert.deepEqual(units.map(a => a.nr), [1, 2, 3, 4, 5, 6]);
    assert.ok(STAGES.some(s => s.id === house.stage));
  }
});

test('Kõik 18 korterit taastuvad jagatavast URL-ist ja writeRoute annab sama lingi', () => {
  globalThis.location = {pathname: '/'};
  for (const a of apartments) {
    const query = `?maja=${a.house.id}&korter=${a.nr}`;
    const route = readRoute(query);
    assert.equal(route.house, a.house);
    assert.equal(route.apartment, a);
    assert.equal(writeRoute(a.house, a), query);
    assert.equal(a.id, `${a.house.id}-${a.nr}`);
    assert.equal(a.label, `${a.house.address} – ${a.nr}`);
  }
  for (const h of houses) {
    assert.equal(writeRoute(h), `?maja=${h.id}`);
    assert.equal(readRoute(`?maja=${h.id}`).house, h);
    assert.equal(readRoute(`?maja=${h.id}`).apartment, undefined);
  }
  assert.equal(writeRoute(), '/');
});

test('Vigased ja osalised lingid ei ava puuduvaid valikuid', () => {
  for (const query of ['', '?korter=1', '?maja=x&korter=1', '?maja=&korter=3', '?maja=PAEVA-TEE-5&korter=1', '?linnaosa=a&hoone=pargi-7&korter=1']) {
    const route = readRoute(query);
    assert.equal(route.house, undefined, query);
    assert.equal(route.apartment, undefined, query);
  }
  for (const nr of ['0', '7', '99', '-1', 'abc', '1.5', '']) {
    const route = readRoute(`?maja=paeva-tee-6&korter=${nr}`);
    assert.equal(route.house, houses[1]);
    assert.equal(route.apartment, undefined, `korter=${nr}`);
  }
});

test('Korteri pind võrdub ruumide summaga (±0,15 m²) ja ruumid asuvad korteri korrustel', () => {
  for (const a of apartments) {
    const sum = a.rooms.reduce((s, r) => s + r.area, 0);
    assert.ok(Math.abs(sum - a.area) <= 0.15, `${a.id}: ${sum.toFixed(2)} ≠ ${a.area}`);
    for (const r of a.rooms) {
      assert.ok(a.floors.includes(r.floor), `${a.id} ruum ${r.nr}`);
      assert.ok(r.nr.startsWith(String(a.nr)), `${a.id} ruum ${r.nr}`);
    }
    for (const f of a.floors) assert.ok(a.rooms.some(r => r.floor === f));
  }
  assert.equal(unitSlots.length, 6);
});

test('Tüübid, staatused ja hinnad on kooskõlas', () => {
  for (const a of apartments) {
    const type = apartmentTypes[a.type];
    assert.ok(type, a.id);
    assert.equal(type.id, a.type);
    assert.ok(SALE_STATUS[a.status], a.id);
    assert.equal(a.price, null);
    assert.equal(a.floors.length, a.type === '4T' ? 2 : 1);
  }
  assert.equal(apartments.filter(a => a.type === '4T').length, 6);
  assert.equal(project.facts.length, 6);
  assert.equal(project.features.length, 6);
  assert.deepEqual(STAGES.map(s => s.id), ['planeeritud', 'projekteerimisel', 'ehituses', 'valmis']);
});

test('Igal korteril on iga korruse kohta põhiplaani pilt', () => {
  for (const slot of unitSlots) for (const f of slot.floors) {
    assert.ok(existsSync(new URL(`../public/plans/krt-${slot.nr}-k${f}.webp`, import.meta.url)), `krt-${slot.nr}-k${f}.webp`);
  }
});

test('Tuur kasutab paketi juhendi iframe-aadressi', () => assert.equal(TOUR_URL, '/3d/viewer/index.html'));

test('Linnaosa vaates esile tõstetud kruntidel on unikaalsed id-d ja kehtivad etapid', () => {
  assert.ok(developedPlots.length >= 1);
  assert.equal(new Set(developedPlots.map(p => p.id)).size, developedPlots.length);
  assert.equal(new Set(developedPlots.map(p => p.planNumber)).size, developedPlots.length);
  for (const p of developedPlots) {
    assert.match(p.id, /^[a-z0-9-]+$/, p.id);
    assert.ok(STAGES.some(s => s.id === p.stage), `${p.id}: ${p.stage}`);
    assert.ok(Number.isInteger(p.planNumber) && p.planNumber > 0, p.id);
    assert.ok(Number.isInteger(p.homes) && p.homes > 0, p.id);
    assert.ok(p.priceFrom === null || p.priceFrom > 0, p.id);
    assert.equal(typeof p.open, 'boolean');
  }
  // Päeva tee krunt avab sellel lehel oma 3D-vaate ja selle kodude arv klapib korterite andmetega.
  const paeva = developedPlots.find(p => p.open);
  assert.ok(paeva);
  assert.equal(paeva.homes, apartments.length);
});
