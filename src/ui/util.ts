import {useEffect, useRef, useState, useSyncExternalStore, type RefObject} from 'react';
import {apartmentTypes, type Apartment} from '../data';

/** 59.6 → "59,6" */
export const fmtArea = (n: number) => n.toFixed(1).replace('.', ',');
export const fmtPrice = (price: number | null) =>
  price === null ? 'Hind täpsustamisel' : `${new Intl.NumberFormat('et-EE').format(price)} €`;
export const roomsLabel = (a: Apartment) => `${apartmentTypes[a.type].rooms} tuba`;
export const planSrc = (nr: number, floor: 1 | 2) => `/plans/krt-${nr}-k${floor}.webp`;

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start'});
}

/** true, kui element on (osaliselt) ekraanil — 3D-lõuendi renderdamise peatamiseks. */
export function useInView<T extends Element>(rootMargin = '120px'): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') { setInView(true); return; }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {rootMargin});
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, inView];
}

// Avatud dialoogide pinu: Esc ja Tab kehtivad ainult kõige pealmisele.
const dialogStack: symbol[] = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/** Modaalse dialoogi käitumine: fookuslõks, Esc sulgeb, taust ei keri, fookus taastub. */
export function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const id = Symbol('dialog');
    dialogStack.push(id);
    const previous = document.activeElement as HTMLElement | null;
    const isTop = () => dialogStack[dialogStack.length - 1] === id;
    (node.querySelector<HTMLElement>('[data-autofocus]') ?? node).focus({preventScroll: true});
    const onKey = (e: KeyboardEvent) => {
      if (!isTop()) return;
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return; }
      if (e.key !== 'Tab') return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement;
      if (!node.contains(active)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (active === first || active === node)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      dialogStack.splice(dialogStack.indexOf(id), 1);
      if (!dialogStack.length) document.body.style.overflow = overflow === 'hidden' ? '' : overflow;
      previous?.focus?.({preventScroll: true});
    };
  }, [ref]);
}

// ───────── 3D või staatiline pilt ─────────

let webgl: boolean | undefined;
/** Kas brauser suudab luua WebGL-konteksti (proovitakse üks kord, tulemus jääb meelde). */
export function canUseWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    webgl = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();   // proovikontekst kohe vabaks
  } catch {
    webgl = false;
  }
  return webgl;
}

let lite: boolean | undefined;
/** Kerge vaade: brauseri andmesäästurežiim või `?lite=1` (loetakse lehe avamisel, sest valiku URL kirjutab päringu üle). */
export function prefersLite(): boolean {
  if (lite === undefined) {
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
    lite = connection?.saveData === true || new URLSearchParams(location.search).get('lite') === '1';
  }
  return lite;
}

// „Lülita 3D sisse“ kehtib brauseriseansi lõpuni ja mõlemale vaatele korraga.
const FORCE_3D_KEY = 'uus-raadi-3d';
const session = () => { try { return sessionStorage; } catch { return undefined; } };
let forced3D = session()?.getItem(FORCE_3D_KEY) === '1';
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
function enable3D() {
  forced3D = true;
  try { session()?.setItem(FORCE_3D_KEY, '1'); } catch { /* privaatrežiim — kehtib kuni lehe sulgemiseni */ }
  listeners.forEach(fn => fn());
}

export type StaticReason = 'unsupported' | 'lite' | 'error';
/** Otsustab, kas vaade näitab 3D-d või staatilist pilti. `fail` kutsutakse, kui 3D laadimine/renderdus ebaõnnestub. */
export function use3D() {
  const forced = useSyncExternalStore(subscribe, () => forced3D);
  const [failed, setFailed] = useState(false);
  const supported = canUseWebGL();
  const reason: StaticReason | null = !supported ? 'unsupported' : failed ? 'error' : prefersLite() && !forced ? 'lite' : null;
  return {show3D: reason === null, reason, canEnable: reason === 'lite', enable: enable3D, fail: () => setFailed(true)};
}
