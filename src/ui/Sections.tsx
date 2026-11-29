import {ArrowRight} from 'lucide-react';
import {DATA_IS_DEMO, houses, materials, project, STAGES, type Stage} from '../data';

export function Facts() {
  return (
    <section id="faktid" className="section facts" aria-labelledby="facts-title">
      <div className="section__head">
        <p className="eyebrow">Asukoht ja faktid</p>
        <h2 id="facts-title">Läbimõeldud kodud Raadil</h2>
        <p className="section__lede">
          {project.plot} asub aadressil {project.location}, {new Intl.NumberFormat('et-EE').format(project.plotArea)} m²
          suurusel krundil. Majad on projekteerinud {project.architect}.
        </p>
      </div>
      <dl className="fact-grid">
        {project.facts.map(f => (
          <div key={f.label} className="fact">
            <dd className="fact__value">{f.value}</dd>
            <dt className="fact__label">{f.label}</dt>
            <dd className="fact__note">{f.note}</dd>
          </div>
        ))}
      </dl>
      <ul className="feature-grid">
        {project.features.map((f, i) => (
          <li key={f.title} className="feature">
            <span className="feature__nr" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </li>
        ))}
      </ul>
      <div className="tones" aria-labelledby="tones-title">
        <div className="tones__copy">
          <h3 id="tones-title">Kolm fassaaditooni</h3>
          <p>Peensaetud vertikaallaudis, must katusekivi ja grafiithallid detailid seovad majad tervikuks — toon annab igale majale oma näo.</p>
        </div>
        <ul className="tones__strip">
          {houses.map(h => (
            <li key={h.id}>
              <span className="tones__swatch" style={{background: `repeating-linear-gradient(90deg, ${h.tone.cladding} 0 13px, ${h.tone.claddingDark} 13px 14px)`}} aria-hidden="true">
                <i style={{background: materials.roof}} />
              </span>
              <strong>{h.tone.label}</strong>
              <span>{h.address}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STAGE_TEXT: Record<Stage, string> = {
  planeeritud: 'Krunt ja hoonestusala on detailplaneeringus paigas. Mudelil näitab hoone mahtu lihtne hall kuju.',
  projekteerimisel: 'Arhitekt joonistab maja. Mudelisse jõuavad fassaadid, korterid, plaanid ja pindalad.',
  ehituses: 'Ehitus käib. Kodud on müügis ning staatused ja hinnad uuenevad jooksvalt.',
  valmis: 'Maja on valmis ja elanikud sees. Mudel jääb linnaosa ajalooks ja järgmiste etappide taustaks.',
};

export function Growth() {
  return (
    <section id="arendus" className="growth" aria-labelledby="growth-title">
      <div className="growth__inner">
        <div className="section__head">
          <p className="eyebrow">Kümme aastat, üks mudel</p>
          <h2 id="growth-title">Kasvab koos arendusega</h2>
          <p className="section__lede">
            Linnaosa mudel ei ole ühekordne pilt. Iga hoone liigub selles etapist etappi ja iga uus maja
            lisandub kohe, kui selle projekt valmib — nii näeb ostja alati, mis on olemas, mis on töös ja
            mis tuleb järgmisena.
          </p>
        </div>
        <ol className="steps">
          {STAGES.map((s, i) => (
            <li key={s.id} className="step">
              <span className="step__marker"><i style={{background: s.color}} aria-hidden="true" />{i < STAGES.length - 1 && <ArrowRight size={16} aria-hidden="true" />}</span>
              <span className="step__nr">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.label}</h3>
              <p>{STAGE_TEXT[s.id]}</p>
            </li>
          ))}
        </ol>
        <p className="growth__now">
          <strong>Täna:</strong> {project.plot} on etapis „Projekteerimisel“ — esimesed kolm maja ja 18 kodu on mudelis korteri täpsusega.
        </p>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <p className="site-footer__mark">{project.name}</p>
        <p className="site-footer__credits">Arendaja {project.developer} · Arhitekt {project.architect} · 3D-lahendus Thymos OÜ</p>
        {DATA_IS_DEMO && (
          <p className="site-footer__disclaimer">
            <strong>Tähelepanu.</strong> Korterite müügistaatused sellel lehel on näidisandmed ja hinnad on kinnitamata.
            Visuaalid ja 3D-mudelid põhinevad eelprojektil (v02, 06.11.2026) ning võivad valmivast hoonest erineda.
            Leht ei ole siduv pakkumine.
          </p>
        )}
      </div>
    </footer>
  );
}
