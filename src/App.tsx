import {useCallback, useEffect, useRef, useState} from 'react';
import {apartments, readRoute, writeRoute, type Apartment, type House} from './data';
import {ApartmentSheet} from './ui/ApartmentSheet';
import {Contact} from './ui/Contact';
import {Header} from './ui/Header';
import {Hero} from './ui/Hero';
import {PlotSection} from './ui/PlotSection';
import {Facts, Footer, Growth} from './ui/Sections';
import {TourModal} from './ui/TourModal';
import {scrollToId} from './ui/util';

// KOHATÄIDE — asenda SSC OÜ müügikontaktiga enne avaldamist.
export const CONTACT_EMAIL = 'info@example.ee';

type Selection = {house?: House; apartment?: Apartment};

export function App() {
  const [sel, setSel] = useState<Selection>(() => readRoute(location.search));
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tour, setTour] = useState(false);
  const [contactApartment, setContactApartment] = useState('');

  // Valik ↔ URL (?maja=…&korter=…); tagasi/edasi nupud taastavad valiku.
  const current = useRef(sel);
  current.current = sel;
  const select = useCallback((next: Selection) => {
    const prev = current.current;
    if (prev.house === next.house && prev.apartment === next.apartment) return;
    history.pushState(null, '', writeRoute(next.house, next.apartment));
    setSel(next);
  }, []);
  useEffect(() => {
    const onPop = () => { setSel(readRoute(location.search)); setTour(false); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // Jagatud link avab kohe õige maja.
  useEffect(() => {
    if (readRoute(location.search).house) document.getElementById('majad')?.scrollIntoView();
  }, []);

  const openPlot = useCallback(() => scrollToId('majad'), []);
  const openContact = useCallback((apartment?: Apartment) => {
    if (apartment) setContactApartment(apartment.id);
    setTour(false);
    select({house: apartment?.house ?? sel.house});
    // Oota, kuni dialoog on sulgunud ja fookuse taastanud.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      scrollToId('kontakt');
      document.getElementById('c-name')?.focus({preventScroll: true});
    }));
  }, [select, sel.house]);
  const step = useCallback((delta: 1 | -1) => {
    if (!sel.apartment) return;
    const i = apartments.indexOf(sel.apartment);
    const next = apartments[(i + delta + apartments.length) % apartments.length];
    select({house: next.house, apartment: next});
  }, [sel.apartment, select]);

  return (
    <>
      <Header onContact={() => openContact()} />
      <main>
        <Hero onOpenPlot={openPlot} />
        <PlotSection
          house={sel.house}
          apartment={sel.apartment}
          hoveredId={hoveredId}
          onHouse={house => select({house})}
          onApartment={apartment => select({house: apartment.house, apartment})}
          onHover={setHoveredId}
        />
        <Facts />
        <Growth />
        <Contact email={CONTACT_EMAIL} apartmentId={contactApartment} onApartmentId={setContactApartment} />
      </main>
      <Footer />
      {sel.apartment && (
        <ApartmentSheet
          apartment={sel.apartment}
          onClose={() => select({house: sel.house})}
          onStep={step}
          onTour={() => setTour(true)}
          onAsk={() => openContact(sel.apartment)}
        />
      )}
      {tour && <TourModal apartment={sel.apartment} onClose={() => setTour(false)} />}
    </>
  );
}
