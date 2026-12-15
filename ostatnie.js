// Ostatnie: „Wróć do pracy” i żywe wartości na ekranie startowym. Tylko odczyt, ładowany wyłącznie przez index.html.
//
// API (window.Ostatnie):
//   lista(n = 3)  → Promise<[{nazwa, narzedzie, stan, kiedy, href, miniatura: Blob|string|null}]>
//       Ostatnio zmienione obiekty (nie narzędzia), malejąco po czasie, najwyżej jeden wiersz na narzędzie:
//       kolekcja (Plan kolekcji), tablica (Moodboard), portfolio, wycena, zapisany rysunek techniczny,
//       a dla narzędzi bez własnych obiektów (Sylwetka, Wzory, Formy, Skan, Układ, Kolory…) ostatni plik z Teczki.
//       Look (gdy jest model looków: LookiMost z looki.js) prowadzi do widoku looku; pole ksztalt to rysunek bez szkicu.
//       href otwiera narzędzie na tym obiekcie (#otworz=<id>, #o=… albo `wznow` z Teczki).
//   liczniki()    → Promise<{kolekcja, moodboard, portfolio, wycena, wymiary, kolory, uklad, slownik, marka}>
//       Każde pole to obiekt albo null, gdy nie ma danych (wtedy wiersz zostaje przy rysunku):
//       kolekcja {nazwa, looki, paleta[]}, moodboard {nazwa, miniatura}, portfolio {nazwa, strony},
//       wycena {ile}, wymiary {biust, talia, biodra}, kolory {kolory[]}, uklad {m}, slownik {umiem}, marka {nazwa}
//   pierwszyRaz() → Promise<boolean>  nic jeszcze nie zrobiono: brak obiektów, pusta Teczka i zero punktów
//
// Bazy IndexedDB otwierane „jeśli istnieją”: bez wersji, a gdy bazy nie ma, upgradeneeded jest przerywane
// (pusta baza w wersji 1 bez magazynów zepsułaby narzędzie, które ją zakłada; wzór: kalendarz.js).
// Każde źródło w try/catch: błąd jednego nie blokuje reszty. Nic tu nie zapisuje.
(function (g) {
  'use strict';

  function czytaj(k, dom) {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? dom : v; } catch (e) { return dom; }
  }
  const liczba = (x) => (typeof x === 'number' && isFinite(x) ? x : Number(x) || 0);

  // getAll z magazynów jednej bazy; {magazyn: [rekordy]} albo null, gdy bazy nie ma
  const pamiec = {};
  function baza(nazwa, magazyny) {
    const klucz = nazwa + ':' + magazyny.join(',');
    if (pamiec[klucz]) return pamiec[klucz];
    pamiec[klucz] = new Promise((res) => {
      if (!g.indexedDB) return res(null);
      let r, koniec = false;
      const wynik = (v) => { if (!koniec) { koniec = true; res(v); } };
      try { r = g.indexedDB.open(nazwa); } catch (e) { return wynik(null); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); wynik(null); };
      r.onblocked = () => wynik(null);
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => db.close();
        const sa = magazyny.filter((m) => db.objectStoreNames.contains(m));
        if (!sa.length) { db.close(); return wynik(null); }
        try {
          const t = db.transaction(sa, 'readonly'), out = {};
          sa.forEach((m) => { const q = t.objectStore(m).getAll(); q.onsuccess = () => { out[m] = Array.isArray(q.result) ? q.result : []; }; });
          t.oncomplete = () => { db.close(); wynik(out); };
          t.onerror = t.onabort = () => { db.close(); wynik(null); };
        } catch (e) { db.close(); wynik(null); }
      };
      setTimeout(() => wynik(null), 4000);
    });
    return pamiec[klucz];
  }
  // jeden rekord (miniatura szkicu) z bazy, bez trzymania całego magazynu obrazów
  function rekord(nazwa, magazyn, id) {
    return new Promise((res) => {
      if (!g.indexedDB || id == null) return res(null);
      let r;
      try { r = g.indexedDB.open(nazwa); } catch (e) { return res(null); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); res(null); };
      r.onsuccess = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains(magazyn)) { db.close(); return res(null); }
        try {
          const q = db.transaction(magazyn, 'readonly').objectStore(magazyn).get(id);
          q.onsuccess = () => { db.close(); res(q.result || null); };
          q.onerror = () => { db.close(); res(null); };
        } catch (e) { db.close(); res(null); }
      };
    });
  }
  const zBufora = (r) => (r && r.buf ? new Blob([r.buf], { type: r.typ || 'image/jpeg' }) : null);
  function odm(n, a, b, c) { n = Math.abs(n); if (n === 1) return a; const d = n % 10, s = n % 100; return (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? b : c; }

  /* ---------------- źródła „Wróć do pracy” ---------------- */
  async function zKolekcji() {
    const b = await baza('pracownia-kolekcja', ['kolekcje']);
    const l = (b && b.kolekcje || []).filter((k) => k && k.id != null && liczba(k.zmiana));
    return l.map((k) => {
      const looki = Array.isArray(k.looki) ? k.looki : [];
      const szkic = (looki.find((x) => x && x.szkic) || {}).szkic;
      return {
        nazwa: String(k.nazwa || 'Kolekcja'), narzedzie: 'Plan kolekcji', klucz: 'kolekcja',
        stan: looki.length + ' ' + odm(looki.length, 'look', 'looki', 'looków'), kiedy: liczba(k.zmiana),
        href: 'kolekcja.html#otworz=' + encodeURIComponent(k.id),
        miniatura: null, _szkic: szkic,
      };
    });
  }
  async function zMoodboardu() {
    const b = await baza('pracownia-moodboard', ['tablice']);
    return (b && b.tablice || []).filter((t) => t && t.id != null && liczba(t.zmiana) && Array.isArray(t.el) && t.el.length).map((t) => ({
      nazwa: String(t.nazwa || 'Moodboard'), narzedzie: 'Moodboard', klucz: 'moodboard',
      stan: t.el.length + ' ' + odm(t.el.length, 'element', 'elementy', 'elementów'), kiedy: liczba(t.zmiana),
      href: 'moodboard.html#otworz=' + encodeURIComponent(t.id),
      miniatura: typeof t.miniatura === 'string' && /^data:image\//.test(t.miniatura) ? t.miniatura : null,
    }));
  }
  async function zPortfolio() {
    const b = await baza('pracownia-portfolio', ['portfolia']);
    return (b && b.portfolia || []).filter((p) => p && p.id != null && liczba(p.zmiana) && Array.isArray(p.strony) && p.strony.length).map((p) => ({
      nazwa: String(p.nazwa || 'Portfolio'), narzedzie: 'Portfolio', klucz: 'portfolio',
      stan: p.strony.length + ' ' + odm(p.strony.length, 'strona', 'strony', 'stron'), kiedy: liczba(p.zmiana),
      href: 'portfolio.html#otworz=' + encodeURIComponent(p.id), miniatura: null,
    }));
  }
  function zWyceny() {
    const w = czytaj('pracownia-wycena', null);
    const l = w && Array.isArray(w.modele) ? w.modele : [];
    return l.filter((m) => m && m.id != null && /^[\w-]{1,40}$/.test(String(m.id)) && liczba(m.zmieniono)).map((m) => ({
      nazwa: String(m.nazwa || 'Model'), narzedzie: 'Wycena', klucz: 'wycena', stan: '', kiedy: liczba(m.zmieniono),
      href: 'wycena.html#otworz=' + encodeURIComponent(m.id), miniatura: null,
    }));
  }
  function zRysunku() {
    const r = czytaj('rysunek-techniczny-v1', null);
    const l = r && Array.isArray(r.projekty) ? r.projekty : [];
    return l.filter((p) => p && p.nazwa && p.opcje && typeof p.opcje === 'object' && liczba(p.data)).map((p) => {
      let href = 'rysunek-techniczny.html';
      try {
        // Wzór tkaniny jak w adresie Wzorów (k, c, p; WzoryRysuj.parametryAdresu) albo kafelek z bazy (kf); Rysunek sam sprawdza wartości.
        const h = new URLSearchParams({ o: JSON.stringify(p.opcje) }), w = p.wypelnienie;
        if (w && w.wzor && typeof w.wzor.k === 'string' && Array.isArray(w.wzor.kol)) {
          h.set('k', w.wzor.k); h.set('c', w.wzor.kol.map((c) => String(c).slice(1)).join(',')); h.set('p', JSON.stringify(w.wzor.par || {}));
        } else if (w && w.kafel) h.set('kf', JSON.stringify(w.kafel));
        if (w && (w.wzor || w.kafel)) { if (liczba(w.cm)) h.set('cm', String(w.cm)); if (liczba(w.obr) || w.obr === 0) h.set('obr', String(w.obr)); }
        href += '#' + h.toString();
      } catch (e) {}
      return { nazwa: String(p.nazwa), narzedzie: 'Rysunek techniczny', klucz: 'rysunek-techniczny', stan: 'zapisany rysunek', kiedy: liczba(p.data), href, miniatura: null };
    });
  }
  // Własne rysunki (tryb Własny Rysunku technicznego): baza pracownia-wlasne-rysunki, tylko odczyt; z projektami z części
  // dzielą klucz 'rysunek-techniczny', więc „Wróć do pracy” pokaże nowszy z nich
  async function zWlasnychRysunkow() {
    const b = await baza('pracownia-wlasne-rysunki', ['rysunki']);
    return (b && b.rysunki || []).filter((r) => r && typeof r.id === 'string' && /^[\w-]{1,60}$/.test(r.id) && liczba(r.zmiana)).map((r) => ({
      nazwa: String(r.nazwa || 'Własny rysunek').slice(0, 60), narzedzie: 'Rysunek techniczny', klucz: 'rysunek-techniczny', stan: 'własny rysunek',
      kiedy: liczba(r.zmiana), href: 'rysunek-techniczny.html#rys=' + encodeURIComponent(r.id), miniatura: null,
    }));
  }
  // Metki: bieżący zestaw marki z pracownia-marka. Wpis Teczki niesie stan z chwili wysyłki (#m=), więc „Wróć do pracy”
  // prowadzi do zapisu, a nie do starszego linku.
  const TYPY_METEK = { glowna: 'metka główna', rozmiar: 'metka rozmiarowa', sklad: 'skład i pranie', flaga: 'metka flagowa', hangtag: 'hangtag',
    naszywka: 'naszywka', handmade: 'metka handmade', naklejka: 'naklejka', arkusz: 'arkusz A4' };
  function zMarki() {
    const m = czytaj('pracownia-marka', null);
    if (!m || typeof m !== 'object' || !liczba(m.zmiana)) return [];
    const n = String(m.nazwa || '').trim().slice(0, 60);
    return [{ nazwa: n && n !== 'NAZWA MARKI' ? n : 'Zestaw marki', narzedzie: 'Metki', klucz: 'marka', stan: TYPY_METEK[m.typ] || '',
      kiedy: liczba(m.zmiana), href: 'marka.html', miniatura: null }];
  }
  // Teczka: tylko narzędzia, których obiektów nie widać wyżej
  const Z_OBIEKTAMI = ['kolekcja', 'moodboard', 'portfolio', 'wycena', 'rysunek-techniczny', 'marka', 'index', 'teczka', 'kopia', 'pakiet', 'diagnostyka'];
  async function zTeczki() {
    const A = g.Aplikacje;
    if (!A || !A.teczka || !A.teczka.lista) return [];
    let l = [];
    try { l = await A.teczka.lista(); } catch (e) { return []; }
    const out = [], byly = new Set();
    for (const w of l) {
      if (!w || Z_OBIEKTAMI.includes(w.narzedzie) || byly.has(w.narzedzie)) continue;
      byly.add(w.narzedzie);
      let href = '';
      // wznow przez Aplikacje.adresWznow: stary bezwzględny adres z kopii spod innego hosta otwiera się tutaj
      if (w.wznow && A.adresWznow) href = A.adresWznow(w.wznow);
      if (!href) try {
        const u = new URL(w.strona || (w.narzedzie + '.html'), location.href);
        if (u.origin === location.origin && /^https?:$/.test(u.protocol)) href = u.href;
      } catch (e) {}
      if (!href || w.narzedzie === 'narzedzia') href = w.narzedzie === 'narzedzia' ? 'narzedzia.html' : 'teczka.html';
      const nazwa = String(w.opis || w.nazwa || 'Plik').replace(/\.[a-z0-9]{2,5}$/i, '');
      const typ = (String(w.nazwa || '').match(/\.([a-z0-9]{2,5})$/i) || [])[1];
      out.push({
        nazwa, narzedzie: String(w.narzedzieNazwa || (A.teczka.NARZEDZIA || {})[w.narzedzie] || 'Pracownia'), klucz: String(w.narzedzie),
        stan: typ ? 'plik ' + typ.toUpperCase() : 'plik', kiedy: liczba(w.kiedy), href, miniatura: w.miniatura || null,
      });
      if (out.length >= 6) break;
    }
    return out;
  }

  // looki (model looków przez looki-most.js): ostatnio zmieniony look prowadzi do look.html
  async function zLookow() {
    const L = g.LookiMost;
    if (!L || !L.mozeZapisac()) return [];
    const l = await L.lista();
    return l.filter((x) => x.zmiana).slice(0, 1).map((x) => ({
      nazwa: x.nazwa, narzedzie: 'Look', klucz: 'look', kiedy: x.zmiana, href: L.adres(x), miniatura: x.miniatura || null, ksztalt: x.ksztalt,
      stan: x.gotowe.every(Boolean) ? 'wszystkie etapy' : 'etap ' + L.ETAPY[x.biezacy].nazwa.toLowerCase(),
    }));
  }

  const zrodla = () => [zLookow(), zKolekcji(), zMoodboardu(), zPortfolio(), Promise.resolve().then(zWyceny), Promise.resolve().then(zRysunku), zWlasnychRysunkow(), Promise.resolve().then(zMarki), zTeczki()]
    .map((p) => p.catch(() => []));

  async function lista(n) {
    n = n || 3;
    const wszystko = [].concat(...(await Promise.all(zrodla())));
    wszystko.sort((a, b) => b.kiedy - a.kiedy);
    const out = [], byly = new Set();
    for (const w of wszystko) {
      if (byly.has(w.klucz)) continue;
      byly.add(w.klucz); out.push(w);
      if (out.length >= n) break;
    }
    // miniatura szkicu kolekcji dopiero dla wybranych wierszy
    await Promise.all(out.map(async (w) => {
      if (w._szkic != null) { try { w.miniatura = zBufora(await rekord('pracownia-kolekcja', 'obrazy', w._szkic)); } catch (e) {} }
      delete w._szkic;
    }));
    return out;
  }

  /* ---------------- liczniki w wierszach spisu ---------------- */
  async function liczniki() {
    const out = { kolekcja: null, moodboard: null, portfolio: null, wycena: null, wymiary: null, kolory: null, uklad: null, slownik: null, marka: null };
    const kroki = [
      (async () => {
        const b = await baza('pracownia-kolekcja', ['kolekcje']);
        const l = b && b.kolekcje || [];
        if (!l.length) return;
        const id = czytaj('pracownia-kolekcja-biezaca', null);
        const k = l.find((x) => x && x.id === id) || l.slice().sort((a, c) => liczba(c.zmiana) - liczba(a.zmiana))[0];
        if (!k) return;
        const looki = Array.isArray(k.looki) ? k.looki.length : 0;
        const paleta = (Array.isArray(k.paleta) ? k.paleta : []).filter((h) => /^#[0-9a-f]{6}$/i.test(h)).slice(0, 5);
        if (looki || paleta.length) out.kolekcja = { nazwa: String(k.nazwa || ''), looki, paleta };
      })(),
      (async () => {
        const b = await baza('pracownia-moodboard', ['tablice']);
        const l = b && b.tablice || [];
        const id = czytaj('pracownia-moodboard-biezaca', null);
        const t = l.find((x) => x && x.id === id) || l[0];
        if (t && Array.isArray(t.el) && t.el.length && typeof t.miniatura === 'string' && /^data:image\//.test(t.miniatura))
          out.moodboard = { nazwa: String(t.nazwa || ''), miniatura: t.miniatura };
      })(),
      (async () => {
        const b = await baza('pracownia-portfolio', ['portfolia']);
        const l = b && b.portfolia || [];
        const id = czytaj('pracownia-portfolio-biezace', null);
        const p = l.find((x) => x && x.id === id) || l[0];
        if (p && Array.isArray(p.strony) && p.strony.length) out.portfolio = { nazwa: String(p.nazwa || ''), strony: p.strony.length };
      })(),
      (async () => {
        const w = czytaj('pracownia-wycena', null);
        const n = w && Array.isArray(w.modele) ? w.modele.length : 0;
        if (n) out.wycena = { ile: n };
      })(),
      (async () => {
        const s = czytaj('pracownia-pomiary', null);
        const pr = s && Array.isArray(s.profile) ? (s.profile.find((p) => p && p.id === s.aktywny) || s.profile[0]) : null;
        const v = pr && pr.wartosci || {};
        const f = (x) => (liczba(x) > 0 ? Math.round(liczba(x) * 10) / 10 : 0);
        if (f(v.chest) && f(v.waist) && f(v.hips)) out.wymiary = { biust: f(v.chest), talia: f(v.waist), biodra: f(v.hips) };
      })(),
      (async () => {
        const l = czytaj('pracownia-kolory-palety', []);
        const p = Array.isArray(l) ? l[0] : null;
        const k = p && Array.isArray(p.kolory) ? p.kolory.filter((h) => /^#[0-9a-f]{6}$/i.test(h)).slice(0, 5) : [];
        if (k.length) out.kolory = { kolory: k };
      })(),
      (async () => {
        const z = czytaj('pracownia-zuzycie', null);
        if (z && liczba(z.m) > 0) out.uklad = { m: liczba(z.m) };
      })(),
      (async () => {
        const u = czytaj('pracownia-slownik-umiem', null);
        const n = Array.isArray(u) ? u.length : u && typeof u === 'object' ? Object.keys(u).length : 0;
        if (n) out.slownik = { umiem: n };
      })(),
      (async () => {
        const m = czytaj('pracownia-marka', null);
        const n = m && typeof m.nazwa === 'string' ? m.nazwa.trim() : '';
        if (n && n !== 'NAZWA MARKI') out.marka = { nazwa: n };
      })(),
    ];
    await Promise.all(kroki.map((p) => p.catch(() => {})));
    return out;
  }

  async function pierwszyRaz() {
    try {
      const p = czytaj('pracownia-postepy', null);
      if (p && typeof p === 'object' && (liczba(p.punkty) > 0 || (Array.isArray(p.wpisy) && p.wpisy.length))) return false;
    } catch (e) {}
    try { if (g.Aplikacje && g.Aplikacje.teczka && (await g.Aplikacje.teczka.liczba()) > 0) return false; } catch (e) {}
    const l = await lista(1).catch(() => []);
    return !l.length;
  }

  g.Ostatnie = { lista, liczniki, pierwszyRaz };
})(window);
