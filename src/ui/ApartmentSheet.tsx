import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Box, X} from 'lucide-react';
import {apartmentTypes, type Apartment, type Room} from '../data';
import {StatusChip} from './Chips';
import {fmtArea, fmtPrice, planSrc, useDialog} from './util';

type Props = {
  apartment: Apartment;
  onClose: () => void;
  onStep: (delta: 1 | -1) => void;
  onTour: () => void;
  onAsk: () => void;
};

const sum = (rooms: Room[]) => rooms.reduce((s, r) => s + r.area, 0);

export function ApartmentSheet({apartment: a, onClose, onStep, onTour, onAsk}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useDialog(ref, onClose);
  const type = apartmentTypes[a.type];
  const [floor, setFloor] = useState<1 | 2>(a.floors[0]);
  useEffect(() => { setFloor(a.floors[0]); bodyRef.current?.scrollTo(0, 0); }, [a.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const planFloor = a.floors.includes(floor) ? floor : a.floors[0];

  return (
    <div className="sheet-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1}>
        <div className="sheet__bar">
          <div className="sheet__steps">
            <button type="button" className="icon-btn" onClick={() => onStep(-1)} aria-label="Eelmine korter"><ArrowLeft size={18} aria-hidden="true" /></button>
            <button type="button" className="icon-btn" onClick={() => onStep(1)} aria-label="Järgmine korter"><ArrowRight size={18} aria-hidden="true" /></button>
            <span className="sheet__crumb">{a.house.address} · korter {a.nr}/6</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Sulge korteri vaade" data-autofocus><X size={20} aria-hidden="true" /></button>
        </div>

        <div className="sheet__body" ref={bodyRef}>
          <header className="sheet__head">
            <p className="eyebrow"><span className="dot" style={{background: a.house.tone.cladding}} aria-hidden="true" />{a.house.tone.label}</p>
            <h2 id="sheet-title">{a.label}</h2>
            <p className="sheet__type">{type.title}</p>
            <p className="sheet__summary">{type.summary}</p>
          </header>

          <dl className="keys">
            <div><dt>Tube</dt><dd>{type.rooms}</dd></div>
            <div><dt>Suletud netopind</dt><dd>{fmtArea(a.area)} <small>m²</small></dd></div>
            <div><dt>Korrus</dt><dd className="keys__text">{type.levels}</dd></div>
            <div><dt>Staatus</dt><dd className="keys__text"><StatusChip status={a.status} /></dd></div>
          </dl>

          <div className="sheet__price">
            <div>
              <span className="sheet__price-label">Hind</span>
              <strong>{fmtPrice(a.price)}</strong>
            </div>
            <div className="sheet__cta">
              <button type="button" className="btn btn--primary" onClick={onAsk}>Küsi pakkumist</button>
              <button type="button" className="btn btn--ghost" onClick={onTour}><Box size={18} aria-hidden="true" /> Ava 3D-tuur</button>
            </div>
            <p className="note">Näidistuur — selle korteri sisustatud tuur valmib projekti käigus.</p>
          </div>

          <ul className="highlights">
            {type.highlights.map(h => <li key={h}>{h}</li>)}
          </ul>

          <section className="sheet__section" aria-labelledby="plan-title">
            <div className="sheet__section-head">
              <h3 id="plan-title">Põhiplaan</h3>
              {a.floors.length > 1 && (
                <div className="segmented" role="group" aria-label="Vali korrus">
                  {a.floors.map(f => <button type="button" key={f} aria-pressed={planFloor === f} onClick={() => setFloor(f)}>{f}. korrus</button>)}
                </div>
              )}
            </div>
            <figure className="plan">
              <a href={planSrc(a.nr, planFloor)} target="_blank" rel="noreferrer" aria-label="Ava põhiplaan suurelt uuel vahelehel">
                <img key={`${a.nr}-${planFloor}`} src={planSrc(a.nr, planFloor)} loading="lazy" decoding="async"
                  alt={`Korteri ${a.nr} põhiplaan, ${planFloor}. korrus: ${a.rooms.filter(r => r.floor === planFloor).map(r => r.name.toLowerCase()).join(', ')}`} />
              </a>
              <figcaption>
                <span>Põhi ↑ · {planFloor}. korrus · väljavõte arhitekti joonisest (eelprojekt v02)</span>
                <span>Sisustus on illustratiivne. Plaanil on näha ka naaberkorteri seinu.</span>
              </figcaption>
            </figure>
          </section>

          <section className="sheet__section" aria-labelledby="rooms-title">
            <div className="sheet__section-head"><h3 id="rooms-title">Ruumid</h3></div>
            <table className="rooms">
              <thead><tr><th scope="col">Nr</th><th scope="col">Ruum</th><th scope="col" className="num">Pind</th></tr></thead>
              {a.floors.map(f => {
                const rooms = a.rooms.filter(r => r.floor === f);
                return (
                  <tbody key={f}>
                    {a.floors.length > 1 && <tr className="rooms__floor"><th colSpan={2} scope="rowgroup">{f}. korrus</th><td className="num">{fmtArea(sum(rooms))} m²</td></tr>}
                    {rooms.map(r => <tr key={r.nr}><td>{r.nr}</td><td>{r.name}</td><td className="num">{fmtArea(r.area)} m²</td></tr>)}
                  </tbody>
                );
              })}
              <tfoot><tr><th colSpan={2} scope="row">Suletud netopind kokku</th><td className="num">{fmtArea(a.area)} m²</td></tr></tfoot>
            </table>
            <p className="note">Pindalad eelprojekti ruumide eksplikatsioonist; terrass ja panipaik ei sisaldu netopinnas.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
