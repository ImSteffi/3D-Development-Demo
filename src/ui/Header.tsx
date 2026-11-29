import {useEffect, useState} from 'react';
import {Menu, X} from 'lucide-react';
import {project} from '../data';
import {scrollToId} from './util';

const NAV = [
  ['linnaosa', 'Linnaosa'], ['majad', 'Majad'], ['korterid', 'Korterid'], ['faktid', 'Faktid'], ['kontakt', 'Kontakt'],
] as const;

export function Header({onContact}: {onContact: () => void}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); setOpen(false); scrollToId(id); };
  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <a className="skip" href="#majad" onClick={go('majad')}>Liigu majade juurde</a>
      <div className="site-header__bar">
        <a className="wordmark" href="#linnaosa" onClick={go('linnaosa')} aria-label={`${project.name} — lehe algusesse`}>
          <span className="wordmark__name">{project.name}</span>
          <span className="wordmark__sub">{project.developer} arendus</span>
        </a>
        <nav id="site-nav" className="site-nav" aria-label="Peamenüü">
          {NAV.map(([id, label]) => <a key={id} href={`#${id}`} onClick={go(id)}>{label}</a>)}
        </nav>
        <button type="button" className="btn btn--primary btn--small" onClick={() => { setOpen(false); onContact(); }}>Küsi pakkumist</button>
        <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="site-nav" aria-label={open ? 'Sulge menüü' : 'Ava menüü'} onClick={() => setOpen(o => !o)}>
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
