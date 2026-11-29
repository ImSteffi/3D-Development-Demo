import {lazy, Suspense, useEffect, useRef, useState} from 'react';
import {ArrowRight, Layers} from 'lucide-react';
import {apartments, apartmentTypes, houses, project, SALE_STATUS, type Apartment, type House} from '../data';
import type {PlotViewPreset} from '../three/PlotView';
import {StageChip, StatusChip} from './Chips';
import {ViewSkeleton} from './Hero';
import {Enable3DButton, FallbackImage, ViewBoundary} from './StaticView';
import {fmtArea, roomsLabel, use3D, useInView} from './util';

const PlotView = lazy(() => import('../three/PlotView').then(m => ({default: m.PlotView})));

type CutFloor = 0 | 1 | 2;
const PRESETS: {id: PlotViewPreset; label: string}[] = [
  {id: 'overview', label: 'Ülevaade'},
  {id: 'street', label: 'Tänavalt'},
  {id: 'yard', label: 'Hoov'},
  {id: 'terraces', label: 'Terrassid'},
  {id: 'top', label: 'Ülevalt'},
];
const CUTS: {id: CutFloor; label: string}[] = [
  {id: 0, label: 'Suletud'},
  {id: 1, label: '1. korrus'},
  {id: 2, label: '2. korrus'},
];
/** Läbilõike korrus pärast korteri valimist: suletud jääb suletuks, muidu korrus, kus korteril on ruume. */
const cutFor = (a: Apartment, cut: CutFloor): CutFloor => (cut === 0 || a.floors.includes(cut) ? cut : a.floors[0]);

type Props = {
  house?: House;
  apartment?: Apartment;
  hoveredId: string | null;
  onHouse: (house?: House) => void;
  onApartment: (apartment: Apartment) => void;
  onHover: (id: string | null) => void;
};

