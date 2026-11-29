/* =====================================================================
   Pracownia — „Wyzwanie dnia”: generator zadań projektowych
   Wymaga kolory-nazwy.js (ładuj wcześniej); bez niego używa krótkiej listy.

   API (window.WyzwanieDnia):
     dzis([Date])        → wyzwanie na dany dzień (to samo dla tej samej daty)
     losowe()            → nowe losowe wyzwanie
     generuj(seed)       → wyzwanie z liczby (seed)
     klucz([Date])       → 'RRRR-MM-DD' (czas lokalny)
     historia()          → [{data, seed, tekst, kolor, dzienne, zrobione}]
     oznaczZrobione(w)   → zapisuje wykonanie (localStorage)
     czyZrobione(w)      → true/false
     seria()             → liczba dni z rzędu z wykonanym wyzwaniem
     wstaw(element, {href}) → mała karta „Wyzwanie dnia” do strony startowej

   Wyzwanie: {seed, tekst, zdania:[…], czesci:{ubranie, tkanina, kolor:{nazwa,hex},
              inspiracja, detal, ograniczenie, okazja}}
   Gramatyka: ubrania mają biernik i rodzaj (f/m/n/pl), bo od rodzaju zależy
   końcówka „inspirowaną / inspirowany / inspirowane”. Tkaniny i kolory są
   w dopełniaczu („z aksamitu”, „w kolorze butelkowej zieleni”), inspiracje
   w narzędniku („inspirowaną secesją”), detale w bierniku („Dodaj falbanę”),
   okazje w bierniku po „na” („na pierwszą randkę”).
   ===================================================================== */
