import {useRef} from 'react';
import {X} from 'lucide-react';
import {TOUR_URL, type Apartment} from '../data';
import {useDialog} from './util';

/** 3D-tuuri dialoog. Iframe tekib alles avamisel; paketi faile ei muudeta. */
export function TourModal({apartment, onClose}: {apartment?: Apartment; onClose: () => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useDialog(ref, onClose);
  const onLoad = () => {
    const el = frame.current;
    if (!el) return;
    // Fookus vaaturisse, et klaviatuuriga liikumine töötaks kohe. Vaatur kasutab Esc-klahvi ise
    // (kõndimisrežiimist väljumine), seega dialoogi sulgeb Esc siis, kui fookus on päises.
    el.focus();
    try { el.contentWindow?.focus(); } catch { /* teise päritoluga tuur */ }
  };
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1}>
        <div className="modal__head">
          <div>
            <h2 id="tour-title">3D-tuur{apartment ? ` · ${apartment.label}` : ''}</h2>
            <p className="note note--flag">Näidistuur — selle korteri sisustatud tuur valmib projekti käigus.</p>
          </div>
          <button type="button" className="icon-btn icon-btn--light" onClick={onClose} aria-label="Sulge 3D-tuur" data-autofocus><X size={20} aria-hidden="true" /></button>
        </div>
        <iframe ref={frame} className="modal__frame" src={TOUR_URL} title="Korteri 3D-virtuaaltuur (näidis)" loading="lazy"
          allow="fullscreen; xr-spatial-tracking" allowFullScreen tabIndex={0} onLoad={onLoad} />
      </div>
    </div>
  );
}
