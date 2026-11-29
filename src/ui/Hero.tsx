import {lazy, Suspense} from 'react';
import {ArrowDown, Move3d} from 'lucide-react';
import {project} from '../data';
import {StageLegend} from './Chips';
import {Enable3DButton, FallbackImage, ViewBoundary} from './StaticView';
import {use3D, useInView} from './util';

const DistrictView = lazy(() => import('../three/DistrictView').then(m => ({default: m.DistrictView})));

export function ViewSkeleton({label}: {label: string}) {
  return <div className="view-skeleton" role="status"><span>{label}</span></div>;
}

export function Hero({onOpenPlot}: {onOpenPlot: () => void}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const {show3D, reason, canEnable, enable, fail} = use3D();
  return (
    <section id="linnaosa" className="hero" aria-labelledby="hero-title">
      <div className="hero__stage view-frame" ref={ref}>
        {show3D ? (
          <ViewBoundary onFail={fail}>
            <Suspense fallback={<ViewSkeleton label="Laadin linnaosa 3D-mudelit…" />}>
              <DistrictView className="view-fill" onOpenPlot={onOpenPlot} active={inView} />
            </Suspense>
          </ViewBoundary>
        ) : (
          <>
            {/* Kogu pilt käitub nagu krundi nupp mudelil. */}
            <a className="view-fallback view-fallback--link" href="#majad" onClick={e => { e.preventDefault(); onOpenPlot(); }}>
              <FallbackImage
                eager src="/fallback/district.webp"
                alt="Uus-Raadi linnaosa õhuvaade mudelilt: tänavad, krundid ja hooned, Päeva tee 5, 6 ja 8 krunt esile tõstetud."
              />
              <span className="sr-only">Vaata Päeva tee kodusid</span>
            </a>
            <div className="view-aside">
              <p className="view-pill">
                {reason === 'lite' ? 'Kerge vaade: linnaosa pildina.' : '3D-vaade pole selles seadmes saadaval.'} Klõps pildil avab Päeva tee kodud.
              </p>
              {canEnable && <Enable3DButton onClick={enable} />}
            </div>
          </>
        )}
      </div>
      <div className="hero__overlay">
        <div className="hero__copy">
          <p className="eyebrow">{project.location} · {project.developer}</p>
          <h1 id="hero-title">Uus linnaosa Raadil. <em>Esimesed kodud Päeva teel.</em></h1>
          <p className="lede">
            Uus-Raadi kasvab kümne aasta jooksul terviklikuks linnaosaks. Selle esimene samm on kolm
            puitfassaadiga maja ja 18 oma sissepääsuga kodu aadressil {project.plot} — vaata neid mudelil
            juba täna.
          </p>
          <div className="hero__actions">
            <button type="button" className="btn btn--primary" onClick={onOpenPlot}>
              Vaata Päeva tee kodusid <ArrowDown size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="hero__meta">
          <dl className="stats">
            {project.districtStats.map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
          <div className="hero__legend">
            <StageLegend />
            {show3D && (
              <p className="hint"><Move3d size={16} aria-hidden="true" />
                <span>Lohista pööramiseks. Suumi: Ctrl/⌘ + kerimine või kahe sõrmega. Esiletõstetud krunt avab majad.</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