(function (g) {
  'use strict';

  // [mianownik, biernik, rodzaj, cechy: d = tylko dzianina, b = dół (bez detali góry), w = okrycie wierzchnie, r = bez rękawów, n = ma własny kołnierz (bez detali dekoltu)]
  const UBRANIA = [
    ['sukienka koktajlowa', 'sukienkę koktajlową', 'f'],
    ['suknia wieczorowa', 'suknię wieczorową', 'f'],
    ['sukienka maxi', 'sukienkę maxi', 'f'],
    ['sukienka na ramiączkach', 'sukienkę na ramiączkach', 'f', 'r'],
    ['spódnica midi', 'spódnicę midi', 'f', 'b'],
    ['spódnica mini', 'spódnicę mini', 'f', 'b'],
    ['rozkloszowana spódnica', 'rozkloszowaną spódnicę', 'f', 'b'],
    ['spódnica ołówkowa', 'spódnicę ołówkową', 'f', 'b'],
    ['marynarka oversize', 'marynarkę oversize', 'f', 'w'],
    ['kurtka bomberka', 'kurtkę bomberkę', 'f', 'w'],
    ['koszula', 'koszulę', 'f'],
    ['bluzka', 'bluzkę', 'f'],
    ['kamizelka', 'kamizelkę', 'f', 'r'],
    ['peleryna', 'pelerynę', 'f', 'wr'],
    ['płaszcz', 'płaszcz', 'm', 'w'],
    ['trencz', 'trencz', 'm', 'w'],
    ['żakiet', 'żakiet', 'm', 'w'],
    ['kombinezon', 'kombinezon', 'm'],
    ['gorset', 'gorset', 'm', 'r'],
    ['top', 'top', 'm'],
    ['garnitur damski', 'garnitur damski', 'm'],
    ['komplet dwuczęściowy', 'komplet dwuczęściowy', 'm'],
    ['golf', 'golf', 'm', 'dn'],
    ['sweter', 'sweter', 'm', 'd'],
    ['kardigan', 'kardigan', 'm', 'dw'],
    ['kimono', 'kimono', 'n'],
    ['bolerko', 'bolerko', 'n'],
    ['szerokie spodnie', 'szerokie spodnie', 'pl', 'b'],
    ['spodnie cygaretki', 'spodnie cygaretki', 'pl', 'b'],
    ['spodnie palazzo', 'spodnie palazzo', 'pl', 'b'],
    ['szorty', 'szorty', 'pl', 'b'],
    ['ogrodniczki', 'ogrodniczki', 'pl', 'br']
  ];
  // [mianownik, dopełniacz, 't' tkanina / 'd' dzianina / 'td' obie]
  const TKANINY = [
    ['jedwab', 'jedwabiu', 't'], ['len', 'lnu', 't'], ['wełna', 'wełny', 'td'], ['aksamit', 'aksamitu', 't'],
    ['tiul', 'tiulu', 't'], ['denim', 'denimu', 't'], ['satyna', 'satyny', 't'], ['organza', 'organzy', 't'],
    ['szyfon', 'szyfonu', 't'], ['tweed', 'tweedu', 't'], ['koronka', 'koronki', 't'], ['sztruks', 'sztruksu', 't'],
    ['popelina', 'popeliny', 't'], ['żakard', 'żakardu', 't'], ['ekoskóra', 'ekoskóry', 't'], ['neopren', 'neoprenu', 't'],
    ['krepa', 'krepy', 't'], ['flanela', 'flaneli', 't'], ['gabardyna', 'gabardyny', 't'], ['bawełna', 'bawełny', 'td'],
    ['kaszmir', 'kaszmiru', 'td'], ['moher', 'moheru', 'd'], ['brokat', 'brokatu', 't'], ['tafta', 'tafty', 't'],
    ['welur', 'weluru', 'td'], ['dzianina prążkowana', 'dzianiny prążkowanej', 'd'], ['wełna merino', 'wełny merino', 'd'],
    ['dzianina ażurowa', 'dzianiny ażurowej', 'd']
  ];
  // [narzędnik — po „inspirowaną …”, krótka etykieta]
  const INSPIRACJE = [
    ['modą lat 20. i art déco', 'lata 20., art déco'],
    ['modą lat 40.', 'lata 40.'],
    ['stylem New Look Diora z 1947 roku', 'New Look, 1947'],
    ['erą kosmiczną lat 60.', 'space age, lata 60.'],
    ['stylem boho lat 70.', 'boho, lata 70.'],
    ['punkiem lat 70.', 'punk, lata 70.'],
    ['power dressingiem lat 80.', 'power dressing, lata 80.'],
    ['minimalizmem lat 90.', 'minimalizm, lata 90.'],
    ['grunge’em lat 90.', 'grunge, lata 90.'],
    ['estetyką Y2K', 'Y2K'],
    ['modą PRL-u', 'PRL'],
    ['epoką wiktoriańską', 'epoka wiktoriańska'],
    ['rokokiem i Wersalem', 'rokoko'],
    ['barokiem', 'barok'],
    ['renesansem', 'renesans'],
    ['starożytną Grecją', 'starożytna Grecja'],
    ['secesją', 'secesja'],
    ['Bauhausem', 'Bauhaus'],
    ['architekturą brutalizmu', 'brutalizm'],
    ['strojem łowickim', 'strój łowicki'],
    ['strojem góralskim', 'strój góralski'],
    ['japońską estetyką wabi-sabi', 'wabi-sabi'],
    ['obrazami Moneta', 'Monet'],
    ['sztuką Fridy Kahlo', 'Frida Kahlo'],
    ['filmami Wesa Andersona', 'Wes Anderson'],
    ['kinem noir', 'film noir'],
    ['estetyką balletcore', 'balletcore'],
    ['estetyką cottagecore', 'cottagecore'],
    ['estetyką dark academia', 'dark academia'],
    ['mundurem marynarskim', 'mundur marynarski'],
    ['odzieżą roboczą', 'odzież robocza'],
    ['paryską bohemą', 'paryska bohema'],
    ['podwodnym światem', 'podwodny świat'],
    ['jesiennym lasem', 'jesienny las'],
    ['neonami nocnego Tokio', 'nocne Tokio']
  ];
  // [biernik — po „Dodaj …”, mianownik do etykiety, cechy: r = rękawy, g = tylko góra, x = nie do okryć wierzchnich, k = drugi kolor, n = dekolt albo kołnierz]
  const DETALE = [
    ['bufiaste rękawy', 'bufiaste rękawy', 'rg'], ['kołnierzyk bebe', 'kołnierzyk bebe', 'gn'], ['falbanę', 'falbana'],
    ['dużą kokardę', 'duża kokarda'], ['wiązanie na karku', 'wiązanie na karku', 'gxn'], ['wysokie rozcięcie', 'wysokie rozcięcie'],
    ['pikowanie', 'pikowanie'], ['kieszenie nakładane', 'kieszenie nakładane'], ['lamówkę w kontrastowym kolorze', 'kontrastowa lamówka', 'k'],
    ['gorsetowe fiszbiny', 'gorsetowe fiszbiny', 'gx'], ['drapowanie', 'drapowanie'], ['frędzle', 'frędzle'], ['haft', 'haft'],
    ['aplikację z koronki', 'aplikacja z koronki'], ['baskinkę', 'baskinka', 'g'], ['kaptur', 'kaptur', 'g'], ['pasek w talii', 'pasek w talii'],
    ['zamek na całej długości', 'zamek na całej długości'], ['zakładki', 'zakładki'], ['marszczenia', 'marszczenia'], ['plisy', 'plisy'],
    ['warstwy tiulu', 'warstwy tiulu'], ['mankiety z falbanką', 'mankiety z falbanką', 'rg'], ['dekolt w łódkę', 'dekolt w łódkę', 'gxn'],
    ['dekolt karo', 'dekolt karo', 'gxn'], ['głębokie wycięcie na plecach', 'wycięcie na plecach', 'gx'], ['stójkę', 'stójka', 'gn'], ['epolety', 'epolety', 'g'],
    ['kieszenie cargo', 'kieszenie cargo'], ['sznurowanie', 'sznurowanie'], ['patki', 'patki'], ['przeszycia w kontrastowym kolorze', 'kontrastowe przeszycia', 'k']
  ];
  // [zdanie, etykieta, wyklucza detale z flagą]
  const OGRANICZENIA = [
    ['Użyj najwyżej trzech kolorów.', 'najwyżej 3 kolory'],
    ['Projekt ma być asymetryczny.', 'asymetria'],
    ['Bez guzików — wymyśl inne zapięcie.', 'bez guzików'],
    ['Cały projekt w jednym kolorze, za to w trzech różnych fakturach.', 'jeden kolor, trzy faktury', 'k'],
    ['Konstrukcja zero waste: same prostokąty i kwadraty.', 'zero waste'],
    ['Na szkic masz tylko 15 minut.', '15 minut'],
    ['Ubranie ma się dać nosić na dwa sposoby.', 'dwa sposoby noszenia'],
    ['Wykorzystaj w projekcie jedną rzecz z lumpeksu.', 'z drugiej ręki'],
    ['Projekt ma mieć linię X.', 'linia X'],
    ['Projekt ma mieć linię A.', 'linia A'],
    ['Narysuj też widok z tyłu.', 'widok z tyłu'],
    ['Same linie proste — żadnych zaokrągleń.', 'tylko linie proste'],
    ['Ma pasować i do pracy, i na wieczór.', 'dzień i wieczór'],
    ['Połącz dwie zupełnie różne tkaniny.', 'dwie różne tkaniny'],
    ['Wszystkie zapięcia mają być widoczne i ozdobne.', 'ozdobne zapięcia'],
    ['Narysuj sylwetkę w ruchu.', 'sylwetka w ruchu'],
    ['Wpleć w projekt kratę.', 'krata'],
    ['Oversize, ale z zaznaczoną talią.', 'oversize z talią'],
    ['Całość ma się zmieścić w jednym metrze tkaniny.', '1 metr tkaniny'],
    ['Dodaj drugi, ciemniejszy odcień tego samego koloru.', 'dwa odcienie']
  ];
  // [biernik po „na …”]
  const OKAZJE = [
    'wesele przyjaciółki', 'pierwszą randkę', 'rozmowę o pracę', 'pokaz dyplomowy', 'festiwal muzyczny', 'wernisaż w galerii',
    'spacer po Paryżu', 'sylwestra', 'galę rozdania nagród', 'piknik nad Wisłą', 'zimowy weekend w Zakopanem', 'koncert w filharmonii',
    'brunch z przyjaciółkami', 'wakacje w Toskanii', 'deszczowy dzień w mieście', 'sesję zdjęciową', 'imieniny babci',
    'wycieczkę do Krakowa', 'targi mody', 'pierwszy dzień praktyk', 'romantyczną kolację', 'ślub cywilny siostry', 'premierę w teatrze'
  ];
  // {je} = go/ją/je (biernik), {o} = nim/niej/nich (miejscownik) — zależnie od rodzaju ubrania
  const ZAKONCZENIA = ['To ma być strój na %.', 'Włożysz {je} na %.', 'Pomyśl o {o} jako o stroju na %.'];
  const JE = { f: 'ją', m: 'go', n: 'je', pl: 'je' }, ONIM = { f: 'niej', m: 'nim', n: 'nim', pl: 'nich' };
  const POCZATKI = ['Zaprojektuj', 'Narysuj', 'Zaprojektuj'];
  const KONCOWKA = { f: 'ą', m: 'y', n: 'e', pl: 'e' };
  // „ze sztruksu”, ale „z szyfonu”, „z satyny”: „ze” przed s, z, ś, ź, ż, sz + spółgłoska
  const SAMOGLOSKI = 'aeiouyąęó';
  const przyimekZ = w => (w.startsWith('sz') ? !SAMOGLOSKI.includes(w[2]) : 'szśźż'.includes(w[0]) && !SAMOGLOSKI.includes(w[1])) ? 'ze' : 'z';

  const ZAPAS_KOLOROW = [
    { nazwa: 'fuksja', dop: 'fuksji', hex: '#D01F7A' }, { nazwa: 'pudrowy róż', dop: 'pudrowego różu', hex: '#E8B4BC' },
    { nazwa: 'butelkowa zieleń', dop: 'butelkowej zieleni', hex: '#0B4F3C' }, { nazwa: 'granat', dop: 'granatu', hex: '#1F2A44' },
    { nazwa: 'camel', dop: 'camel', hex: '#C19A6B' }, { nazwa: 'ecru', dop: 'ecru', hex: '#EDE6D3' }
  ];
  const kolory = () => (g.KoloryNazwy && g.KoloryNazwy.lista) || ZAPAS_KOLOROW;

  // ---- losowanie powtarzalne
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const klucz = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function generuj(seed) {
    seed = seed >>> 0;
    const r = mulberry32(seed), wez = a => a[Math.floor(r() * a.length)];
    const u = wez(UBRANIA), cu = u[3] || '';
    const kol0 = kolory();
    const tk = wez(TKANINY.filter(t => cu.includes('d') ? t[2].includes('d') : true));
    // bez „z lnu w kolorze lnu”, „z denimu w kolorze denimu”
    const kol = wez(kol0.filter(k => !k.nazwa.includes(tk[0]) && !tk[0].includes(k.nazwa)));
    const ins = wez(INSPIRACJE);
    const og = wez(OGRANICZENIA);
    const det = wez(DETALE.filter(d => {
      const cd = d[2] || '';
      if (cd.includes('r') && (cu.includes('r') || cu.includes('b'))) return false;
      if (cd.includes('g') && cu.includes('b')) return false;
      if (cd.includes('x') && cu.includes('w')) return false;
      if (cd.includes('k') && og[2] === 'k') return false;
      if (cd.includes('n') && cu.includes('n')) return false; // golf ma już kołnierz
      if (d[0].includes(tk[0])) return false; // „warstwy tiulu” na tiulu
      if (d[0].includes('koronki') && tk[0] === 'koronka') return false;
      return true;
    }));
    const ok = wez(OKAZJE);
    const pocz = wez(POCZATKI), zak = wez(ZAKONCZENIA);
    const zdania = [
      // skrót z kropką na końcu zdania („lat 60.”) nie dostaje drugiej kropki
      `${pocz} ${u[1]} ${przyimekZ(tk[1])} ${tk[1]} w kolorze ${kol.dop}, inspirowan${KONCOWKA[u[2]]} ${ins[0]}`.replace(/\.?$/, '.'),
      `Dodaj ${det[0]}.`,
      og[0],
      zak.replace('{je}', JE[u[2]]).replace('{o}', ONIM[u[2]]).replace('%', ok)
    ];
    return {
      seed, zdania, tekst: zdania.join(' '),
      czesci: {
        ubranie: u[0], tkanina: tk[0], kolor: { nazwa: kol.nazwa, hex: kol.hex }, inspiracja: ins[1],
        detal: det[1], ograniczenie: og[1], okazja: ok
      }
    };
  }
  const dzis = (d) => Object.assign(generuj(hash('pracownia-wyzwanie-' + klucz(d))), { dzienne: true, data: klucz(d) });
  const losowe = () => Object.assign(generuj((Math.random() * 4294967296) >>> 0), { dzienne: false, data: klucz() });

  // ---- historia i seria
  const LS = 'pracownia-wyzwania';
  const historia = () => { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch (e) { return []; } };
  const zapisz = h => { try { localStorage.setItem(LS, JSON.stringify(h.slice(0, 400))); } catch (e) {} };
  const czyZrobione = w => historia().some(h => h.seed === w.seed && h.data === w.data);
  function oznaczZrobione(w) {
    const h = historia();
    if (!h.some(x => x.seed === w.seed && x.data === w.data)) {
      h.unshift({ data: w.data || klucz(), seed: w.seed, tekst: w.tekst, kolor: w.czesci.kolor, dzienne: !!w.dzienne, kiedy: Date.now() });
      zapisz(h);
    }
    return h;
  }
  function cofnijZrobione(w) { zapisz(historia().filter(x => !(x.seed === w.seed && x.data === w.data))); }
  function seria(d) {
    const dni = new Set(historia().map(h => h.data));
    const dz = d ? new Date(d) : new Date(); dz.setHours(12, 0, 0, 0);
    if (!dni.has(klucz(dz))) dz.setDate(dz.getDate() - 1); // dzisiaj jeszcze jest czas
    let n = 0;
    while (dni.has(klucz(dz))) { n++; dz.setDate(dz.getDate() - 1); }
    return n;
  }

  // ---- karta do strony startowej
  function wstaw(el, opcje) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return null;
    const w = dzis(), href = (opcje && opcje.href) || 'wyzwanie.html', s = seria(), z = czyZrobione(w);
    el.innerHTML = '';
    const a = document.createElement('a');
    a.href = href; a.className = 'wyzwanie-karta';
    a.style.cssText = 'display:grid;grid-template-columns:44px 1fr;gap:14px;align-items:start;padding:16px 20px;border-radius:var(--r-m,14px);' +
      'background:var(--biel,#fff);border:1px solid var(--nitka,#ECC9D6);color:inherit;text-decoration:none';
    const k = document.createElement('span');
    k.style.cssText = `width:44px;height:44px;border-radius:50%;background:${w.czesci.kolor.hex};box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)`;
    const t = document.createElement('span');
    const ey = document.createElement('span'); ey.style.cssText = 'display:block;font:500 13px/1.3 var(--bezszeryf,sans-serif);color:var(--atrament-2,#74495E)';
    ey.textContent = 'Wyzwanie dnia' + (z ? ', zrobione' : '') + (s ? ', seria: ' + s + ' ' + (s === 1 ? 'dzień' : 'dni') : '');
    const tx = document.createElement('span'); tx.style.cssText = 'display:block;font:400 17px/1.4 var(--bezszeryf,sans-serif);margin-top:2px';
    tx.textContent = w.zdania[0];
    t.append(ey, tx); a.append(k, t); el.appendChild(a);
    return w;
  }

  g.WyzwanieDnia = { dzis, losowe, generuj, klucz, historia, oznaczZrobione, cofnijZrobione, czyZrobione, seria, wstaw,
    dane: { UBRANIA, TKANINY, INSPIRACJE, DETALE, OGRANICZENIA, OKAZJE } };
})(typeof window !== 'undefined' ? window : globalThis);
