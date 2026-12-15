// Pracownia: looki (look jako oś pracy). Klasyczny skrypt, window.Looki.
// Look żyje w Planie kolekcji (baza pracownia-kolekcja, rekord kolekcji, pole looki[]): nazwa, szkic, ubrania, tkaniny,
// termin, notatka i odhaczone etapy są tylko tam. Ten moduł dokłada bazę pracownia-looki z jednym rekordem na look:
// skąd look wystartował i odnośniki do zapisów narzędzi (nigdy kopie ich danych). Etap looku liczy się na żywo
// z obu miejsc. Opis: ARCHITEKTURA.md 2.2 i 4.24.
(function () {
  'use strict';

  const BAZA = 'pracownia-looki', WERSJA = 1, MAGAZYN = 'looki';
  const BAZA_KOL = 'pracownia-kolekcja', WERSJA_KOL = 1;
  const KANAL = 'pracownia-looki', KANAL_KOL = 'pracownia-kolekcja';
  const LS_KOLEKCJA = 'pracownia-kolekcja-biezaca', LS_LOOK = 'pracownia-looki-biezacy';
  const MAKS_ODNOSNIKOW = 200, MAKS_BOK = 2400, MAKS_PLIK = 50 * 1024 * 1024;

  // sześć etapów drogi ubrania (makiety redesignu): numer, id, nazwa, styl linii na pasku
  const ETAPY = [
    { n: 1, id: 'pomysl', nazwa: 'Pomysł', linia: 'ciagla' },
    { n: 2, id: 'rysunek', nazwa: 'Rysunek', linia: 'kreskowana' },
    { n: 3, id: 'material', nazwa: 'Materiał', linia: 'kropkowana' },
    { n: 4, id: 'forma', nazwa: 'Forma', linia: 'podwojna' },
    { n: 5, id: 'przymiarka', nazwa: 'Przymiarka', linia: 'krotka-kreska' },
    { n: 6, id: 'pokaz', nazwa: 'Pokaz', linia: 'gruba' },
  ];
  // narzędzie (nazwa pliku strony bez .html, jak NARZEDZIA w aplikacje.js i pole narzedzie w Teczce) → etap 1–6
  const ETAP_NARZEDZIA = {
    inspiracje: 1, moodboard: 1, kolory: 1, 'generator-wzorow': 1, 'moje-wzory': 1, wyzwanie: 1,
    'generator-sylwetki': 2, skan: 2, 'rysunek-techniczny': 2, ilustracja: 2,
    tkaniny: 3, szwy: 3,
    pomiary: 4, formy: 4, uklad: 4, 'wykroje-a4': 4, projektor: 4,
    przymierzalnia: 5,
    kolekcja: 6, wycena: 6, marka: 6, portfolio: 6,
    narzedzia: 1, pakiet: 2, // pliki z Teczki: stare palety i wzory, pozy i szablony z Pakietu
  };
  // dawne etapy Planu kolekcji (look.etap = ile odhaczono po kolei, 6 = uszyty) → nowy etap
  const STARE_ETAPY = [
    { nazwa: 'Moodboard', etap: 1 }, { nazwa: 'Szkice', etap: 2 }, { nazwa: 'Rysunek techniczny', etap: 2 },
    { nazwa: 'Forma', etap: 4 }, { nazwa: 'Próba', etap: 5 }, { nazwa: 'Uszycie', etap: 6 },
  ];
  const ETAP_ID = new Set(ETAPY.map((e) => e.id));

  /* ---------------- ręczne oznaczenia etapów ---------------- */
  // Etap, którego nie widać w danych (np. uszycie albo przymiarka na żywo), Plan kolekcji oznacza ręcznie: pole
  // look.reczne = [id etapu] w rekordzie kolekcji. Look bez tego pola (zapis sprzed ujednolicenia) bierze oznaczenia
  // z dawnego look.etap przez STARE_ETAPY, więc dawne odhaczenia zostają w tych samych etapach. Przy zmianie Plan
  // kolekcji zapisuje oba pola: reczne i zgodny z nim etap dla czytelników, którzy znają tylko look.etap
  // (Kalendarz, starsza Pracownia, kopie): 6, gdy Pokaz jest oznaczony (uszyty), inaczej ile dawnych etapów po kolei.
  // → [{i: indeks etapu 0–5, dawne: [nazwy dawnych etapów] (tylko z look.etap)}] w kolejności etapów
  function reczneOznaczenia(look) {
    if (look && Array.isArray(look.reczne)) {
      const s = new Set(look.reczne);
      return ETAPY.map((e, i) => (s.has(e.id) ? { i, dawne: [] } : null)).filter(Boolean);
    }
    const n = Math.max(0, Math.min(6, parseInt(look && look.etap, 10) || 0)), m = new Map();
    for (let k = 0; k < n; k++) { const i = STARE_ETAPY[k].etap - 1; if (!m.has(i)) m.set(i, []); m.get(i).push(STARE_ETAPY[k].nazwa); }
    return [...m.keys()].sort((a, b) => a - b).map((i) => ({ i, dawne: m.get(i) }));
  }
  // nowe ręczne oznaczenia looku (lista id etapów albo indeksów) → {reczne, etap} do wpisania w look Planu kolekcji
  function reczneDoZapisu(ids) {
    const s = new Set((Array.isArray(ids) ? ids : []).map((x) => (typeof x === 'number' && ETAPY[x] ? ETAPY[x].id : x)).filter((x) => ETAP_ID.has(x)));
    const reczne = ETAPY.map((e) => e.id).filter((id) => s.has(id));
    let etap = 0;
    if (s.has('pokaz')) etap = 6;
    else while (etap < 5 && s.has(ETAPY[STARE_ETAPY[etap].etap - 1].id)) etap++;
    return { reczne, etap };
  }
  // sześć punktów startu z arkusza „Nowy look”; adres: narzędzie, w którym zaczyna się praca
  const STARTY = [
    { id: 'sylwetka', nazwa: 'Sylwetka', opis: 'szkic na croquis 8–10 głów', etap: 2, adres: 'generator-sylwetki.html' },
    { id: 'szkic', nazwa: 'Zdjęcie szkicu', opis: 'kartka na czystą linię', etap: 2, adres: 'skan.html' },
    { id: 'moodboard', nazwa: 'Moodboard', opis: 'zdjęcia, kolory, tkaniny', etap: 1, adres: 'moodboard.html' },
    { id: 'forma', nazwa: 'Gotowa forma', opis: 'spódnica, spodnie, koszula', etap: 4, adres: 'formy.html#wzory' },
    { id: 'wyzwanie', nazwa: 'Wyzwanie dnia', opis: 'zadanie na dziś', etap: 1, adres: 'wyzwanie.html' },
    { id: 'pusty', nazwa: 'Pusty look', opis: 'uzupełnisz potem', etap: 0, adres: null },
  ];
  const START_ID = new Set(STARTY.map((s) => s.id));

  const BLEDY = {
    baza: 'Pracownia nie ma tu dostępu do pamięci. Wyłącz tryb prywatny i spróbuj jeszcze raz.',
    miejsce: 'Na iPadzie brakuje miejsca. Zrób kopię zapasową i usuń stare pliki w Teczce.',
    zapis: 'Nie udało się zapisać looku. Spróbuj jeszcze raz.',
    wersja: 'Ta baza pochodzi z nowszej Pracowni. Zaktualizuj aplikację.',
    brak: 'Nie ma już tego looku. Wybierz look jeszcze raz.',
    start: 'Nie ma takiego punktu startu.',
    odnosnik: 'Tego zapisu nie da się dodać do looku.',
    limit: 'Ten look ma już ' + MAKS_ODNOSNIKOW + ' powiązań. Usuń któreś, zanim dodasz nowe.',
    obraz: 'Ten plik to nie obraz. Wybierz PNG albo JPG.',
    'za-duzy': 'Ten obraz jest za duży. Wybierz mniejszy plik.',
  };
  const blad = (kod, przyczyna) => Object.assign(new Error(BLEDY[kod] || kod), { kod, przyczyna });
  const komunikat = (e) => (e && BLEDY[e.kod]) || BLEDY.zapis;

  /* ---------------- drobne ---------------- */
  const noweId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ID_OK = /^[\w-]{1,64}$/;
  // id tylko z tekstu albo liczby: String(undefined) to też „poprawne” słowo
  const jestId = (x) => (typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x))) && ID_OK.test(String(x));
  const tekst = (x, n) => String(x == null ? '' : x).slice(0, n);
  const lista = (x) => (Array.isArray(x) ? x : []);
  const kopia = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
  const rowne = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const czytajLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const piszLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const naBlad = (e) => (e && e.name === 'QuotaExceededError' ? blad('miejsce', e) : e && e.kod ? e : blad('zapis', e));

  /* ---------------- IndexedDB ---------------- */
  // otwiera bazę bez zmiany wersji; gdy jej nie ma, nie zakłada pustej (przerywa upgrade) i zwraca null
  function otworzIstniejaca(nazwa) {
    return new Promise((res) => {
      let r; try { r = indexedDB.open(nazwa); } catch (e) { return res(null); }
      let nowa = false;
      r.onupgradeneeded = () => { nowa = true; try { r.transaction.abort(); } catch (e) { /* przerwany */ } };
      r.onsuccess = () => { const d = r.result; if (nowa) { d.close(); return res(null); } d.onversionchange = () => d.close(); res(d); };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); res(null); };
      r.onblocked = () => res(null);
    });
  }
  // otwiera bazę do zapisu z jawną wersją i zakłada brakujące magazyny
  function otworzDoZapisu(nazwa, wersja, zaloz) {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(blad('baza'));
      let r; try { r = indexedDB.open(nazwa, wersja); } catch (e) { return rej(blad('baza', e)); }
      r.onupgradeneeded = () => zaloz(r.result);
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res(d); };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); rej(r.error && r.error.name === 'VersionError' ? blad('wersja', r.error) : blad('baza', r.error)); };
      r.onblocked = () => rej(blad('baza'));
    });
  }
  const zalozLooki = (d) => { if (!d.objectStoreNames.contains(MAGAZYN)) d.createObjectStore(MAGAZYN, { keyPath: 'id' }).createIndex('kolekcja', 'kolekcja'); };
  const zalozKolekcje = (d) => { for (const s of ['kolekcje', 'obrazy']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); };
  const zadanie = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const koniec = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
  async function wszystkie(d, magazyn) {
    if (!d || !d.objectStoreNames.contains(magazyn)) return [];
    return (await zadanie(d.transaction(magazyn, 'readonly').objectStore(magazyn).getAll())) || [];
  }

  /* ---------------- kanały ---------------- */
  let kanal = null, kanalKol = null;
  try { kanal = new BroadcastChannel(KANAL); kanalKol = new BroadcastChannel(KANAL_KOL); } catch (e) { kanal = kanalKol = null; }
  function powiadom(msg, kolekcja) {
    try { if (kanal) kanal.postMessage(msg); } catch (e) { /* bez kanału */ }
    try { if (kolekcja && kanalKol) kanalKol.postMessage({ zmiana: kolekcja, z: 'looki' }); } catch (e) { /* bez kanału */ }
    try { window.dispatchEvent(new CustomEvent('looki', { detail: msg })); } catch (e) { /* stara przeglądarka */ }
  }
  // fn(detail) po każdej zmianie looków i kolekcji: w tej karcie (zdarzenie) i w innych (kanały)
  function sluchaj(fn) {
    const zd = (ev) => fn(ev.detail || {});
    const kl = (ev) => fn(ev.data || {});
    const kk = (ev) => fn(Object.assign({ kolekcja: true }, ev.data || {}));
    window.addEventListener('looki', zd);
    if (kanal) kanal.addEventListener('message', kl);
    if (kanalKol) kanalKol.addEventListener('message', kk);
    return () => { window.removeEventListener('looki', zd); if (kanal) kanal.removeEventListener('message', kl); if (kanalKol) kanalKol.removeEventListener('message', kk); };
  }

  /* ---------------- Plan kolekcji: odczyt i scalanie ---------------- */
  const DATA = /^\d{4}-\d{2}-\d{2}$/;
  // look z rekordu kolekcji w kształcie, który znają Plan kolekcji, Portfolio i Kalendarz; nieznane pola zostają
  function poprawLook(l) {
    const w = Object.assign({}, l);
    w.id = jestId(l.id) ? String(l.id) : null;
    w.nazwa = tekst(l.nazwa, 200);
    w.szkic = l.szkic && jestId(l.szkic) ? String(l.szkic) : null;
    w.ubrania = lista(l.ubrania).map((x) => tekst(x, 80));
    w.tkaniny = lista(l.tkaniny).map((x) => tekst(x, 120));
    w.etap = Math.max(0, Math.min(6, parseInt(l.etap, 10) || 0));
    w.termin = DATA.test(l.termin || '') ? l.termin : '';
    w.notatka = tekst(l.notatka, 2000);
    if (Array.isArray(l.reczne)) w.reczne = reczneDoZapisu(l.reczne).reczne; else delete w.reczne;
    return w;
  }
  function poprawKolekcje(k) {
    if (!k || typeof k !== 'object' || typeof k.id !== 'string') return null;
    return Object.assign({}, k, {
      nazwa: tekst(k.nazwa, 200), temat: tekst(k.temat, 2000), sezon: tekst(k.sezon, 120),
      termin: DATA.test(k.termin || '') ? k.termin : '',
      paleta: lista(k.paleta).filter((h) => /^#[0-9A-Fa-f]{6}$/.test(h)),
      looki: lista(k.looki).filter((l) => l && typeof l === 'object').map(poprawLook),
    });
  }
  // wszystkie kolekcje, tylko odczyt (bez zakładania bazy); kolejność jak w bazie (Plan kolekcji otwiera pierwszą)
  async function kolekcje() {
    if (!window.indexedDB) return [];
    const d = await otworzIstniejaca(BAZA_KOL); if (!d) return [];
    try { return (await wszystkie(d, 'kolekcje')).map(poprawKolekcje).filter(Boolean); } catch (e) { return []; } finally { d.close(); }
  }
  const biezacaKolekcja = () => { const v = czytajLS(LS_KOLEKCJA); return typeof v === 'string' ? v : null; };
  function wybierzKolekcje(wszystkie, id) {
    const chce = id || biezacaKolekcja();
    return wszystkie.find((k) => k.id === chce) || wszystkie[0] || null;
  }

  // Scalanie trójstronne rekordu kolekcji (naprawa zapisu Planu kolekcji): baza = stan, który karta ostatnio
  // przeczytała albo zapisała, lokalna = stan karty, zBazy = rekord w bazie w chwili zapisu. Pole, które karta zmieniła,
  // bierze się z karty, inne z bazy; looki łączone po id (dopisane gdzie indziej zostają, usunięte w karcie znikają),
  // nieznane pola looków (np. od innych narzędzi) zostają. Look zmieniony w karcie dostaje zmiana = teraz.
  function scal3(baza, lokalna, zBazy, teraz) {
    teraz = teraz || Date.now();
    if (!zBazy) return znakujZmienione(baza, kopia(lokalna), teraz);
    if (!baza) baza = zBazy;
    const wynik = kopia(zBazy);
    for (const k of new Set([...Object.keys(lokalna), ...Object.keys(baza)])) {
      if (k === 'looki' || k === 'zmiana') continue;
      if (!rowne(lokalna[k], baza[k])) { if (k in lokalna) wynik[k] = kopia(lokalna[k]); else delete wynik[k]; }
    }
    const L = lista(lokalna.looki), B = lista(baza.looki), D = lista(zBazy.looki);
    const mapa = (t) => new Map(t.filter((l) => l && l.id != null).map((l) => [String(l.id), l]));
    const mL = mapa(L), mB = mapa(B), mD = mapa(D);
    const looki = [];
    const scalLook = (b, l, d) => {
      if (!d) return kopia(l);                       // usunięty gdzie indziej, a tutaj jest: zostaje (praca karty)
      if (!b) return kopia(l);
      const w = kopia(d);
      for (const k of new Set([...Object.keys(l), ...Object.keys(b)])) {
        if (k === 'zmiana') continue;
        if (!rowne(l[k], b[k])) { if (k in l) w[k] = kopia(l[k]); else delete w[k]; }
      }
      return w;
    };
    for (const l of L) {
      if (!l || l.id == null) { looki.push(kopia(l)); continue; }
      const id = String(l.id), b = mB.get(id), d = mD.get(id);
      if (b && !d && rowne(b, l)) continue;            // usunięty gdzie indziej, tu bez zmian: znika
      const w = scalLook(b, l, d);
      if (!b || !rowne(b, l)) w.zmiana = teraz;
      looki.push(w);
    }
    // dopisane gdzie indziej (nie było ich w bazie karty): na koniec, w kolejności z bazy
    for (const d of D) if (d && d.id != null && !mL.has(String(d.id)) && !mB.has(String(d.id))) looki.push(kopia(d));
    wynik.looki = looki;
    wynik.zmiana = teraz;
    return wynik;
  }
  function znakujZmienione(baza, w, teraz) {
    const mB = new Map(lista(baza && baza.looki).filter((l) => l && l.id != null).map((l) => [String(l.id), l]));
    for (const l of lista(w.looki)) if (l && (!mB.has(String(l.id)) || !rowne(mB.get(String(l.id)), l))) l.zmiana = teraz;
    w.zmiana = teraz;
    return w;
  }

  // zmiana rekordu kolekcji jedną transakcją (odczyt, fn, zapis), więc nic, co zapisała inna karta, nie ginie
  async function zmienKolekcje(id, fn, opcje) {
    const d = await otworzDoZapisu(BAZA_KOL, WERSJA_KOL, zalozKolekcje);
    try {
      const tx = d.transaction(['kolekcje', 'obrazy'], 'readwrite');
      const s = tx.objectStore('kolekcje');
      let wynik = null, bladFn = null;
      const g = s.get(id);
      g.onsuccess = () => {
        try {
          const k = g.result; wynik = fn(k ? kopia(k) : null, tx.objectStore('obrazy'));
          if (wynik) { wynik.zmiana = Date.now(); s.put(wynik); }
        } catch (e) { bladFn = e; try { tx.abort(); } catch (x) { /* już po */ } }
      };
      try { await koniec(tx); } catch (e) { throw bladFn || naBlad(e); }
      if (wynik && !(opcje && opcje.cicho)) powiadom({ kolekcja: id }, id);
      return wynik;
    } finally { d.close(); }
  }

  /* ---------------- rekordy looków ---------------- */
  // odnośnik do istniejącego zapisu narzędzia: nigdy kopia danych, tylko adres zapisu
  //   baza:    {baza:'pracownia-…', magazyn, ref}       rekord IndexedDB (tablica Moodboardu, wpis Teczki, twój wzór…)
  //   lista:   {klucz, pole, ref, poId:'id'|'nazwa'}    rekord listy w localStorage (profil Wymiarów, model Wyceny…)
  //   adres:   {adres:'plik.html#…'}                    stan w adresie tej samej Pracowni (Wzory #k=, Rysunek #o=…)
  //   tkanina: {ref:<id z tkaniny.json>}
  const RODZAJE = new Set(['baza', 'lista', 'adres', 'tkanina']);
  const KLUCZ_APLIKACJI = /^(pracownia-|nzp\.|przeliczniki-|generator-sylwetki-|rysunek-techniczny-|wzory)/;
  const ADRES_OK = /^[a-z0-9-]+\.html(?:[?#][^\s]*)?$/;
  function poprawOdnosnik(o) {
    if (!o || typeof o !== 'object' || !RODZAJE.has(o.rodzaj)) return null;
    const narzedzie = /^[a-z0-9-]{1,40}$/.test(o.narzedzie || '') ? o.narzedzie : null;
    if (!narzedzie) return null;
    const etap = Number.isInteger(o.etap) && o.etap >= 1 && o.etap <= 6 ? o.etap : ETAP_NARZEDZIA[narzedzie];
    if (!etap) return null;
    const w = { id: jestId(o.id) ? String(o.id) : 'o' + noweId(), rodzaj: o.rodzaj, narzedzie, etap,
      podpis: tekst(o.podpis, 120), dodano: Number.isFinite(o.dodano) ? o.dodano : Date.now() };
    const ref = (typeof o.ref === 'string' || Number.isFinite(o.ref)) ? (typeof o.ref === 'string' ? o.ref.slice(0, 200) : o.ref) : null;
    if (o.rodzaj === 'baza') {
      if (!/^pracownia-[a-z0-9-]{1,40}$/.test(o.baza || '') || !/^[\w-]{1,40}$/.test(o.magazyn || '') || ref == null || ref === '') return null;
      Object.assign(w, { baza: o.baza, magazyn: o.magazyn, ref });
    } else if (o.rodzaj === 'lista') {
      if (!KLUCZ_APLIKACJI.test(o.klucz || '') || String(o.klucz).length > 80 || (o.pole != null && !/^[\w-]{1,40}$/.test(o.pole)) || ref == null || ref === '') return null;
      Object.assign(w, { klucz: o.klucz, pole: o.pole || null, poId: o.poId === 'nazwa' ? 'nazwa' : 'id', ref });
    } else if (o.rodzaj === 'adres') {
      const a = String(o.adres || '');
      if (a.length > 4000 || !ADRES_OK.test(a)) return null;
      w.adres = a;
    } else {
      if (typeof ref !== 'string' || !ID_OK.test(ref)) return null;
      w.ref = ref;
    }
    return w;
  }
  const kluczOdnosnika = (o) => [o.rodzaj, o.baza, o.magazyn, o.klucz, o.pole, o.ref, o.adres].map((x) => (x == null ? '' : String(x))).join('|');
  function poprawRekord(r) {
    if (!r || typeof r !== 'object' || !jestId(r.id)) return null;
    const odn = []; const byly = new Set();
    for (const o of lista(r.odnosniki)) { const p = poprawOdnosnik(o); if (p && !byly.has(kluczOdnosnika(p))) { byly.add(kluczOdnosnika(p)); odn.push(p); } }
    return Object.assign({}, r, {
      id: String(r.id), kolekcja: typeof r.kolekcja === 'string' ? r.kolekcja : null,
      start: START_ID.has(r.start) ? r.start : null,
      startDane: r.startDane && typeof r.startDane === 'object' ? r.startDane : null,
      odnosniki: odn.slice(0, MAKS_ODNOSNIKOW),
      utw: Number.isFinite(r.utw) ? r.utw : 0, zmiana: Number.isFinite(r.zmiana) ? r.zmiana : 0,
    });
  }
  async function rekordy() {
    if (!window.indexedDB) return new Map();
    const d = await otworzIstniejaca(BAZA); if (!d) return new Map();
    try { return new Map((await wszystkie(d, MAGAZYN)).map(poprawRekord).filter(Boolean).map((r) => [r.id, r])); }
    catch (e) { return new Map(); } finally { d.close(); }
  }
  async function zmienRekord(id, fn) {
    const d = await otworzDoZapisu(BAZA, WERSJA, zalozLooki);
    try {
      const tx = d.transaction(MAGAZYN, 'readwrite'); const s = tx.objectStore(MAGAZYN);
      let wynik, bladFn = null;
      const g = s.get(id);
      g.onsuccess = () => {
        try {
          wynik = fn(g.result ? poprawRekord(g.result) : null);
          if (wynik && wynik.usun) s.delete(id);
          else if (wynik && wynik.rekord) { wynik.rekord.zmiana = Date.now(); s.put(wynik.rekord); }
        } catch (e) { bladFn = e; try { tx.abort(); } catch (x) { /* już po */ } }
      };
      try { await koniec(tx); } catch (e) { throw bladFn || naBlad(e); }
      return wynik;
    } finally { d.close(); }
  }
  const nowyRekord = (id, kolekcja) => ({ id, kolekcja, start: null, startDane: null, odnosniki: [], utw: Date.now(), zmiana: Date.now() });

  /* ---------------- czy zapis jeszcze istnieje ---------------- */
  // sprawdza odnośniki partiami: każdą cudzą bazę otwiera raz (bez zakładania), localStorage czyta raz na klucz
  async function sprawdzacz(odnosniki) {
    const bazy = new Map(), ls = new Map(), wynik = new Map();
    for (const o of odnosniki) {
      if (o.rodzaj === 'baza') { if (!bazy.has(o.baza)) bazy.set(o.baza, []); bazy.get(o.baza).push(o); }
      else if (o.rodzaj === 'lista') {
        if (!ls.has(o.klucz)) { let v = null; try { v = JSON.parse(localStorage.getItem(o.klucz)); } catch (e) { v = null; } ls.set(o.klucz, v); }
        const v = ls.get(o.klucz), t = o.pole ? (v && v[o.pole]) : v;
        wynik.set(o.id, Array.isArray(t) && t.some((x) => x && x[o.poId] === o.ref));
      } else wynik.set(o.id, true);
    }
    for (const [nazwa, lis] of bazy) {
      const d = window.indexedDB ? await otworzIstniejaca(nazwa) : null;
      for (const o of lis) {
        let jest = false;
        if (d && d.objectStoreNames.contains(o.magazyn)) { try { jest = (await zadanie(d.transaction(o.magazyn, 'readonly').objectStore(o.magazyn).count(o.ref))) > 0; } catch (e) { jest = false; } }
        wynik.set(o.id, jest);
      }
      if (d) d.close();
    }
    return (o) => wynik.get(o.id) !== false;
  }

  /* ---------------- etap looku ---------------- */
  // Etap liczy się z danych, nie z ręcznego wyboru: etap „ma dane”, gdy ma choć jedno źródło. Źródła:
  //   Plan kolekcji: szkic (Rysunek), tkaniny (Materiał), ręczne oznaczenia (reczne, a bez nich dawny look.etap);
  //   start looku: wyzwanie dnia (Pomysł), wybrana forma (Forma);
  //   odnośniki do zapisów narzędzi, które jeszcze istnieją (etap z ETAP_NARZEDZIA).
  // Kolejność jest dowolna, więc pasek pokazuje każdy etap osobno; nastepny = pierwszy etap bez danych.
  function etapy(look, rekord, istnieje) {
    const zr = ETAPY.map(() => []);
    if (look.szkic) zr[1].push({ skad: 'kolekcja', co: 'szkic' });
    if (look.tkaniny.length) zr[2].push({ skad: 'kolekcja', co: 'tkaniny', ile: look.tkaniny.length });
    const reczne = reczneOznaczenia(look);
    for (const r of reczne) zr[r.i].push({ skad: 'kolekcja', co: 'recznie', dawne: r.dawne.slice() });
    if (rekord && rekord.start === 'wyzwanie' && rekord.startDane && rekord.startDane.tekst) zr[0].push({ skad: 'start', co: 'wyzwanie' });
    if (rekord && rekord.start === 'forma' && rekord.startDane && rekord.startDane.forma) zr[3].push({ skad: 'start', co: 'forma', forma: rekord.startDane.forma });
    for (const o of rekord ? rekord.odnosniki : []) if (!istnieje || istnieje(o)) zr[o.etap - 1].push({ skad: 'odnosnik', id: o.id, narzedzie: o.narzedzie, podpis: o.podpis });
    const et = ETAPY.map((e, i) => Object.assign({}, e, { ma: zr[i].length > 0, zrodla: zr[i] }));
    let ostatni = -1; et.forEach((e, i) => { if (e.ma) ostatni = i; });
    const nastepny = et.findIndex((e) => !e.ma);
    const r = new Set(reczne.map((x) => x.i));
    et.forEach((e, i) => { e.recznie = r.has(i); e.zDanych = zr[i].some((z) => z.co !== 'recznie'); });
    return { etapy: et, gotowe: et.filter((e) => e.ma).length, ostatni, nastepny: nastepny < 0 ? null : nastepny, uszyty: r.has(5) };
  }
  // etapy looku z Planu kolekcji tak, jak liczy je lista: pola looku z karty (także niezapisane) + start i odnośniki
  // z looku listy (Looki.lista / wez: start, startDane, odnosniki z polem jest); bez niego tylko pola Planu kolekcji
  function etapyLooku(lookPlanu, zListy) {
    const l = poprawLook(lookPlanu || {});
    const rek = zListy ? { start: zListy.start || null, startDane: zListy.startDane || null, odnosniki: lista(zListy.odnosniki) } : null;
    return etapy(l, rek, (o) => o.jest !== false);
  }
  function zlozLook(k, l, nr, rekord, istnieje) {
    const e = etapy(l, rekord, istnieje);
    return {
      id: l.id, kolekcja: k.id, kolekcjaNazwa: k.nazwa, nr, nazwa: l.nazwa, szkic: l.szkic, ubrania: l.ubrania.slice(), tkaniny: l.tkaniny.slice(),
      termin: l.termin, notatka: l.notatka, etapStary: l.etap, start: rekord ? rekord.start : null, startDane: rekord ? kopia(rekord.startDane) : null,
      odnosniki: rekord ? rekord.odnosniki.map((o) => Object.assign({ jest: !istnieje || istnieje(o) }, o)) : [],
      etapy: e.etapy, gotowe: e.gotowe, ostatni: e.ostatni, nastepny: e.nastepny, uszyty: e.uszyty, reczne: Array.isArray(l.reczne) ? l.reczne.slice() : null,
      zmiana: Math.max(Number(l.zmiana) || 0, rekord ? rekord.zmiana : 0),
    };
  }

  /* ---------------- API: odczyt ---------------- */
  // looki jednej kolekcji (domyślnie bieżącej z Planu kolekcji), w kolejności z planu; tylko odczyt, niczego nie zakłada
  async function listaLookow(kolekcjaId, opcje) {
    const wszystkieK = await kolekcje(); const k = wybierzKolekcje(wszystkieK, kolekcjaId);
    if (!k) return [];
    const rek = await rekordy();
    const odn = []; for (const l of k.looki) { const r = l.id && rek.get(l.id); if (r) odn.push(...r.odnosniki); }
    const istnieje = opcje && opcje.bezSprawdzania ? null : await sprawdzacz(odn);
    return k.looki.map((l, i) => zlozLook(k, l, i + 1, l.id ? rek.get(l.id) || null : null, istnieje));
  }
  async function wez(id) {
    if (!jestId(id)) return null;
    for (const k of await kolekcje()) {
      const i = k.looki.findIndex((l) => l.id === id); if (i < 0) continue;
      const r = (await rekordy()).get(id) || null;
      return zlozLook(k, k.looki[i], i + 1, r, await sprawdzacz(r ? r.odnosniki : []));
    }
    return null;
  }
  async function gdzieLook(id) {
    for (const k of await kolekcje()) if (k.looki.some((l) => l.id === id)) return k.id;
    return null;
  }

  /* ---------------- API: zapis ---------------- */
  // „Dodaj do looku”: odnośnik do istniejącego zapisu narzędzia. Ten sam zapis drugi raz: juz = true, bez zmian.
  async function dodaj(lookId, odnosnik) {
    const o = poprawOdnosnik(odnosnik); if (!o) throw blad('odnosnik');
    const kol = await gdzieLook(lookId); if (!kol) throw blad('brak');
    const w = await zmienRekord(lookId, (r) => {
      const rek = r || nowyRekord(lookId, kol); rek.kolekcja = kol;
      const k = kluczOdnosnika(o), jest = rek.odnosniki.find((x) => kluczOdnosnika(x) === k);
      if (jest) {
        if (o.podpis && o.podpis !== jest.podpis) { jest.podpis = o.podpis; return { rekord: rek, odnosnik: jest, juz: true }; }
        return { odnosnik: jest, juz: true };
      }
      if (rek.odnosniki.length >= MAKS_ODNOSNIKOW) throw blad('limit');
      rek.odnosniki.push(o);
      return { rekord: rek, odnosnik: o, juz: false };
    });
    if (w.rekord) powiadom({ zmiana: lookId, dodano: w.odnosnik.id });
    return { odnosnik: w.odnosnik, juz: w.juz };
  }
  async function usunOdnosnik(lookId, odnId) {
    if (!jestId(lookId)) return false;
    const w = await zmienRekord(lookId, (r) => {
      if (!r) return null; const n = r.odnosniki.length;
      r.odnosniki = r.odnosniki.filter((o) => o.id !== odnId);
      return r.odnosniki.length === n ? null : { rekord: r };
    });
    if (w) powiadom({ zmiana: lookId, usunieto: odnId });
    return !!w;
  }
  // usuwa rekord looku (start i odnośniki); sam look usuwa Plan kolekcji. Zapisów narzędzi nie rusza.
  async function usun(lookId) {
    if (!jestId(lookId) || !window.indexedDB) return false;
    const d = await otworzIstniejaca(BAZA); if (!d) return false; d.close();
    await zmienRekord(lookId, () => ({ usun: true }));
    powiadom({ usunieto: lookId });
    return true;
  }

  // nowy look z arkusza „Nowy look”: zapis w Planie kolekcji (jedna transakcja na rekord kolekcji) + rekord looku.
  // opcje: {kolekcja, nazwa, start, plik (start 'szkic': zdjęcie szkicu, trafia do szkiców kolekcji),
  //         tablica (start 'moodboard': id tablicy), tablicaNazwa, forma (start 'forma': id wzoru z Form), formaNazwa,
  //         wyzwanie (start 'wyzwanie': wynik WyzwanieDnia.dzis(); bez niego bierze dzisiejsze, gdy moduł jest)}
  async function utworz(opcje) {
    opcje = opcje || {};
    const start = opcje.start || 'pusty'; if (!START_ID.has(start)) throw blad('start');
    let startDane = null, nazwa = tekst(opcje.nazwa, 60).trim(), notatka = '', ubrania = [], odnosniki = [];
    if (start === 'wyzwanie') {
      const w = opcje.wyzwanie || (window.WyzwanieDnia && WyzwanieDnia.dzis ? WyzwanieDnia.dzis() : null);
      if (w && w.tekst) {
        const cz = w.czesci || {};
        startDane = { tekst: tekst(w.tekst, 600), data: tekst(w.data, 10), seed: Number.isFinite(w.seed) ? w.seed : null,
          ubranie: tekst(cz.ubranie, 80), kolor: cz.kolor && /^#[0-9A-Fa-f]{6}$/.test(cz.kolor.hex || '') ? { nazwa: tekst(cz.kolor.nazwa, 60), hex: cz.kolor.hex } : null };
        if (!nazwa && startDane.ubranie) nazwa = (startDane.ubranie.charAt(0).toUpperCase() + startDane.ubranie.slice(1) + (startDane.kolor ? ' ' + startDane.kolor.nazwa.toLowerCase() : '')).slice(0, 60);
        if (startDane.ubranie) ubrania = [startDane.ubranie];
        notatka = startDane.tekst;
      }
    }
    if (start === 'forma' && opcje.forma) {
      if (!/^[a-z0-9-]{1,40}$/.test(opcje.forma)) throw blad('start');
      startDane = { forma: opcje.forma, nazwa: tekst(opcje.formaNazwa, 60) };
      odnosniki.push(poprawOdnosnik({ rodzaj: 'adres', narzedzie: 'formy', adres: 'formy.html#wzory', podpis: startDane.nazwa || opcje.forma }));
    }
    if (start === 'moodboard' && opcje.tablica != null) {
      const o = poprawOdnosnik({ rodzaj: 'baza', narzedzie: 'moodboard', baza: 'pracownia-moodboard', magazyn: 'tablice', ref: String(opcje.tablica), podpis: opcje.tablicaNazwa });
      if (o) odnosniki.push(o);
    }
    let obraz = null;
    if (start === 'szkic' && opcje.plik) obraz = await przygotujObraz(opcje.plik);

    const id = noweId(), teraz = Date.now();
    const look = { id, nazwa, szkic: obraz ? 'z' + id : null, ubrania, tkaniny: [], etap: 0, termin: '', notatka, zmiana: teraz };
    // kolekcja: wskazana, bieżąca albo pierwsza; bez żadnej zakłada „Moja kolekcja” jak Plan kolekcji
    const wszystkieK = await kolekcje();
    let k = wybierzKolekcje(wszystkieK, opcje.kolekcja);
    let kolId = k ? k.id : noweId();
    const nowa = !k;
    await zmienKolekcje(kolId, (rec, obrazy) => {
      if (!rec) {
        if (!nowa) throw blad('brak');
        rec = { id: kolId, nazwa: 'Moja kolekcja', temat: '', sezon: '', termin: '', paleta: [], looki: [], utw: teraz, zmiana: teraz };
      }
      if (!Array.isArray(rec.looki)) rec.looki = [];
      if (obraz) obrazy.put({ id: look.szkic, buf: obraz.buf, typ: obraz.typ, w: obraz.w, h: obraz.h });
      rec.looki.push(look);
      return rec;
    }, { cicho: true });
    if (nowa) piszLS(LS_KOLEKCJA, kolId);
    const rek = Object.assign(nowyRekord(id, kolId), { start, startDane, odnosniki: odnosniki.filter(Boolean) });
    await zmienRekord(id, () => ({ rekord: rek }));
    ustawBiezacy(id);
    powiadom({ dodano: id, kolekcja: kolId }, kolId);
    const s = STARTY.find((x) => x.id === start);
    return { look: await wez(id), adres: s.adres };
  }

  // obraz szkicu: przez płótno (bez EXIF i metadanych), dłuższy bok ≤2400 px, jak szkice w Planie kolekcji
  async function przygotujObraz(plik) {
    if (!plik || (plik.type && !/^image\//.test(plik.type))) throw blad('obraz');
    if (plik.size > MAKS_PLIK) throw blad('za-duzy');
    let b;
    try { b = window.createImageBitmap ? await createImageBitmap(plik) : await obrazZBloba(plik); }
    catch (e) { try { b = await obrazZBloba(plik); } catch (x) { throw blad('obraz', x); } }
    const w0 = b.width || b.naturalWidth, h0 = b.height || b.naturalHeight, s = Math.min(1, MAKS_BOK / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * s)); c.height = Math.max(1, Math.round(h0 * s));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const typ = /png|webp|gif/.test(plik.type || '') ? 'image/png' : 'image/jpeg';
    if (typ === 'image/jpeg') { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(b, 0, 0, c.width, c.height); if (b.close) b.close();
    const blob = await new Promise((r) => { try { c.toBlob(r, typ, 0.9); } catch (e) { r(null); } });
    const w = c.width, h = c.height; c.width = c.height = 0;
    if (!blob) throw blad('za-duzy');
    return { buf: await blob.arrayBuffer(), typ, w, h };
  }
  function obrazZBloba(blob) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(blob); const i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('obraz')); }; i.src = u; });
  }

  // migracja: looki bez poprawnego id (bardzo stare albo ręcznie poprawione rekordy) dostają id, żeby dało się
  // je łączyć z zapisami narzędzi. Nic innego się nie zmienia. Bez bazy nic nie robi. Zwraca liczbę poprawionych looków.
  async function migruj() {
    let n = 0;
    for (const k of await kolekcje()) {
      if (k.looki.every((l) => l.id)) continue;
      await zmienKolekcje(k.id, (rec) => {
        if (!rec) return null; let m = 0;
        rec.looki = lista(rec.looki).map((l) => {
          if (!l || typeof l !== 'object' || jestId(l.id)) return l;
          m++; return Object.assign({}, l, { id: noweId() + m });
        });
        n += m; return m ? rec : null;
      });
    }
    return n;
  }

  /* ---------------- bieżący look (kontekst narzędzi) ---------------- */
  // look, w którym pracuje użytkowniczka; „Dodaj do looku” w narzędziu proponuje go pierwszy. Stan urządzenia.
  function biezacy() { const v = czytajLS(LS_LOOK); return v && typeof v === 'object' && jestId(v.id) ? String(v.id) : null; }
  function ustawBiezacy(id) {
    if (id == null) { try { localStorage.removeItem(LS_LOOK); } catch (e) { /* bez pamięci */ } return true; }
    return jestId(id) && piszLS(LS_LOOK, { id: String(id), kiedy: Date.now() });
  }

  /* ---------------- gotowe odnośniki dla narzędzi ---------------- */
  const odnosnik = {
    teczka: (wpis) => ({ rodzaj: 'baza', narzedzie: wpis.narzedzie, baza: 'pracownia-teczka', magazyn: 'wpisy', ref: wpis.id, podpis: wpis.nazwa }),
    moodboard: (id, nazwa) => ({ rodzaj: 'baza', narzedzie: 'moodboard', baza: 'pracownia-moodboard', magazyn: 'tablice', ref: id, podpis: nazwa }),
    wzor: (id, nazwa) => ({ rodzaj: 'baza', narzedzie: 'generator-wzorow', baza: 'pracownia-moje-wzory', magazyn: 'wzory', ref: id, podpis: nazwa }),
    projektor: (id, nazwa) => ({ rodzaj: 'baza', narzedzie: 'projektor', baza: 'pracownia-projektor', magazyn: 'projekty', ref: id, podpis: nazwa }),
    portfolio: (id, nazwa) => ({ rodzaj: 'baza', narzedzie: 'portfolio', baza: 'pracownia-portfolio', magazyn: 'portfolia', ref: id, podpis: nazwa }),
    profil: (id, nazwa) => ({ rodzaj: 'lista', narzedzie: 'pomiary', klucz: 'pracownia-pomiary', pole: 'profile', ref: id, podpis: nazwa }),
    model: (id, nazwa) => ({ rodzaj: 'lista', narzedzie: 'wycena', klucz: 'pracownia-wycena', pole: 'modele', ref: id, podpis: nazwa }),
    rysunek: (nazwa) => ({ rodzaj: 'lista', narzedzie: 'rysunek-techniczny', klucz: 'rysunek-techniczny-v1', pole: 'projekty', poId: 'nazwa', ref: nazwa, podpis: nazwa }),
    tkanina: (id, nazwa) => ({ rodzaj: 'tkanina', narzedzie: 'tkaniny', ref: id, podpis: nazwa }),
    adres: (narzedzie, adres, podpis) => ({ rodzaj: 'adres', narzedzie, adres, podpis }),
  };

  window.Looki = {
    lista: listaLookow, wez, kolekcje, dodaj, usunOdnosnik, usun, utworz, migruj,
    biezacy, ustawBiezacy, sluchaj, odnosnik, komunikat,
    // dla Planu kolekcji i testów
    scal3, zmienKolekcje, poprawLook, poprawOdnosnik, etapy, etapyLooku, reczneOznaczenia, reczneDoZapisu,
    ETAPY, STARTY, STARE_ETAPY, ETAP_NARZEDZIA, BLEDY, BAZA, WERSJA, BAZA_KOL, KANAL, KANAL_KOL, LS_LOOK, MAKS_ODNOSNIKOW,
  };
})();
