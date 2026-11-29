import {useState, type FormEvent} from 'react';
import {Send} from 'lucide-react';
import {apartments, apartmentTypes, houses, project} from '../data';
import {fmtArea} from './util';

type Props = {email: string; apartmentId: string; onApartmentId: (id: string) => void};

export function Contact({email, apartmentId, onApartmentId}: Props) {
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? '').trim();
    const apt = apartments.find(a => a.id === apartmentId);
    const subject = apt ? `Päring: ${apt.label} (${project.name})` : `Päring: ${project.plot} (${project.name})`;
    const body = [
      apt ? `Korter: ${apt.label} — ${apartmentTypes[apt.type].title}, ${fmtArea(apt.area)} m²` : 'Korter: üldine päring',
      `Nimi: ${get('name')}`,
      `E-post: ${get('email')}`,
      ...(get('phone') ? [`Telefon: ${get('phone')}`] : []),
      '',
      get('message'),
    ].join('\n');
    // Võrgupäringuid ei tehta — avaneb kasutaja e-posti rakendus.
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };
  return (
    <section id="kontakt" className="section contact" aria-labelledby="contact-title">
      <div className="contact__copy">
        <p className="eyebrow">Kontakt</p>
        <h2 id="contact-title">Küsi pakkumist</h2>
        <p className="section__lede">
          Kirjuta, milline kodu sind huvitab — saadame plaanid, hinna ja ajakava kohe, kui need on kinnitatud,
          ning hoiame sind arenduse käiguga kursis.
        </p>
        <p className="contact__direct">Või kirjuta otse: <a href={`mailto:${email}`}>{email}</a></p>
      </div>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="c-name">Nimi</label>
          <input id="c-name" name="name" type="text" autoComplete="name" required />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="c-email">E-post</label>
            <input id="c-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="c-phone">Telefon <span className="optional">(soovi korral)</span></label>
            <input id="c-phone" name="phone" type="tel" autoComplete="tel" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="c-apartment">Korter</label>
          <select id="c-apartment" name="apartment" value={apartmentId} onChange={e => onApartmentId(e.target.value)}>
            <option value="">Üldine päring — aita mul valida</option>
            {houses.map(h => (
              <optgroup key={h.id} label={h.address}>
                {apartments.filter(a => a.house === h).map(a => (
                  <option key={a.id} value={a.id}>{a.label} · {apartmentTypes[a.type].rooms} tuba · {fmtArea(a.area)} m²</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c-message">Sõnum</label>
          <textarea id="c-message" name="message" rows={4} placeholder="Nt soovin teada hinda ja valmimisaega." />
        </div>
        <div className="form__foot">
          <button type="submit" className="btn btn--primary"><Send size={17} aria-hidden="true" /> Koosta e-kiri</button>
          <p className="note" role="status">
            {sent ? 'Avasime sinu e-posti rakenduse — kontrolli kiri üle ja saada ära.' : 'Nupp avab sinu e-posti rakenduses valmis kirja. Andmeid sellel lehel ei salvestata.'}
          </p>
        </div>
      </form>
    </section>
  );
}