export function PlotSection({house, apartment, hoveredId, onHouse, onApartment, onHover}: Props) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const {show3D, reason, canEnable, enable, fail} = use3D();
  const groups = house ? [house] : houses;
  const free = apartments.filter(a => a.status === 'vaba' && (!house || a.house === house)).length;

  // Kaameravaade: nonce kasvab iga klõpsuga, et sama eelseade rakenduks uuesti ka pärast käsitsi pööramist.
  const [view, setView] = useState<{preset: PlotViewPreset; nonce: number}>({preset: 'overview', nonce: 0});
  // Läbilõige kehtib ainult valitud majale; maja valiku tühistamine sulgeb selle.
  const [cut, setCut] = useState<CutFloor>(0);
  const cutFloor: CutFloor = house ? cut : 0;
  useEffect(() => { if (!house) setCut(0); }, [house]);
  // Korter vahetus mujal (sahtli nooled, tagasi-nupp, jagatud link) — hoia läbilõige korteri korrusel.
  useEffect(() => { if (apartment) setCut(c => cutFor(apartment, c)); }, [apartment]);
  const pick = (a: Apartment) => { setCut(c => cutFor(a, c)); onApartment(a); };

  // Hoia esile tõstetud kaart riba nähtavas osas (riba keritakse ainult horisontaalselt, lehte ei liigutata).
  const strip = useRef<HTMLDivElement>(null);
  const focusId = hoveredId ?? apartment?.id;
  useEffect(() => {
    const box = strip.current;
    const card = focusId ? box?.querySelector<HTMLElement>(`[data-apt="${focusId}"]`) : null;
    if (!box || !card) return;
    const left = card.offsetLeft - box.offsetLeft, right = left + card.offsetWidth;
    if (left < box.scrollLeft) box.scrollLeft = left;
    else if (right > box.scrollLeft + box.clientWidth) box.scrollLeft = right - box.clientWidth;
  }, [focusId, house]);

  const hover = (a: Apartment) => ({
    onMouseEnter: () => onHover(a.id), onMouseLeave: () => onHover(null),
    onFocus: () => onHover(a.id), onBlur: () => onHover(null),
  });
  const note = !show3D
    ? (reason === 'lite' ? 'Kerge vaade: 3D on välja lülitatud — vali kodu nimekirjast' : '3D-vaade pole selles seadmes saadaval — vali kodu nimekirjast')
    : house
      ? 'Klõpsa korteril või kaardil · läbilõige avab korruse plaani'
      : 'Eelprojekti mudel · lohista pööramiseks, klõpsa majal, vaheta vaadet ülal';

  return (
    <section id="majad" className="section plot" aria-labelledby="plot-title">
      <div className="section__head">
        <p className="eyebrow">Esimene krunt · {project.plot}</p>
        <h2 id="plot-title">Kolm maja, kaheksateist kodu</h2>
        <p className="section__lede">
          Vali mudelilt või nimekirjast maja ja korter. Igal kodul on oma välisuks, lõunapoolne elutuba
          ja terrass — trepikodasid siin ei ole.
        </p>
      </div>
      <div className="plot__grid">
        <div className={`plot__stage view-frame${show3D ? '' : ' is-static'}${house ? ' has-house' : ''}`} ref={ref} data-view={view.preset} data-view-nonce={view.nonce} data-cut={cutFloor}>
          {show3D ? (
            <ViewBoundary onFail={fail}>
              <Suspense fallback={<ViewSkeleton label="Laadin majade 3D-mudelit…" />}>
                <PlotView
                  className="view-fill"
                  houseId={house?.id}
                  apartmentId={apartment?.id}
                  hoveredId={hoveredId}
                  onSelectHouse={id => onHouse(houses.find(h => h.id === id))}
                  onSelectApartment={id => { const a = apartments.find(x => x.id === id); if (a) pick(a); }}
                  onHoverApartment={onHover}
                  view={view.preset}
                  viewNonce={view.nonce}
                  cutFloor={cutFloor}
                  active={inView}
                />
              </Suspense>
            </ViewBoundary>
          ) : (
            <div className="view-fallback">
              <FallbackImage
                src="/fallback/plot.webp"
                alt="Päeva tee 5, 6 ja 8 krunt mudelil: kolm puitfassaadiga kahekorruselist maja, abihooned, hoov ja tänav."
              />
            </div>
          )}
          <div className="stage-ui">
            {show3D && (
              <div className="stage-ui__presets seg" role="group" aria-label="Kaameravaade">
                {PRESETS.map(p => (
                  <button type="button" key={p.id} aria-pressed={view.preset === p.id} onClick={() => setView(v => ({preset: p.id, nonce: v.nonce + 1}))}>
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            {show3D && (house ? (
              <div className="stage-ui__cut seg" role="group" aria-label={`Läbilõige — ${house.address}`}>
                <span className="seg__label" aria-hidden="true"><Layers size={14} /> Läbilõige</span>
                {CUTS.map(c => (
                  <button type="button" key={c.id} aria-pressed={cutFloor === c.id} onClick={() => setCut(c.id)}>{c.label}</button>
                ))}
              </div>
            ) : (
              <p className="stage-ui__cut stage-hint"><Layers size={14} aria-hidden="true" /> Vali maja, et avada korruse läbilõige</p>
            ))}
            {canEnable && <Enable3DButton className="stage-ui__cut" onClick={enable} />}
            {house && (
              <div className="stage-ui__cards apt-strip" role="group" aria-label={`${house.address} — korterid mudeli kohal`} ref={strip}>
                {apartments.filter(a => a.house === house).map(a => {
                  const dim = cutFloor !== 0 && !a.floors.includes(cutFloor);
                  const cls = `apt-card${hoveredId === a.id ? ' is-hovered' : ''}${apartment?.id === a.id ? ' is-selected' : ''}${dim ? ' is-dim' : ''}`;
                  return (
                    <button
                      type="button" key={a.id} data-apt={a.id} className={cls} onClick={() => pick(a)} {...hover(a)}
                      aria-label={`Korter ${a.nr}: ${roomsLabel(a)}, ${fmtArea(a.area)} m², ${apartmentTypes[a.type].levels}, ${SALE_STATUS[a.status].label}${dim ? ' — teisel korrusel kui avatud läbilõige' : ''}`}
                    >
                      <span className="apt-card__top">
                        <span className="apt-card__nr">{a.nr}</span>
                        <i className="dot" style={{background: SALE_STATUS[a.status].color}} title={SALE_STATUS[a.status].label} />
                      </span>
                      <span className="apt-card__main">{roomsLabel(a)} · {fmtArea(a.area)} m²</span>
                      <span className="apt-card__sub">{apartmentTypes[a.type].levels}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="stage-ui__note view-note">{note}</p>
          </div>
        </div>
        <div className="plot__panel">
          <div className="house-cards" role="group" aria-label="Vali maja">
            {houses.map(h => (
              <button type="button" key={h.id} className="house-card" aria-pressed={house === h} onClick={() => onHouse(house === h ? undefined : h)}>
                <span className="house-card__swatch" style={{background: `linear-gradient(135deg, ${h.tone.cladding} 0 62%, ${h.tone.claddingDark} 62%)`}} aria-hidden="true" />
                <span className="house-card__address">{h.address}</span>
                <span className="house-card__tone">{h.tone.label}</span>
                <span className="house-card__meta"><StageChip stage={h.stage} /><span>6 kodu</span></span>
              </button>
            ))}
          </div>
          <div id="korterid" className="apt-list">
            <div className="apt-list__head">
              <h3>{house ? `${house.address} — korterid` : 'Kõik korterid'}</h3>
              <p>{free} vaba{house && <> · <button type="button" className="link" onClick={() => onHouse(undefined)}>näita kõiki maju</button></>}</p>
            </div>
            {groups.map(h => (
              <div key={h.id} className="apt-group">
                {!house && <h4><span className="dot" style={{background: h.tone.cladding}} aria-hidden="true" />{h.address}</h4>}
                <ul>
                  {apartments.filter(a => a.house === h).map(a => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className={`apt-row${hoveredId === a.id ? ' is-hovered' : ''}${apartment?.id === a.id ? ' is-selected' : ''}`}
                        onClick={() => pick(a)} {...hover(a)}
                        aria-label={`${a.label}: ${apartmentTypes[a.type].title}, ${fmtArea(a.area)} m², ${SALE_STATUS[a.status].label}`}
                      >
                        <span className="apt-row__nr">{a.nr}</span>
                        <span className="apt-row__main">
                          <span className="apt-row__title">{apartmentTypes[a.type].title}</span>
                          <span className="apt-row__sub">{roomsLabel(a)} · {fmtArea(a.area)} m²</span>
                        </span>
                        <StatusChip status={a.status} />
                        <ArrowRight className="apt-row__arrow" size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
