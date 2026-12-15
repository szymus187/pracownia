// Skróty do aplikacji na iPadzie, wspólny zapis plików i Teczka (historia wszystkiego, co wyszło z narzędzi).
// Adresy odczytane z zainstalowanych aplikacji (28.11.2026); otwarcie Procreate sprawdzone na iPadzie:
// Safari pyta „Otworzyć w Procreate?”, potem aplikacja startuje.
//
// Użycie:
//   <div class="przyciski" data-aplikacje="procreate,affinity,canva"></div>
//   <script src="aplikacje.js"></script>
//
// API (wszystko na window.Aplikacje):
//   otworz(id)                         otwiera aplikację z LISTA
//   wyslij(blob, nazwa, meta?)         → Promise<boolean>
//       Arkusz udostępniania iOS („Procreate”, „Affinity”, „Zapisz w Plikach”), a gdy przeglądarka nie umie
//       udostępniać plików: zwykłe pobranie. Przy okazji zapisuje plik w Teczce (IndexedDB 'pracownia-teczka').
//       Wynik jest ZGODNY WSTECZ: true = arkusz się otworzył (udostępniono albo anulowano), false = plik pobrany.
//       Szczegół ('udostepniono' | 'anulowano' | 'pobrano') jest w Aplikacje.ostatniWynik zaraz po await,
//       albo jako wynik wyslijPlik(). Anulowanie zostaje truthy celowo: strony, które piszą
//       toast(ok ? 'Zapisano' : 'Pobrano'), nie mogą po zamknięciu arkusza twierdzić, że plik się pobrał.
//       Strona, która chce milczeć po anulowaniu, sprawdza: if (Aplikacje.ostatniWynik === 'anulowano') return;
//   wyslijPlik(blob, nazwa, meta?)     → Promise<'udostepniono'|'anulowano'|'pobrano'>  (to samo, wynik tekstem)
//       Poza anulowaniem dolicza punkty i podbija licznik plików od ostatniej kopii ('pracownia-kopia-zmiany').
//   mozeWyslac()                       → boolean  czy jest arkusz udostępniania (to samo sprawdzenie co przyciskWysylki)
//   adresWznow(u)                      → bezpieczny adres „Otwórz ponownie” z meta.wznow ('' = brak): względny i bezwzględny
//                                        z tej Pracowni bez zmian, bezwzględny spod innego adresu (kopia z innego hosta) przeniesiony
//                                        tutaj, jeśli to strona Pracowni; obcy plik albo inny protokół → ''
//   etykiety(korzen = document)        w przyciskach [data-wyslij] zamienia początkowe „Wyślij” na „Pobierz”, gdy arkusza
//                                        nie ma (komputer). Woła się samo po DOMContentLoaded; strona woła je znowu
//                                        po dorysowaniu przycisków. Słownik czasowników: DESIGN.md, „Teksty”.
//   komunikat(wynik, co, plik?)        → tekst toastu po wysyłce: 'udostepniono' → „Wysłano {co}”,
//                                        'pobrano' → „Pobieram {co}. Plik trafi do folderu Pobrane w Plikach.”, 'anulowano' → ''
//                                        Z nazwą pliku .swatches, .brush, .brushset albo .ase toast mówi, co zrobić w Plikach:
//                                        Procreate i Affinity nie mają tych plików w arkuszu (iPadOS 27). Dotknięcie pliku Procreate
//                                        wgrywa go; .ase Affinity bierze tylko z panelu Swatches (dotknięty .ase otworzy Procreate).
//   zapiszDoTeczki(blob, nazwa, meta?) → Promise<id|null>  tylko zapis w Teczce, bez arkusza i bez pobrania
//                                        (np. dla plików, które narzędzie pobiera samo). Nigdy nie rzuca.
//   meta (wszystko opcjonalne):
//       wznow     adres względny, który otwiera narzędzie w tym samym stanie, np. 'generator-wzorow.html#k=…' (bez location.origin)
//       tagi      ['jesień', 'zaliczenie']
//       opis      krótki opis wyniku (np. „Pepitka, 3 kolory”)
//       narzedzie identyfikator narzędzia; domyślnie nazwa pliku strony z location.pathname bez .html
//       teczka    false = nie zapisuj w Teczce (np. „Wyślij ponownie” z samej Teczki, żeby nie było duplikatu)
//   teczka                             API Teczki dla teczka.html (lista, liczba, wpis, plik, zmien, usun, zajete, limit,
//                                        przytnij, wyczyscStare, miniatura, LIMIT_PLIKU, LIMIT_RAZEM)
//
// Teczka: wpis {id, kiedy, narzedzie, narzedzieNazwa, strona, nazwa, typ, rozmiar, oryginal, zaDuzy,
//   miniatura (Blob JPEG ≤ 400 px albo null), mW, mH, mRozmiar, tagi, notatka, opis, wznow}. Oryginał leży
//   osobno (magazyn 'pliki'), żeby lista ładowała tylko miniatury. Oryginały do 25 MB; większe zostają jako
//   sama miniatura. Gdy całość przekroczy limit (300 MB albo połowa przydziału przeglądarki), najstarsze
//   oryginały są zdejmowane (miniatura, notatka i tagi zostają). Ten sam plik z tego samego narzędzia w ciągu
//   10 minut (np. po anulowaniu i ponownej próbie) odświeża istniejący wpis zamiast dodawać nowy.
//   W bazie pliki i miniatury są zapisane jako ArrayBuffer + typ (nie Blob); lista() i wpis() oddają miniaturę jako Blob.
//   Miniatura PDF powstaje dopiero w Teczce (pdf.js nie ładuje się na stronach narzędzi).
(function () {
  const LISTA = {
    procreate: { nazwa: "Procreate", url: "si.savage.procreate://" },
    // jedna aplikacja „Affinity” od Canvy (com.canva.affinity) zastąpiła Designera 2 i Photo 2; schemat z iPada, czy otwiera aplikację: niesprawdzone
    affinity: { nazwa: "Affinity", url: "affinityinbound://" },
    canva: { nazwa: "Canva", url: "canvaeditor://" },
    goodnotes: { nazwa: "Goodnotes", url: "goodnotes://" },
    pinterest: { nazwa: "Pinterest", url: "pinterest://" },
    photoshop: { nazwa: "Photoshop", url: "adbps://" },
    pliki: { nazwa: "Pliki", url: "shareddocuments://" },
  };

  // nazwy narzędzi w Teczce (strona bez .html → nazwa)
  const NARZEDZIA = {
    // te same nazwy co wiersze ekranu startowego; „narzedzia” zostaje dla starych wpisów Teczki (sprzed rozbioru Narzędzi)
    "generator-sylwetki": "Sylwetka", "generator-wzorow": "Wzory", formy: "Formy",
    "rysunek-techniczny": "Rysunek techniczny", ilustracja: "Ilustracja modowa", kolory: "Kolory",
    przymierzalnia: "Przymierzalnia 3D",
    moodboard: "Moodboard", kolekcja: "Plan kolekcji", portfolio: "Portfolio", "wykroje-a4": "Druk wykroju na A4",
    narzedzia: "Narzędzia", wyzwanie: "Wyzwanie dnia", marka: "Metki", wycena: "Wycena",
    pomiary: "Wymiary", przeliczniki: "Przeliczniki", tkaniny: "Tkaniny", szwy: "Szwy i wykończenia",
    inspiracje: "Inspiracje", "plan-30-dni": "Plan na 30 dni", index: "Pracownia", teczka: "Teczka",
    kalendarz: "Kalendarz", uklad: "Układ na tkaninie", skan: "Skan szkicu", pakiet: "Pakiet na iPada", instalacja: "Jak zainstalować",
    gry: "Gry", kopia: "Kopia zapasowa", diagnostyka: "Diagnostyka", projektor: "Projektor",
  };
  const BAZA = (document.currentScript && document.currentScript.src) || document.baseURI;

  // Adres „Otwórz ponownie” (wznow) z wpisu Teczki. Nowe wpisy mają adres względny ('formy.html#…'); stare z Wzorów,
  // Sylwetki, Rysunku, Form i Układu mają bezwzględny (location.origin), który po przywróceniu kopii pod innym adresem
  // (inny host, port albo folder) wskazywałby poprzednią instalację. Taki adres, jeśli prowadzi do strony Pracowni,
  // otwiera się względnie tutaj (ścieżka, ?, # bez zmian); obcy plik, inny protokół albo śmieci dają ''.
  const STRONY = new Set(Object.keys(NARZEDZIA).concat(["look", "nauka", "nowosci", "slownik", "szuflada"]));
  const KATALOG = new URL(".", BAZA);
  function adresWznow(u) {
    if (!u) return "";
    let a;
    try { a = new URL(String(u), location.href); } catch (e) { return ""; }
    if (!/^https?:$/.test(a.protocol)) return "";
    if (a.origin === location.origin && a.pathname.startsWith(KATALOG.pathname)) return a.href;
    const plik = a.pathname.split("/").pop() || "index.html";
    const m = /^([a-z0-9-]+)\.html$/.exec(plik);
    if (!m || !STRONY.has(m[1])) return "";
    return new URL(plik + a.search + a.hash, KATALOG).href;
  }

  function otworz(id) {
    const a = LISTA[id];
    if (a) location.href = a.url;
  }

  /* ---------------- Teczka: IndexedDB ---------------- */
  const MB = 1024 * 1024;
  const T = { DB: "pracownia-teczka", LIMIT_PLIKU: 25 * MB, LIMIT_RAZEM: 300 * MB, MAX_WPISOW: 2000, MINIATURA: 400, DUPLIKAT_MS: 10 * 60 * 1000 };
  let dbObietnica = null;
  function baza() {
    if (!dbObietnica) {
      dbObietnica = new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error("brak IndexedDB"));
        const r = indexedDB.open(T.DB, 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains("wpisy")) d.createObjectStore("wpisy", { keyPath: "id" }).createIndex("kiedy", "kiedy");
          if (!d.objectStoreNames.contains("pliki")) d.createObjectStore("pliki", { keyPath: "id" });
        };
        r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); dbObietnica = null; }; res(d); };
        r.onerror = (ev) => {
          // baza w wyższej wersji (np. po przywróceniu starej, błędnej kopii): otwórz ją taką, jaka jest, jeśli ma oba magazyny
          if (r.error && r.error.name === "VersionError") {
            if (ev && ev.preventDefault) ev.preventDefault();
            const r2 = indexedDB.open(T.DB);
            r2.onsuccess = () => {
              const d = r2.result;
              if (!d.objectStoreNames.contains("wpisy") || !d.objectStoreNames.contains("pliki")) { d.close(); return rej(r.error); }
              d.onversionchange = () => { d.close(); dbObietnica = null; }; res(d);
            };
            r2.onerror = () => rej(r2.error);
            return;
          }
          rej(r.error);
        };
        r.onblocked = () => rej(new Error("baza zablokowana"));
      });
      dbObietnica.catch(() => { dbObietnica = null; });
    }
    return dbObietnica;
  }
  // tx(['wpisy'], 'readwrite', (s) => s.wynik(s.wpisy.get(id))) → Promise z wynikiem żądania podanego do s.wynik
  async function tx(magazyny, tryb, fn) {
    const d = await baza();
    return new Promise((res, rej) => {
      const t = d.transaction(magazyny, tryb), s = {};
      let wynik;
      magazyny.forEach((m) => { s[m] = t.objectStore(m); });
      s.wynik = (req) => { req.onsuccess = () => { wynik = req.result; }; return req; };
      fn(s);
      t.oncomplete = () => res(wynik);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error("przerwano"));
    });
  }
  // Pliki i miniatury leżą w bazie jako ArrayBuffer + typ, nie jako Blob: tak jak w Planie kolekcji i Portfolio
  // (Bloby w IndexedDB bywały zawodne w starszym Safari, a WebKit poza Apple ich nie zapisuje).
  // Na zewnątrz wpis ma pole `miniatura` jako Blob (albo null).
  const zBufora = new WeakMap();
  function zOdczytu(w) {
    if (!w) return w;
    let m = null;
    if (w.mBuf) { m = new Blob([w.mBuf], { type: w.mTyp || "image/jpeg" }); zBufora.set(m, w.mBuf); }
    return Object.assign(w, { miniatura: m });
  }
  async function doZapisu(w) {
    const r = Object.assign({}, w);
    delete r.miniatura;
    if (w.miniatura instanceof Blob) { r.mBuf = zBufora.get(w.miniatura) || (await w.miniatura.arrayBuffer()); r.mTyp = w.miniatura.type || "image/jpeg"; }
    else r.mBuf = null;
    return r;
  }
  const lista = () => tx(["wpisy"], "readonly", (s) => s.wynik(s.wpisy.getAll())).then((w) => (w || []).map(zOdczytu).sort((a, b) => b.kiedy - a.kiedy));
  const liczba = () => tx(["wpisy"], "readonly", (s) => s.wynik(s.wpisy.count()));
  const wpis = (id) => tx(["wpisy"], "readonly", (s) => s.wynik(s.wpisy.get(id))).then(zOdczytu);
  const plik = (id) => tx(["pliki"], "readonly", (s) => s.wynik(s.pliki.get(id)))
    .then((p) => (p && p.buf ? new Blob([p.buf], { type: p.typ || "application/octet-stream" }) : null));
  // Odczyt i zapis w JEDNEJ transakcji: równoległe zmiany jednego wpisu (notatka, tag, miniatura) nie gubią się nawzajem.
  // Miniatura (Blob) jest zamieniana na ArrayBuffer przed transakcją, bo w niej nie wolno czekać.
  async function zmien(id, zmiany) {
    const z = Object.assign({}, zmiany);
    let mini;
    if ("miniatura" in z) {
      mini = z.miniatura instanceof Blob ? { buf: zBufora.get(z.miniatura) || (await z.miniatura.arrayBuffer()), typ: z.miniatura.type || "image/jpeg" } : null;
      delete z.miniatura;
    }
    let rekord = null;
    await tx(["wpisy"], "readwrite", (s) => {
      const q = s.wpisy.get(id);
      q.onsuccess = () => {
        if (!q.result) return;
        rekord = Object.assign({}, q.result, z, { id });
        delete rekord.miniatura;
        if (mini !== undefined) { rekord.mBuf = mini ? mini.buf : null; if (mini) rekord.mTyp = mini.typ; }
        s.wpisy.put(rekord);
      };
    });
    if (!rekord) return null;
    oglos({ zmiana: id });
    return zOdczytu(Object.assign({}, rekord));
  }
  // wpisy z ostatnich `ms` (indeks „kiedy”): bez czytania całej Teczki z miniaturami
  const ostatnie = (ms) => tx(["wpisy"], "readonly", (s) => s.wynik(s.wpisy.index("kiedy").getAll(IDBKeyRange.lowerBound(Date.now() - ms)))).then((w) => w || []);
  async function usun(id) {
    await tx(["wpisy", "pliki"], "readwrite", (s) => { s.wpisy.delete(id); s.pliki.delete(id); });
    oglos({ usunieto: id });
  }
  // zdejmuje oryginał, zostawia wpis z miniaturą
  async function bezOryginalu(w) {
    const zapis = await doZapisu(Object.assign({}, w, { oryginal: false, zdjetyOryginal: Date.now() }));
    await tx(["wpisy", "pliki"], "readwrite", (s) => { s.pliki.delete(w.id); s.wpisy.put(zapis); });
  }

  const liczBajty = (w) => (w.oryginal ? w.rozmiar || 0 : 0) + (w.mRozmiar || 0);
  // czy przycinanie może być potrzebne: usage z navigator.storage obejmuje Teczkę (i resztę strony), więc gdy
  // usage ≤ limit, Teczka na pewno się mieści; liczba wpisów z count() bez czytania rekordów
  async function moze(limitBajtow) {
    try {
      if ((await liczba()) >= T.MAX_WPISOW) return true;
      if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e && typeof e.usage === "number") return e.usage > limitBajtow; }
    } catch (e) {}
    return true;
  }
  async function limit() {
    let l = T.LIMIT_RAZEM;
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        if (e && e.quota) l = Math.min(l, Math.floor(e.quota * 0.5));
      }
    } catch (e) {}
    return Math.max(l, 1);
  }
  async function zajete() {
    const w = await lista();
    return { bajty: w.reduce((a, x) => a + liczBajty(x), 0), limit: await limit(), wpisy: w.length, oryginaly: w.filter((x) => x.oryginal).length };
  }
  // zdejmuje najstarsze oryginały, aż zajęte ≤ limitBajtow; ponad MAX_WPISOW usuwa całe najstarsze wpisy
  async function przytnij(limitBajtow, oszczedz) {
    const lim = limitBajtow != null ? Math.max(0, limitBajtow) : await limit();
    const w = await lista(); // od najnowszych
    let suma = w.reduce((a, x) => a + liczBajty(x), 0), zdjete = 0, usuniete = 0;
    for (let i = w.length - 1; i >= 0 && suma > lim; i--) {
      const x = w[i];
      if (!x.oryginal || x.id === oszczedz) continue;
      await bezOryginalu(x); suma -= x.rozmiar || 0; zdjete++;
    }
    for (let i = w.length - 1; i >= T.MAX_WPISOW; i--) {
      if (w[i].id === oszczedz) continue;
      await tx(["wpisy", "pliki"], "readwrite", (s) => { s.wpisy.delete(w[i].id); s.pliki.delete(w[i].id); });
      usuniete++;
    }
    if (zdjete || usuniete) oglos({ przycieto: zdjete + usuniete });
    return { zdjete, usuniete, bajty: suma, limit: lim };
  }
  // zdejmuje oryginały starsze niż `dni` dni; zwraca ich liczbę
  async function wyczyscStare(dni) {
    const granica = Date.now() - (dni == null ? 30 : dni) * 864e5;
    const w = (await lista()).filter((x) => x.oryginal && x.kiedy < granica);
    for (const x of w) await bezOryginalu(x);
    if (w.length) oglos({ przycieto: w.length });
    return w.length;
  }

  let kanal = null;
  function oglos(wiad) {
    try { if (!kanal && window.BroadcastChannel) kanal = new BroadcastChannel(T.DB); if (kanal) kanal.postMessage(wiad); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("teczka", { detail: wiad })); } catch (e) {}
  }

  /* ---------------- miniatury ---------------- */
  const rozszerzenie = (n) => { const m = /\.([a-z0-9]{1,8})$/i.exec(n || ""); return m ? m[1].toLowerCase() : ""; };
  function rodzaj(typ, nazwa) {
    const r = rozszerzenie(nazwa);
    if (/svg/.test(typ || "") || r === "svg") return "svg";
    if (/pdf/.test(typ || "") || r === "pdf") return "pdf";
    if (/^image\//.test(typ || "") || /^(png|jpe?g|webp|gif|avif)$/.test(r)) return "obraz";
    return "inny";
  }
  function plotno(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  const doBloba = (c, typ, q) => new Promise((res) => { try { c.toBlob((b) => res(b), typ || "image/jpeg", q || 0.82); } catch (e) { res(null); } });
  function zmniejsz(zrodlo, sw, sh, max) {
    if (!(sw > 0) || !(sh > 0)) return null;
    const s = Math.min(1, (max || T.MINIATURA) / Math.max(sw, sh));
    const c = plotno(sw * s, sh * s), ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); // przezroczyste PNG na białym, jak na arkuszu
    ctx.drawImage(zrodlo, 0, 0, c.width, c.height);
    return c;
  }
  function obrazZUrl(url) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("obraz")); i.src = url; });
  }
  async function miniObrazu(blob, max) {
    // Bez createImageBitmap(blob): WebKit ładuje wtedy blob: przez fetch i CSP strony (connect-src 'self') zgłasza błąd
    // „Fetch API cannot load blob:”, po czym i tak wchodzi zapas. <img> z blob: przechodzi przez img-src.
    const u = URL.createObjectURL(blob);
    try { const i = await obrazZUrl(u); return zmniejsz(i, i.naturalWidth, i.naturalHeight, max); } finally { URL.revokeObjectURL(u); }
  }
  async function miniSvg(blob, max) {
    let tekst = await blob.text();
    // Safari nie rysuje SVG bez width/height w pikselach; dopisz je z viewBox
    try {
      const d = new DOMParser().parseFromString(tekst, "image/svg+xml"), s = d.documentElement;
      if (s && s.nodeName.toLowerCase() === "svg") {
        const vb = (s.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
        const ws = s.getAttribute("width") || "", hs = s.getAttribute("height") || "";
        const wPx = /^[\d.]+(px)?$/.test(ws.trim()) && /^[\d.]+(px)?$/.test(hs.trim());
        if (!wPx && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
          const k = 1200 / Math.max(vb[2], vb[3]);
          s.setAttribute("width", vb[2] * k); s.setAttribute("height", vb[3] * k);
          tekst = new XMLSerializer().serializeToString(d);
        }
      }
    } catch (e) {}
    const u = URL.createObjectURL(new Blob([tekst], { type: "image/svg+xml" }));
    try { const i = await obrazZUrl(u); return zmniejsz(i, i.naturalWidth || 1200, i.naturalHeight || 1200, max); } finally { URL.revokeObjectURL(u); }
  }
  let pdfjsObietnica = null;
  function pdfjs() {
    if (!pdfjsObietnica) {
      const src = new URL("vendor/pdfjs-6.5.438/pdf.min.mjs", BAZA).href, worker = new URL("vendor/pdfjs-6.5.438/pdf.worker.min.mjs", BAZA).href;
      pdfjsObietnica = import(src).then((m) => { m.GlobalWorkerOptions.workerSrc = worker; return m; });
      pdfjsObietnica.catch(() => { pdfjsObietnica = null; });
    }
    return pdfjsObietnica;
  }
  async function miniPdf(blob, max) {
    const lib = await pdfjs();
    const zadanie = lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }), doc = await zadanie.promise;
    try {
      const s = await doc.getPage(1), v0 = s.getViewport({ scale: 1 });
      const v = s.getViewport({ scale: (max || T.MINIATURA) / Math.max(v0.width, v0.height) });
      const c = plotno(v.width, v.height), ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await s.render({ canvasContext: ctx, viewport: v, canvas: c }).promise;
      return c;
    } finally { try { zadanie.destroy(); } catch (e) {} }
  }
  // → Promise<{blob, w, h} | null>. opcje: {max: px, pdf: false (pomiń PDF), typ: 'image/jpeg'|'image/png'}
  async function miniatura(blob, nazwa, opcje) {
    const o = opcje || {}, r = rodzaj(blob && blob.type, nazwa), max = o.max || T.MINIATURA;
    let c = null;
    try {
      if (r === "obraz") c = await miniObrazu(blob, max);
      else if (r === "svg") c = await miniSvg(blob, max);
      else if (r === "pdf" && o.pdf !== false) c = await miniPdf(blob, max);
    } catch (e) { c = null; try { console.warn("Teczka: brak miniatury dla " + nazwa, e); } catch (_) {} }
    if (!c) return null;
    const b = await doBloba(c, o.typ || "image/jpeg", 0.82);
    const wynik = b ? { blob: b, w: c.width, h: c.height } : null;
    c.width = c.height = 0;
    return wynik;
  }

  /* ---------------- zapis w Teczce ---------------- */
  let poprosonoOTrwalosc = false;
  function narzedzieStrony(meta) {
    const strona = location.pathname.split("/").pop() || "index.html";
    const id = (meta && meta.narzedzie) || strona.replace(/\.html?$/i, "") || "index";
    return { id, nazwa: NARZEDZIA[id] || document.title || id, strona: /\.html?$/i.test(strona) ? strona : "index.html" };
  }
  async function zapiszDoTeczkiSurowo(blob, nazwa, meta) {
    meta = meta || {};
    if (!blob || meta.teczka === false) return null;
    nazwa = String(nazwa || "plik");
    const n = narzedzieStrony(meta), teraz = Date.now(), typ = blob.type || "application/octet-stream", rozmiar = blob.size || 0;
    const lim = await limit();
    const zaDuzy = rozmiar > T.LIMIT_PLIKU || rozmiar > lim * 0.9;
    // duplikat szukany tylko wśród wpisów z ostatnich 10 minut (indeks), nie w całej Teczce
    const dup = (await ostatnie(T.DUPLIKAT_MS).catch(() => [])).map(zOdczytu).find((w) => w.narzedzie === n.id && w.nazwa === nazwa && w.rozmiar === rozmiar && teraz - w.kiedy < T.DUPLIKAT_MS);
    const id = dup ? dup.id : teraz.toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    const tagi = [].concat((dup && dup.tagi) || [], Array.isArray(meta.tagi) ? meta.tagi : []).map((t) => String(t).trim()).filter(Boolean);
    const w = Object.assign({ miniatura: null, mW: 0, mH: 0, mRozmiar: 0 }, dup || {}, {
      id, kiedy: teraz, narzedzie: n.id, narzedzieNazwa: n.nazwa, strona: n.strona, nazwa, typ, rozmiar,
      oryginal: !zaDuzy, zaDuzy, tagi: Array.from(new Set(tagi)),
      notatka: (dup && dup.notatka) || "", opis: meta.opis || (dup && dup.opis) || "", wznow: meta.wznow || (dup && dup.wznow) || "",
    });
    const buf = zaDuzy ? null : await blob.arrayBuffer();
    const zapisz = async (zOryginalem) => {
      const zapis = await doZapisu(zOryginalem ? w : Object.assign(w, { oryginal: false }));
      await tx(["wpisy", "pliki"], "readwrite", (s) => {
        if (zOryginalem) s.pliki.put({ id, buf, typ }); else s.pliki.delete(id);
        s.wpisy.put(zapis);
      });
    };
    // przycinanie czyta całą Teczkę, więc tylko wtedy, gdy może być potrzebne: cała pamięć strony (górna granica
    // tego, co zajmuje Teczka) z nowym plikiem przekracza limit albo wpisów jest za dużo
    if (!zaDuzy && (await moze(lim - rozmiar))) await przytnij(lim - rozmiar, id).catch(() => {});
    // najpierw oryginał i wpis (strona może zaraz zniknąć), miniatura dopiero potem
    try { await zapisz(!zaDuzy); }
    catch (e) {
      // brak miejsca (QuotaExceededError): zwolnij połowę limitu i spróbuj jeszcze raz, w ostateczności sam wpis
      await przytnij(Math.floor(lim / 2), id).catch(() => {});
      try { await zapisz(!zaDuzy); } catch (e2) { await zapisz(false); }
    }
    oglos({ nowy: id });
    if (!poprosonoOTrwalosc) {
      poprosonoOTrwalosc = true;
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    }
    if (!w.miniatura) {
      const mini = await miniatura(blob, nazwa, { pdf: false });
      if (mini) {
        Object.assign(w, { miniatura: mini.blob, mW: mini.w, mH: mini.h, mRozmiar: mini.blob.size });
        await zmien(id, { miniatura: mini.blob, mW: mini.w, mH: mini.h, mRozmiar: mini.blob.size });
      }
    }
    return id;
  }
  // zapisy idą po kolei: dwa szybkie zapisy tego samego pliku muszą zobaczyć się nawzajem (bez duplikatu)
  let kolejkaZapisow = Promise.resolve();
  function zapiszDoTeczki(blob, nazwa, meta) {
    const p = kolejkaZapisow.then(() => zapiszDoTeczkiSurowo(blob, nazwa, meta))
      .catch((e) => { try { console.warn("Teczka: nie zapisano pliku", e); } catch (_) {} return null; });
    kolejkaZapisow = p;
    return p;
  }

  /* ---------------- wysyłanie ---------------- */
  // Link pobierania dostaje kopię pliku z typem application/octet-stream: Safari na iPadzie otwiera PDF
  // z prawdziwym typem w tej samej karcie (strona narzędzia znika), a octet-stream pobiera pod nazwą z download.
  // Adres bloba żyje 60 s: po 4 s karta wracająca z innej aplikacji pokazywała „WebKitBlobResource”.
  // Arkusz udostępniania (navigator.share) nadal dostaje plik z oryginalnym typem.
  function pobierz(plikDoPobrania, nazwaPliku) {
    const url = URL.createObjectURL(new Blob([plikDoPobrania], { type: "application/octet-stream" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: nazwaPliku });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  // Arkusz udostępniania musi ruszyć w tym samym dotknięciu (Safari), więc zapis w Teczce startuje dopiero
  // po wywołaniu share() albo kliknięciu linku pobierania i nikt na niego nie czeka.
  async function wyslijPlik(blob, nazwaPliku, meta) {
    const p = new File([blob], nazwaPliku, { type: blob.type || "application/octet-stream" });
    let udostepnianie = null, wynik = "pobrano", moze = false;
    try { moze = !!(navigator.canShare && navigator.canShare({ files: [p] })); } catch (e) {}
    // meta.tytul / meta.tekst: tytuł i tekst arkusza udostępniania (np. karta Wyzwania z zadaniem)
    const dane = { files: [p] };
    if (meta && meta.tytul) dane.title = String(meta.tytul);
    if (meta && meta.tekst) dane.text = String(meta.tekst);
    if (moze) { try { udostepnianie = navigator.share(dane); } catch (e) { udostepnianie = Promise.reject(e); } }
    else pobierz(p, nazwaPliku);
    zapiszDoTeczki(blob, nazwaPliku, meta);
    if (udostepnianie) {
      try { await udostepnianie; wynik = "udostepniono"; }
      catch (e) { if (e && e.name === "AbortError") wynik = "anulowano"; else pobierz(p, nazwaPliku); }
    }
    api.ostatniWynik = wynik;
    if (wynik !== "anulowano") { nalicz(meta); policzDoKopii(nazwaPliku, meta); }
    return wynik;
  }

  // Licznik plików z pracy od ostatniej kopii zapasowej (localStorage, poza kopią). Czyta go Kopia.przypomnienie
  // (od 15 plików), zeruje kopia.js przy nowej kopii. Nie liczą się pliki bez Teczki (sama kopia, „Wyślij ponownie”,
  // raporty Diagnostyki), pliki Pakietu i Diagnostyki ani pliki .pracownia.
  const LS_ZMIANY = "pracownia-kopia-zmiany";
  function policzDoKopii(nazwaPliku, meta) {
    if (meta && meta.teczka === false) return;
    const n = narzedzieStrony(meta).id;
    if (n === "pakiet" || n === "diagnostyka" || /\.pracownia$/i.test(String(nazwaPliku || ""))) return;
    try {
      const ile = parseInt(localStorage.getItem(LS_ZMIANY), 10);
      localStorage.setItem(LS_ZMIANY, String((ile > 0 ? ile : 0) + 1));
    } catch (e) {}
  }

  // Punkty do wspólnych postępów (postepy.js) za każdy zapisany lub wysłany plik.
  // Strony z własnym licznikiem (plan, słownik, wyzwanie, ilustracja) i Gry liczą się same, więc ich tu nie ma.
  const PUNKTY = {
    "generator-sylwetki": ["sylwetka", 20, "Sylwetka z generatora"],
    "generator-wzorow": ["wzor", 10, "Wzór z generatora"],
    "rysunek-techniczny": ["rysunek-techniczny", 20, "Rysunek techniczny"],
    przymierzalnia: ["przymierzalnia", 20, "Przymierzalnia 3D"],
    "formy": ["forma", 25, "Forma z wymiarów"],
    "wykroje-a4": ["wykroj", 15, "Druk wykroju na A4"],
    "moodboard": ["moodboard", 20, "Moodboard"],
    "kolekcja": ["kolekcja", 25, "Plan kolekcji"],
    "portfolio": ["portfolio", 30, "Portfolio"],
    "kolory": ["paleta", 10, "Paleta kolorów"],
    "narzedzia": ["narzedzia", 10, "Narzędzia"],
    "pomiary": ["pomiary", 10, "Profil wymiarów"],
    "wycena": ["wycena", 10, "Wycena"],
    "marka": ["marka", 10, "Metki"],
    "skan": ["skan", 15, "Skan szkicu"],
    "uklad": ["uklad", 20, "Układ na tkaninie"],
    "kalendarz": ["kalendarz", 10, "Terminy do Kalendarza"],
  };
  // Celowo bez stawki (pliki idą do Teczki, punkty nie): Ilustracja (arkusz to pusty szablon lekcji; lekcja daje 20 pkt
  // przy „Oznacz jako zrobioną”, postepy.js ZEWNETRZNE), Wyzwanie (karta po wykonaniu, 15 pkt z licznika wyzwań,
  // strona i tak podaje punkty: false), Gry (karta wyniku, punkty dała już sama gra).
  // meta.punkty: false = bez punktów; liczba = tyle punktów zamiast stawki strony (np. lineup z samych rysunków: 10)
  function nalicz(meta) {
    if (meta && meta.punkty === false) return;
    const strona = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "");
    const p = PUNKTY[strona];
    if (!p) return;
    const ile = meta && typeof meta.punkty === "number" && meta.punkty >= 0 ? meta.punkty : p[1];
    if (!ile) return;
    const dodaj = () => { try { window.Postepy.dodaj(p[0], ile, p[2]); } catch (e) {} };
    if (window.Postepy) return dodaj();
    const s = document.createElement("script");
    s.src = "postepy.js";
    s.onload = dodaj;
    document.head.appendChild(s);
  }
  // Przycisk wysyłki w dwóch krokach (ARCHITEKTURA.md, rozdział 7). Safari otwiera arkusz udostępniania tylko wtedy,
  // gdy share() pada w tym samym dotknięciu co gotowy plik, a zrobienie pliku wymaga await (fonty, toBlob, PDF).
  // Pierwsze dotknięcie przygotowuje plik („Przygotowuję…”), przycisk zmienia się na opcje.wyslij („Wyślij PNG”),
  // drugie dotknięcie od razu woła wyslijPlik. Bez arkusza (komputer) jedno dotknięcie przygotowuje i pobiera.
  // Każda inna zmiana na stronie (input, change, dotknięcie poza przyciskiem) unieważnia przygotowany plik.
  //   przygotuj() → Promise<{blob, nazwa, meta?} | null>   (null: strona sama powiedziała, co poszło nie tak)
  //   opcje: {wyslij: 'Wyślij PNG', przygotowuje: 'Przygotowuję…', wynik(wynik, plik), blad(e), zawczasu()}
  //   zawczasu() → {blob, nazwa, meta?} | null: plik już pobrany (np. przy pokazaniu pozycji). Gdy jest, jedno dotknięcie wysyła od razu;
  //   gdy null (jeszcze się pobiera), działa zwykłe przygotowanie w dwóch krokach.
  //   → {uniewaznij()}
  function mozeWyslac() { try { return !!(navigator.share && navigator.canShare); } catch (e) { return false; } }
  // „Wyślij …” ↔ „Pobierz …” w pierwszym kawałku tekstu przycisku (dzieci, np. <span class="dl">, zostają nietknięte)
  function etykiety(korzen) {
    const moze = mozeWyslac();
    const lista = [];
    const k = korzen || document;
    if (k.matches && k.matches("[data-wyslij]")) lista.push(k);
    if (k.querySelectorAll) lista.push(...k.querySelectorAll("[data-wyslij]"));
    for (const el of lista) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode()) && !n.nodeValue.trim()) {}
      if (!n) continue;
      if (!moze) n.nodeValue = n.nodeValue.replace(/^(\s*)Wyślij/, "$1Pobierz");
      else n.nodeValue = n.nodeValue.replace(/^(\s*)Pobierz/, "$1Wyślij");
    }
  }
  // pliki spoza arkusza udostępniania: [co, po zapisie w Plikach, po pobraniu do Pobranych]
  const PROCREATE = (zaimek, robi) => ["Dotknij pliku w Plikach, a Procreate " + robi + ".", "Potem dotknij " + zaimek + " w Pobranych w Plikach, a Procreate " + robi + "."];
  const AFFINITY = "W Affinity otwórz panel Swatches, polecenie Import Palette…, i wybierz ";
  const DO_PLIKOW = {
    swatches: ["paletę", ...PROCREATE("jej", "doda ją na koniec listy palet")],
    brush: ["pędzel", ...PROCREATE("go", "wgra go sam do zestawu Zaimportowane")],
    brushset: ["zestaw pędzli", ...PROCREATE("go", "wgra go sam na górę listy zestawów")],
    ase: ["paletę", AFFINITY + "zapisany plik.", "Potem " + AFFINITY.charAt(0).toLowerCase() + AFFINITY.slice(1) + "ją z Pobranych."],
  };
  function komunikat(wynik, co, plik) {
    const roz = String(plik || "").split(".").pop().toLowerCase(), d = plik && DO_PLIKOW[roz];
    if (d && wynik === "udostepniono") return d[1];
    if (d && wynik === "pobrano") return "Pobieram " + d[0] + ". " + d[2];
    const c = co ? " " + co : "";
    if (wynik === "udostepniono") return "Wysłano" + c;
    // Safari pyta jeszcze „Pobrać?”, więc toast nie twierdzi, że plik już jest
    if (wynik === "pobrano") return "Pobieram" + (c || " plik") + ". Plik trafi do folderu Pobrane w Plikach.";
    return "";
  }
  function przyciskWysylki(btn, przygotuj, opcje) {
    const o = opcje || {};
    let gotowy = null, trwa = false, etykieta = btn.textContent, zmiany = 0;
    const arkusz = mozeWyslac;
    // data-gotowy: plik czeka na drugie dotknięcie (arkusz.js nie zamyka wtedy menu „Więcej”)
    const zeruj = () => { if (!gotowy) return; gotowy = null; btn.removeAttribute("data-gotowy"); btn.textContent = etykieta; };
    const wyslijTeraz = (g) => wyslijPlik(g.blob, g.nazwa, g.meta).then((w) => { if (o.wynik) o.wynik(w, g); });
    btn.addEventListener("click", () => {
      if (gotowy) { const g = gotowy; zeruj(); wyslijTeraz(g); return; } // synchronicznie w dotknięciu
      if (trwa) return;
      // plik pobrany zawczasu (opcje.zawczasu): jedno dotknięcie, share() jeszcze w tym samym dotknięciu
      if (o.zawczasu) { let z = null; try { z = o.zawczasu(); } catch (e) {} if (z && z.blob) { wyslijTeraz(z); return; } }
      trwa = true; etykieta = btn.textContent;
      btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.textContent = o.przygotowuje || "Przygotowuję…";
      // stan zmieniony w trakcie przygotowania (opcje.klucz albo dotknięcie i pole poza przyciskiem): plik od nowa,
      // żeby nie wysłać pliku ze starego stanu z nazwą i wpisem Teczki z nowego; najwyżej trzy podejścia
      const aktualny = async () => {
        for (let proba = 0; ; proba++) {
          const z0 = zmiany, k0 = o.klucz ? o.klucz() : null, g = await przygotuj();
          if ((o.klucz ? o.klucz() === k0 : zmiany === z0) || proba >= 2) return g;
        }
      };
      Promise.resolve().then(aktualny).then((g) => {
        btn.textContent = etykieta;
        if (!g || !g.blob) return;
        if (!arkusz()) return wyslijTeraz(g);
        gotowy = g; btn.setAttribute("data-gotowy", ""); btn.textContent = o.wyslij || "Wyślij";
      }).catch((e) => { btn.textContent = etykieta; if (o.blad) o.blad(e); else { try { console.warn(e); } catch (_) {} } })
        .finally(() => { trwa = false; btn.disabled = false; btn.removeAttribute("aria-busy"); if (gotowy) btn.focus(); });
    });
    const poza = (ev) => {
      const zewnatrz = !(ev && ev.target && btn.contains(ev.target));
      if (trwa && zewnatrz && ev.type !== "pointerdown") zmiany++;
      if (gotowy && zewnatrz) zeruj();
    };
    ["input", "change", "click", "pointerdown"].forEach((t) => document.addEventListener(t, poza, true));
    return { uniewaznij: zeruj };
  }
  // zgodne wstecz: true = arkusz się otworzył (udostępniono albo anulowano), false = pobrano
  async function wyslij(blob, nazwaPliku, meta) {
    return (await wyslijPlik(blob, nazwaPliku, meta)) !== "pobrano";
  }

  function wstawPrzyciski(el) {
    const ids = (el.dataset.aplikacje || "procreate,affinity,canva").split(",").map((s) => s.trim());
    el.innerHTML = "";
    for (const id of ids) {
      const a = LISTA[id];
      if (!a) continue;
      const link = document.createElement("a");
      link.className = "btn cichy";
      link.href = a.url;
      link.textContent = "Otwórz " + a.nazwa;
      el.appendChild(link);
    }
  }

  const teczka = {
    get LIMIT_PLIKU() { return T.LIMIT_PLIKU; }, set LIMIT_PLIKU(v) { T.LIMIT_PLIKU = v; },
    get LIMIT_RAZEM() { return T.LIMIT_RAZEM; }, set LIMIT_RAZEM(v) { T.LIMIT_RAZEM = v; },
    NARZEDZIA, lista, liczba, wpis, plik, zmien, usun, zajete, limit, przytnij, wyczyscStare, miniatura, rodzaj, rozszerzenie, pdfjs,
  };
  const api = { LISTA, otworz, adresWznow, wyslij, wyslijPlik, przyciskWysylki, zapiszDoTeczki, mozeWyslac, etykiety, komunikat, teczka, ostatniWynik: null };
  window.Aplikacje = api;
  const start = () => { document.querySelectorAll("[data-aplikacje]").forEach(wstawPrzyciski); etykiety(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
