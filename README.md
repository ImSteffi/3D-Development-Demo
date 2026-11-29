# Uus-Raadi · Päeva tee 5, 6 ja 8

SSC OÜ Uus-Raadi arenduse (Raadi alev, Tartu vald) ostjale suunatud maandumisleht: kogu linnaosa 3D-ülevaade → krunt ja kolm maja 3D-s → korteri andmed, põhiplaan ja 3D-tuur. React 19, TypeScript, Vite ja Three.js (react-three-fiber). Esimene versioon „kasvavast“ linnaosamudelist, kus iga hoone liigub etapist etappi (planeeritud → projekteerimisel → ehituses → valmis).

Lähteandmed: Kolm Koma Arhitektid eelprojekt A26-09 v02 (06.11.2026). **Müügistaatused on näidisandmed ja hinnad kinnitamata** (`DATA_IS_DEMO` failis `src/data.ts`); leht kuvab selle kohta jaluses hoiatuse.

## Käivitamine

Veebilehe käivitamiseks piisab ühest käsust:

```sh
npm run dev
```

Ava terminalis näidatud aadress. Eraldi tuuriserverit, käivitusfaili ega käsitsi failide kopeerimist pole vaja. Sama käsk töötab Linuxis/WSL-is ja Windowsi PowerShellis, ka selle projekti WSL-võrgukaustas. Windowsi cmd võib kuvada UNC-töökataloogi hoiatuse; käivitaja lahendab selle automaatselt ajutise kettatähega.

Windowsi ja WSL-i vahel vahetamisel kontrollib käivitaja Rollupi ja esbuildi platvormipakette ning paigaldab vajadusel õige versiooni automaatselt. Selleks on esimesel käivitusel vaja internetiühendust. Kogu node_modules kausta ega lukufaili kustutama ei pea.

Vajalik Node.js 20.19+ või 22.12+. Uues arvutis paigalda sõltuvused esmalt `npm install` abil.

Kontrollid ja tootmisbuild:

```sh
npm test
npm run build
```

## Lehe ülesehitus

Üks keritav leht, ankrud: `#linnaosa` (hero + linnaosa 3D), `#majad` (krundi 3D + majade valik), `#korterid` (korterite nimekiri), `#faktid`, `#arendus` („Kasvab koos arendusega“), `#kontakt`.

- `src/App.tsx` — valiku olek (maja, korter, hõljutus, tuur, kontaktivormi korter) ja URL-i sünkroonimine. Siin on ka `CONTACT_EMAIL` (praegu kohatäide `info@example.ee` — asenda enne avaldamist).
- `src/ui/` — päis, hero, majade sektsioon (vaadete, läbilõike ja korterikaartide juhtnupud), staatiline varuvaade (`StaticView`), korteri sahtel (`ApartmentSheet`), tuuri dialoog (`TourModal`), faktid/etapid/jalus (`Sections`), kontaktivorm, abifunktsioonid (`util.ts`: fookuslõks, IntersectionObserver, vormindus).
- `src/three/DistrictView.tsx`, `src/three/PlotView.tsx` — 3D-vaated; laetakse `React.lazy` abil ja peatatakse, kui need on ekraanilt väljas (`active`).
- `src/data.ts` — kesksed andmed: projekt, majad, 18 korterit, tüübid, etapid ja staatused.
- `public/plans/krt-<nr>-k<korrus>.webp` — korterite põhiplaanid, väljavõtted arhitekti joonistest AR-5-01/02 (mõõtjooned eemaldatud; näha on ka naaberkorterite seinu).

### Krundi vaated, läbilõige ja korterikaardid

- Krundi 3D-raami vasakus ülanurgas on eelseatud kaameravaated: **Ülevaade · Tänavalt · Hoov · Terrassid · Ülevalt**. Iga klõps (ka juba valitud vaatel) lennutab kaamera uuesti kohale — `PlotSection` annab `PlotView`-le `view` ja iga klõpsuga kasvava `viewNonce`.
- Kui maja on valitud, ilmub lüliti **Läbilõige: Suletud / 1. korrus / 2. korrus** (`cutFloor` 0/1/2) — valitud maja katus (ja 1. korruse puhul ka 2. korrus) eemaldatakse ning näha on korruse plaan. Maja valiku tühistamine sulgeb läbilõike. Kui läbilõige on avatud ja valitakse korter, mille ruumid on teisel korrusel, vahetub korrus automaatselt. Läbilõike olekut URL-i ei salvestata.
- Valitud maja kuus korterit on kaartidena mudeli ülaservas; hõljutus ja klõps on mudeli ning parempoolse nimekirjaga seotud. Läbilõikes on teise korruse korterid tuhmimad, kuid klõpsatavad. Kitsal ekraanil keritakse kaardiriba horisontaalselt; läbilõike lüliti liigub raami alaserva.

### Staatiline varuvaade (`?lite=1`)

