// LookiMost: cienka warstwa między stronami szkieletu (start, look.html) a modelem looków.
// Strony czytają looki tylko przez nią, więc model (window.Looki z looki.js) da się podmienić w jednym miejscu.
//
// API (window.LookiMost):
//   ETAPY                       6 etapów drogi ubrania: {n, id, nazwa, styl, w, opis, narzedzia:[{id, href, nazwa}]}
//   lista()   → Promise<[Look]> looki w toku, od ostatnio zmienionego
//   wez(id)   → Promise<Look|null>
//   mozeZapisac() → bool        czy model pozwala tworzyć looki i zmieniać etapy
//   utworz({nazwa, start, wyzwanie}) → Promise<{look, adres}>  (tylko gdy mozeZapisac(); adres: narzędzie startu albo null)
//   sluchaj(fn)                 fn() po zmianie looków w innej karcie albo narzędziu (gdy model to umie)
//   adres(look, etap?)          adres widoku looku (look.html#id=…&etap=…)
//   zKontekstem(href, look)     adres narzędzia z kontekstem looku (?look=<id>)
//   usunOdnosnik(lookId, odnId) → Promise<bool>  usuwa odnośnik z looku (zapis w narzędziu zostaje)
//   hrefOdnosnika(o)            adres powrotu do zapisu z odnośnika Looki ('' gdy narzędzie nie ma adresu zapisu)
// Look: {id, nazwa, opis, gotowe:[bool×6], biezacy:0–5 (pierwszy niegotowy, 5 gdy wszystkie), zmiana:ms,
//        miniatura: Blob|dataURL|null, czesci:[{etap:0–5, rodzaj, co, href, odnosnik?, brak?}], ksztalt, zrodlo}
//        odnosnik: id odnośnika Looki (część dodana z narzędzia, da się ją usunąć), brak: zapisu w narzędziu już nie ma
//
// Źródła, w tej kolejności:
//   1. window.Looki (looki.js, model looków). Gdy jest, warstwa tylko tłumaczy pola.
//   2. Zapas, gdy modelu nie ma (looki.js się nie wczytał): looki z Planu kolekcji (baza pracownia-kolekcja, bieżąca
//      kolekcja), tylko odczyt. Etapy jak w looki.js: ręczne oznaczenia Planu kolekcji (pole reczne, a bez niego dawne
//      odhaczenia: Moodboard → 1, Szkice i Rysunek techniczny → 2, Forma → 4, Próba → 5, Uszycie → 6), szkic → 2,
//      tkaniny → 3. Nic tu nie zapisuje.
(function (g) {
  'use strict';

  const ETAPY = [
    { n: 1, id: 'pomysl', nazwa: 'Pomysł', styl: 'solid', w: 3, opis: 'Inspiracje, tablica nastroju, kolory i wzór tkaniny.',
      narzedzia: [['inspiracje', 'inspiracje.html', 'Inspiracje'], ['moodboard', 'moodboard.html', 'Moodboard'], ['kolory', 'kolory.html', 'Kolory'], ['generator-wzorow', 'generator-wzorow.html', 'Wzory']] },
    { n: 2, id: 'rysunek', nazwa: 'Rysunek', styl: 'dashed', w: 3, opis: 'Szkic na sylwetce, skan kartki i rysunek płaski.',
      narzedzia: [['generator-sylwetki', 'generator-sylwetki.html', 'Sylwetka'], ['skan', 'skan.html', 'Skan szkicu'], ['rysunek-techniczny', 'rysunek-techniczny.html', 'Rysunek techniczny']] },
    { n: 3, id: 'material', nazwa: 'Materiał', styl: 'dotted', w: 4, opis: 'Tkanina, igła, pranie i wykończenia szwów.',
      narzedzia: [['tkaniny', 'tkaniny.html', 'Tkaniny'], ['szwy', 'szwy.html', 'Szwy']] },
    { n: 4, id: 'forma', nazwa: 'Forma', styl: 'double', w: 6, opis: 'Wymiary, forma na miarę, układ na tkaninie i druk.',
      narzedzia: [['pomiary', 'pomiary.html', 'Wymiary'], ['formy', 'formy.html', 'Formy'], ['uklad', 'uklad.html', 'Układ'], ['wykroje-a4', 'wykroje-a4.html', 'Druk A4'], ['projektor', 'projektor.html', 'Projektor']] },
    { n: 5, id: 'przymiarka', nazwa: 'Przymiarka', styl: 'dashed', w: 2, opis: 'Forma uszyta z wybranej tkaniny na manekinie z twoich wymiarów.',
      narzedzia: [['przymierzalnia', 'przymierzalnia.html', 'Przymierzalnia 3D']] },
    { n: 6, id: 'pokaz', nazwa: 'Pokaz', styl: 'solid', w: 6, opis: 'Plan kolekcji, wycena, metki i portfolio.',
      narzedzia: [['kolekcja', 'kolekcja.html', 'Plan kolekcji'], ['wycena', 'wycena.html', 'Wycena'], ['marka', 'marka.html', 'Metki'], ['portfolio', 'portfolio.html', 'Portfolio']] },
  ].map((e) => Object.assign(e, { narzedzia: e.narzedzia.map(([id, href, nazwa]) => ({ id, href, nazwa })) }));

  const liczba = (x) => (typeof x === 'number' && isFinite(x) ? x : Number(x) || 0);
  function czytaj(k, dom) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? dom : v; } catch (e) { return dom; } }

  // kształt rysunku z nazwy looku (rysunek zamiast pustej miniatury)
  function ksztalt(t) {
    t = String(t || '').toLowerCase();
    if (/sp[oó]dnic/.test(t)) return 'spodnica';
    if (/sukien|sukni/.test(t)) return 'sukienka';
    if (/kurt|bomber|p[lł]aszcz|marynar|żakiet|zakiet|parka|kamizel/.test(t)) return 'kurtka';
    if (/spodn|jeans|szort|legins/.test(t)) return 'spodnie';
    if (/bluz|koszul|top|t-shirt|sweter|golf|kardigan/.test(t)) return 'gora';
    return '';
  }
  function normalizuj(l) {
    const gotowe = ETAPY.map((_, i) => !!(l.gotowe && l.gotowe[i]));
    let biezacy = gotowe.indexOf(false); if (biezacy < 0) biezacy = ETAPY.length - 1;
    return {
      id: String(l.id), nazwa: String(l.nazwa || 'Look bez nazwy').slice(0, 80), opis: String(l.opis || '').slice(0, 80),
      gotowe, biezacy, zmiana: liczba(l.zmiana), miniatura: l.miniatura || null,
      czesci: Array.isArray(l.czesci) ? l.czesci.filter((c) => c && c.etap >= 0 && c.etap < 6) : [],
      ksztalt: l.ksztalt || ksztalt(l.nazwa), zrodlo: l.zrodlo || 'looki', uszyty: !!l.uszyty, _szkic: l._szkic,
    };
  }

  /* ---------------- zapas: Plan kolekcji (tylko odczyt) ---------------- */
  // ręczne oznaczenia etapów jak Looki.reczneOznaczenia: pole reczne, a bez niego dawny look.etap
  // (1 Moodboard, 2 Szkice, 3 Rysunek techniczny, 4 Forma, 5 Próba, 6 Uszycie) → Map(indeks etapu → dawne nazwy)
  const DAWNE = [['Moodboard', 0], ['Szkice', 1], ['Rysunek techniczny', 1], ['Forma', 3], ['Próba', 4], ['Uszycie', 5]];
  function reczneZPlanu(l) {
    const m = new Map();
    if (Array.isArray(l.reczne)) { ETAPY.forEach((e, i) => { if (l.reczne.includes(e.id)) m.set(i, []); }); return m; }
    const e = Math.max(0, Math.min(6, Math.round(liczba(l.etap))));
    for (let k = 0; k < e; k++) { const [n, i] = DAWNE[k]; if (!m.has(i)) m.set(i, []); m.get(i).push(n); }
    return m;
  }
  function otworz(nazwa) {
    return new Promise((res) => {
      if (!g.indexedDB) return res(null);
      let r, koniec = false;
      const wynik = (v) => { if (!koniec) { koniec = true; res(v); } };
      try { r = g.indexedDB.open(nazwa); } catch (e) { return wynik(null); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); wynik(null); };
      r.onblocked = () => wynik(null);
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); wynik(db); };
      setTimeout(() => wynik(null), 4000);
    });
  }
  function wszystkie(db, mag) {
    return new Promise((res) => {
      if (!db || !db.objectStoreNames.contains(mag)) return res([]);
      try { const q = db.transaction(mag, 'readonly').objectStore(mag).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); } catch (e) { res([]); }
    });
  }
  function jeden(db, mag, id) {
    return new Promise((res) => {
      if (!db || id == null || !db.objectStoreNames.contains(mag)) return res(null);
      try { const q = db.transaction(mag, 'readonly').objectStore(mag).get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); }
    });
  }
  async function zKolekcji(zMiniaturami) {
    const db = await otworz('pracownia-kolekcja');
    if (!db) return [];
    try {
      const kol = (await wszystkie(db, 'kolekcje')).filter((k) => k && k.id != null && Array.isArray(k.looki));
      if (!kol.length) return [];
      const id = czytaj('pracownia-kolekcja-biezaca', null);
      const k = kol.find((x) => x.id === id) || kol.slice().sort((a, b) => liczba(b.zmiana) - liczba(a.zmiana))[0];
      const out = [];
      for (const l of k.looki) {
        if (!l || l.id == null) continue;
        const tk = Array.isArray(l.tkaniny) ? l.tkaniny.filter((t) => typeof t === 'string' && t) : [];
        const reczne = reczneZPlanu(l), gdzie = 'kolekcja.html#otworz=' + encodeURIComponent(k.id);
        const gotowe = ETAPY.map((_, i) => reczne.has(i) || (i === 1 && l.szkic != null) || (i === 2 && tk.length > 0));
        const czesci = [];
        if (l.szkic != null) czesci.push({ etap: 1, rodzaj: 'Szkic', co: 'Rysunek w Planie kolekcji', href: gdzie });
        tk.forEach((t) => czesci.push({ etap: 2, rodzaj: 'Tkanina', co: t, href: 'tkaniny.html' }));
        reczne.forEach((dawne, i) => czesci.push({ etap: i, rodzaj: 'Plan kolekcji', co: oznaczone(dawne), href: gdzie }));
        czesci.sort((a, b) => a.etap - b.etap);
        const nazwa = String(l.nazwa || '').trim() || 'Look ' + (k.looki.indexOf(l) + 1);
        const look = {
          id: String(l.id), nazwa, opis: tk[0] || String(k.nazwa || ''), gotowe, zmiana: liczba(k.zmiana), czesci, zrodlo: 'kolekcja', uszyty: reczne.has(5),
          miniatura: null,
        };
        if (zMiniaturami && l.szkic != null) {
          const r = await jeden(db, 'obrazy', l.szkic);
          if (r && r.buf) look.miniatura = new Blob([r.buf], { type: r.typ || 'image/jpeg' });
        }
        out.push(normalizuj(look));
      }
      return out;
    } finally { try { db.close(); } catch (e) {} }
  }

  /* ---------------- model looków (looki.js) ---------------- */
  // adres powrotu do rzeczy z odnośnika: narzędzie otwarte na tym zapisie (adres wprost, wpis Teczki, tablica,
  // portfolio, twój wzór, model Wyceny, tkanina); rodzaje bez własnego adresu wracają na stronę narzędzia
  const HREF_BAZY = { 'pracownia-teczka': 'teczka.html#plik=', 'pracownia-moodboard': 'moodboard.html#otworz=',
    'pracownia-portfolio': 'portfolio.html#otworz=', 'pracownia-moje-wzory': 'generator-wzorow.html#wl=',
    'pracownia-projektor': 'projektor.html#projekt=' };
  const HREF_LISTY = { 'pracownia-wycena': 'wycena.html#otworz=', 'pracownia-pomiary': 'pomiary.html#profil=',
    'rysunek-techniczny-v1': 'rysunek-techniczny.html#projekt=' };
  function hrefOdnosnika(o) {
    if (!o) return '';
    const e = encodeURIComponent, ref = o.ref == null ? '' : String(o.ref);
    if (o.rodzaj === 'adres' && /^[a-z0-9-]+\.html(?:[?#]\S*)?$/.test(o.adres || '')) return o.adres;
    if (o.rodzaj === 'tkanina' && ref) return 'tkaniny.html#' + e(ref);
    if (o.rodzaj === 'baza' && HREF_BAZY[o.baza] && ref) return HREF_BAZY[o.baza] + e(ref);
    if (o.rodzaj === 'lista' && HREF_LISTY[o.klucz] && ref) return HREF_LISTY[o.klucz] + e(ref);
    return '';
  }
  const model = () => (g.Looki && typeof g.Looki.lista === 'function' ? g.Looki : null);
  const RODZAJ = { kolekcja: 'Plan kolekcji', start: 'Start looku' };
  // część „W tym looku” dla ręcznego oznaczenia etapu w Planie kolekcji (z dawnego odhaczenia: jego nazwy)
  const oznaczone = (dawne) => 'Oznaczone ręcznie' + (Array.isArray(dawne) && dawne.length ? ': ' + dawne.join(', ') : '');
  function zModelu(l) {
    const et = Array.isArray(l.etapy) ? l.etapy : [];
    const czesci = [];
    et.forEach((e, i) => (Array.isArray(e.zrodla) ? e.zrodla : []).forEach((z) => {
      if (!z) return;
      if (z.skad === 'odnosnik') return; // odnośniki niżej, z l.odnosniki (także te, których zapisu już nie ma)
      else if (z.co === 'szkic') czesci.push({ etap: i, rodzaj: 'Szkic', co: 'Rysunek w Planie kolekcji', href: 'kolekcja.html#otworz=' + encodeURIComponent(l.kolekcja) });
      else if (z.co === 'tkaniny') (l.tkaniny || []).forEach((t) => czesci.push({ etap: i, rodzaj: 'Tkanina', co: String(t), href: 'tkaniny.html' }));
      else if (z.co === 'recznie') czesci.push({ etap: i, rodzaj: 'Plan kolekcji', co: oznaczone(z.dawne), href: 'kolekcja.html#otworz=' + encodeURIComponent(l.kolekcja) });
      else if (z.co === 'wyzwanie') czesci.push({ etap: i, rodzaj: 'Wyzwanie dnia', co: String((l.startDane && l.startDane.data) || 'wyzwanie'), href: 'wyzwanie.html' });
      else if (z.co === 'forma') czesci.push({ etap: i, rodzaj: 'Forma', co: String((l.startDane && l.startDane.nazwa) || z.forma || ''), href: 'formy.html#wzory' });
      else czesci.push({ etap: i, rodzaj: RODZAJ[z.skad] || 'Look', co: String(z.co || ''), href: '' });
    }));
    (Array.isArray(l.odnosniki) ? l.odnosniki : []).forEach((o) => {
      if (!o || !(o.etap >= 1 && o.etap <= 6)) return;
      const i = o.etap - 1, wszystkie = ETAPY.flatMap((x) => x.narzedzia);
      const n = (wszystkie.find((x) => x.id === o.narzedzie) || {}).nazwa || (g.Aplikacje && Aplikacje.teczka && (Aplikacje.teczka.NARZEDZIA || {})[o.narzedzie]) || 'Narzędzie';
      const strona = (wszystkie.find((x) => x.id === o.narzedzie) || {}).href || (o.narzedzie ? o.narzedzie + '.html' : '');
      const rodzaj = o.baza === 'pracownia-teczka' ? 'Teczka' : n;
      czesci.push({ etap: i, rodzaj, co: String(o.podpis || n), href: o.jest === false ? '' : (hrefOdnosnika(o) || strona), odnosnik: String(o.id), brak: o.jest === false });
    });
    czesci.sort((a, b) => a.etap - b.etap);
    const opis = (l.tkaniny && l.tkaniny[0]) || (l.start === 'wyzwanie' ? 'z wyzwania dnia' : '') || (l.ubrania && l.ubrania[0]) || '';
    return normalizuj({ id: l.id, nazwa: l.nazwa || (l.nr ? 'Look ' + l.nr : ''), opis, gotowe: et.map((e) => !!e.ma), zmiana: l.zmiana, czesci,
      ksztalt: ksztalt((l.nazwa || '') + ' ' + ((l.ubrania || []).join(' '))), zrodlo: 'looki', _szkic: l.szkic, kolekcja: l.kolekcja, uszyty: !!l.uszyty });
  }
  async function miniatury(looki) {
    const z = looki.filter((l) => l._szkic != null);
    if (z.length) {
      const db = await otworz('pracownia-kolekcja');
      try { for (const l of z) { const r = await jeden(db, 'obrazy', l._szkic); if (r && r.buf) l.miniatura = new Blob([r.buf], { type: r.typ || 'image/jpeg' }); } }
      finally { try { db && db.close(); } catch (e) {} }
    }
    looki.forEach((l) => { delete l._szkic; });
    return looki;
  }

  async function lista() {
    const M = model();
    if (M) return miniatury((await M.lista()).map(zModelu).sort((a, b) => b.zmiana - a.zmiana));
    return (await zKolekcji(true)).sort((a, b) => b.zmiana - a.zmiana);
  }
  async function wez(id) {
    const M = model();
    if (M) { const l = await M.wez(String(id)); return l ? (await miniatury([zModelu(l)]))[0] : null; }
    return (await lista()).find((l) => l.id === String(id)) || null;
  }
  const mozeZapisac = () => !!(model() && typeof model().utworz === 'function');
  async function utworz(o) {
    if (!mozeZapisac()) throw new Error('Brak modelu looków');
    const w = await model().utworz(o);
    return { look: w && w.look ? zModelu(w.look) : null, adres: w ? w.adres : null };
  }
  // usuwa odnośnik z looku (sam zapis w narzędziu zostaje); tylko z modelem looków
  async function usunOdnosnik(lookId, odnId) {
    const M = model(); if (!M || typeof M.usunOdnosnik !== 'function') return false;
    return M.usunOdnosnik(String(lookId), String(odnId));
  }
  function sluchaj(fn) { const M = model(); if (M && typeof M.sluchaj === 'function') return M.sluchaj(fn); return () => {}; }
  const komunikat = (e) => { const M = model(); return M && M.komunikat ? M.komunikat(e) : 'Nie udało się zapisać looku. Spróbuj jeszcze raz.'; };
  function adres(look, etap) {
    const p = new URLSearchParams({ id: look && look.id ? look.id : look });
    if (etap != null) p.set('etap', ETAPY[etap] ? ETAPY[etap].id : etap);
    return 'look.html#' + p.toString();
  }
  function zKontekstem(href, look) {
    if (!look || look.zrodlo === 'kolekcja') return href;
    const [sciezka, hash] = href.split('#');
    return sciezka + (sciezka.includes('?') ? '&' : '?') + 'look=' + encodeURIComponent(look.id) + (hash ? '#' + hash : '');
  }

  g.LookiMost = { ETAPY, lista, wez, mozeZapisac, utworz, usunOdnosnik, hrefOdnosnika, sluchaj, komunikat, adres, zKontekstem, ksztalt };
})(window);