Kui brauser ei suuda WebGL-i käivitada, kui 3D-tüki laadimine või renderdus ebaõnnestub (veapüüdja `ViewBoundary`) või kui on valitud kerge vaade, näitavad hero ja majade sektsioon 3D asemel pilti ning 3D-koodi ei laeta. Kerge vaade lülitub sisse brauseri andmesäästurežiimiga (`navigator.connection.saveData`) või aadressiga `/?lite=1`; nupp **„Lülita 3D sisse“** toob 3D selle brauseriseansi lõpuni tagasi. Hero pilt käitub nagu krundi nupp (kerib majade juurde); majade sektsioonis jäävad tööle korterikaardid ja nimekirjad. Loogika: `canUseWebGL()`, `prefersLite()` ja `use3D()` failis `src/ui/util.ts`, pildid `src/ui/StaticView.tsx`.

#### Varupildid

Pildid tehakse valmis 3D-vaadetest ekraanitõmmisena ja salvestatakse kausta `public/fallback/` (vt ka sealset `README.txt`):

| Fail | Mõõdud | Sisu |
| --- | --- | --- |
| `public/fallback/district.webp` | 1600 × 1000 px | Linnaosa 3D-vaate algkaader, Päeva tee krunt esile tõstetud (paremas pooles — vasakut katab lauaarvutis tekst) |
| `public/fallback/plot.webp` | 1600 × 1000 px | Krundi vaade „Ülevaade“: kolm maja, ükski valimata |

1. Käivita `npm run dev` ja ava leht 1600 × 1000 px aknas (nt Chrome DevTools → Device toolbar, DPR 1).
2. Tee tõmmis ainult 3D-raamist (DevTools: paremklõps elemendil `.hero__stage` / `.plot__stage` → *Capture node screenshot*); enne peida lehe nupud ja sildid, mis pildile ei kuulu (`.hero__overlay`, `.stage-ui`, suuminupud).
3. Teisenda WebP-ks (kvaliteet ~80, alla 250 kB), nt `cwebp -q 80 -resize 1600 1000 tõmmis.png -o public/fallback/plot.webp`.
4. Kontrolli tulemust aadressil `/?lite=1`. Kuni failid puuduvad, on pildi asemel paberitooni ruudustik ja leht töötab edasi.

Mudeli muutumisel tuleb pildid uuesti teha.

Valik salvestatakse URL-i: `/?maja=paeva-tee-5&korter=3`. Brauseri tagasi/edasi nupud taastavad valiku; jagatud link avab kohe õige korteri. Kontaktivorm ei tee võrgupäringuid — see koostab `mailto:` lingi.

Mobiilil töötavad kõik sammud ka ilma 3D-ta (nupud ja nimekirjad). Korteri sahtel ja tuuri dialoog on fookuslõksuga, sulguvad Escape-klahviga ja taastavad fookuse. `prefers-reduced-motion` lülitab animatsioonid ja sujuva kerimise välja. Kirjad (Fraunces, Instrument Sans) tulevad Google Fontsist; selle puudumisel kasutatakse süsteemikirju.

## 3D-vieweri ühendus

Ühendus järgib paketi `3D-viewer/3D-viewer/README.html` juhendit:

- Kogu `3D-viewer/3D-viewer/viewer/` kaust kopeeritakse käivitamisel ja buildimisel muutmata kujul asukohta `public/3d/viewer/`.
- Veebilehe iframe viitab aadressile `/3d/viewer/index.html` (`TOUR_URL` failis `src/data.ts`), kasutab `loading="lazy"` ning lubab `fullscreen; xr-spatial-tracking`.
- Raami mõõdud ja dialoog määratakse ainult veebilehe CSS-is. Iframe tekib alles „Ava 3D-tuur“ nupu vajutamisel ning veebileht suunab fookuse laadimise järel vaaturi aknasse. Vaatur kasutab Escape-klahvi ise (kõndimisrežiimist väljumine), seega sulgeb Escape dialoogi siis, kui fookus on dialoogi päises; sulgemisnupp on alati nähtav.
- Ühtegi paketi faili, seadistust, algkaamerat, teksti ega JavaScripti ei muudeta.
- Tootmisväljundis on sama muutmata kaust asukohas `dist/3d/viewer/`.

Praegune tuur on **näidis teisest korterist** — leht ütleb seda nupu juures ja dialoogi päises. Kui korterite päris tuurid valmivad, tuleb `TOUR_URL` asendada korteripõhise aadressiga.

## Vercel Web Analytics

Veebilehe juurtasandil (`src/main.tsx`) kasutatakse ametlikku `@vercel/analytics/react` komponenti. See lisab külastuste ja lehevaatamiste kogumise veebilehele; vieweri paketti ei muudeta. Kohalikus arenduses kasutab komponent arendusrežiimi.

Verceli projekti Web Analytics peab olema sisse lülitatud. Muudatus hakkab avalikul lehel tööle pärast uut Verceli deploymenti. Külastuste nähtavust tuleb seejärel kontrollida Verceli Analyticsi vaates; kohalik build ei kinnita andmete jõudmist Vercelisse.
