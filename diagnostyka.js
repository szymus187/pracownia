/* =====================================================================
   Diagnostyka Pracowni: co działa na tym urządzeniu. Raport zostaje na iPadzie,
   dopóki ktoś go sam nie skopiuje albo nie wyśle.

   Użycie na diagnostyka.html:
     <script src="aplikacje.js"></script> <script src="przenies.js"></script> <script src="swatches.js"></script>
     <script src="wklej.js"></script> <script src="pakiet.js"></script>
     <script src="diagnostyka.js"></script> <script>Diagnostyka.strona()</script>
   Na innej stronie (np. „Zgłoś uwagę”) wystarczy sam diagnostyka.js:
     const tekst = 'Co się stało: …\n\n' + Diagnostyka.krotko();

   API (window.Diagnostyka):
     krotko()            → string, 5 wierszy: wersja i strona, urządzenie, wynik ostatniej diagnostyki,
                           co nie działa, pędzle i próby ręczne. Synchronicznie, z localStorage.
     sprawdz({postep})   → Promise<przebieg> testy automatyczne (urządzenie + wszystkie TESTY), zapisuje wynik
     urzadzenie()        → Promise<{grupy:[{nazwa, pary:[[klucz, wartość]]}], skrot}> sama część „Urządzenie i aplikacja”
     raport()            → string, pełny raport tekstowy (to samo, co „Kopiuj raport”)
     odpowiedz(id, stan, szczegol, uwaga)  zapis odpowiedzi z próby ręcznej ('tak' | 'nie' | 'nie-wiem' | 'pomin' | null;
                         'pomin' w raporcie to „nie dotyczy”, w grupach v55 i v65 napis z pola pomin); stan undefined zostawia
                         odpowiedź i zapisuje tylko szczegół; uwaga (grupy v55 i v65) to tekst z pola „Co było inaczej?”
     pedzel(lit, stan)   zapis odpowiedzi o pędzlu testowym ('A'|'B'|'C', 'tak'|'nie'|'nie-zaimportowal'|'nie-sprawdzalam')
     stan()              → zapisany stan (kopia)
     strona()            uruchamia stronę diagnostyka.html
     TESTY, RECZNE       definicje testów automatycznych i prób ręcznych. Karta RECZNE: {id, skrot, tytul, opis, pytanie,
                         grupa: 'podstawy' | 'v50' | 'v55' | 'v65', przycisk?, link?: {href, tekst}, typ?: 'kopiuj' | 'uchwyt' | 'plik',
                         akcja?: 'procreate' | 'tablica', pomin?: tekst dodatkowej odpowiedzi („nie dotyczy”),
                         aplikacja?: true (próba ma sens tylko w Pracowni z ekranu początkowego)}

   localStorage 'pracownia-diagnostyka':
     {wersja:1, pamiecWersja, ostatni:{kiedy, ms, urz, testy:[{id, grupa, nazwa, stan, wartosc, ms}]},
      odpowiedzi:{id:{stan, kiedy, szczegol, kiedySzczegol, uwaga?, zEkranu?}}, pedzle:{A,B,C}, uwagi,
      raporty:[{id, kiedy, wersja, licz, tekst, wyslano}], tablicaProby?: id tablicy próbnej w pracownia-moodboard}
     zEkranu: czy odpowiedź w grupie v55 padła w Pracowni otwartej z ekranu początkowego (trybOkna().zEkranu).
   Próbna baza IndexedDB 'diagnostyka-proba' powstaje tylko na czas testu i jest od razu usuwana.
   Nazwa nie zaczyna się od „pracownia-”, więc Kopia zapasowa jej nie zabierze, gdyby została.
   ===================================================================== */
(function () {
  'use strict';
  const KLUCZ = 'pracownia-diagnostyka';
  const PROBA = 'diagnostyka-proba';
  const MAKS_RAPORTOW = 10;
  const MB = 1024 * 1024;
  const BAZA = (document.currentScript && document.currentScript.src) || document.baseURI;
  const u = (p) => new URL(p, BAZA).href;
  const KATALOG = new URL('./', BAZA).pathname;
  const BAZY_ZNANE = ['pracownia-teczka', 'pracownia-moodboard', 'pracownia-kolekcja', 'pracownia-portfolio'];

  /* ---------------- drobne ---------------- */
  const teraz = () => (window.performance && performance.now ? performance.now() : Date.now());
  const liczba = (v, m) => { const k = Math.pow(10, m || 0); return String(Math.round(v * k) / k).replace('.', ','); };
  const ms = (v) => (v >= 1000 ? liczba(v / 1000, 1) + ' s' : Math.max(0, Math.round(v)) + ' ms');
  const bajty = (b) => (b == null || isNaN(b) ? '?' : b >= 1024 * MB ? liczba(b / 1024 / MB, 1) + ' GB' : b >= MB ? liczba(b / MB, 1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' kB' : b + ' B');
  const dwa = (n) => String(n).padStart(2, '0');
  const dataCzas = (t) => { const d = new Date(t); return d.getDate() + '.' + dwa(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + dwa(d.getHours()) + ':' + dwa(d.getMinutes()); };
  const dzienGodz = (t) => { const d = new Date(t); return d.getDate() + '.' + dwa(d.getMonth() + 1) + ' ' + dwa(d.getHours()) + ':' + dwa(d.getMinutes()); };
  function odmiana(n, f) { const d = n % 10, s = n % 100; return n === 1 ? f[0] : (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? f[1] : f[2]; }
  const ile = (n, f) => n + ' ' + odmiana(n, f);
  const komunikat = (e) => { if (!e) return 'nieznany błąd'; const n = e.name && e.name !== 'Error' ? e.name + ': ' : ''; return (n + (e.message || String(e))).slice(0, 220); };
  const tak = (b) => (b ? 'tak' : 'nie');
  const odpocznij = () => new Promise((r) => setTimeout(r, 0));
  function zCzasem(p, limit) {
    let t;
    return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('nie skończyło się w ' + Math.round(limit / 1000) + ' s')), limit); })])
      .finally(() => clearTimeout(t));
  }
  function skrypt(src, globalna) {
    if (globalna && window[globalna]) return Promise.resolve(window[globalna]);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = u(src);
      s.onload = () => (globalna && !window[globalna] ? rej(new Error('plik wczytany, ale brak ' + globalna)) : res(globalna ? window[globalna] : true));
      s.onerror = () => rej(new Error('nie wczytano ' + src));
      document.head.appendChild(s);
    });
  }
  // skrypt dociągany przy pierwszym użyciu (psd.js, stemple.js, procreate.js…); pomija skrypt, który już jest na stronie
  const wczytywane = {};
  function wczytajSkrypt(src) {
    const adres = u(src);
    if (wczytywane[adres]) return wczytywane[adres];
    if (Array.prototype.some.call(document.scripts, (s) => s.src === adres)) return Promise.resolve();
    return (wczytywane[adres] = new Promise((ok, zle) => {
      const s = document.createElement('script');
      s.src = adres;
      s.onload = () => ok();
      s.onerror = () => { delete wczytywane[adres]; s.remove(); zle(new Error('Nie udało się wczytać ' + src + '. Otwórz Pracownię raz przy włączonym internecie.')); };
      document.head.appendChild(s);
    }));
  }
  function plotno(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const zwolnij = (c) => { if (c) { c.width = 0; c.height = 0; } };
  const blisko = (d, rgb, tol) => Math.abs(d[0] - rgb[0]) <= tol && Math.abs(d[1] - rgb[1]) <= tol && Math.abs(d[2] - rgb[2]) <= tol && d[3] > 250;
  const ROZ = [255, 46, 147];   // #FF2E93, kolor próby na płótnie
  let fsModul = null;
  const formyFs = () => (fsModul || (fsModul = import(u('formy-fs.js')).catch((e) => { fsModul = null; throw e; })));

  /* ---------------- stan ---------------- */
  function stan() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KLUCZ) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    return Object.assign({ wersja: 1, pamiecWersja: null, ostatni: null, odpowiedzi: {}, pedzle: {}, uwagi: '', raporty: [] }, s);
  }
  function zapisz(s) {
    try { localStorage.setItem(KLUCZ, JSON.stringify(s)); return true; }
    catch (e) {
      // brak miejsca: zostaw 3 ostatnie raporty i spróbuj jeszcze raz
      try { s.raporty = (s.raporty || []).slice(0, 3); localStorage.setItem(KLUCZ, JSON.stringify(s)); return true; } catch (e2) { return false; }
    }
  }
  function zmien(fn) { const s = stan(); fn(s); zapisz(s); return s; }

  /* ---------------- urządzenie ---------------- */
  function opisUrzadzenia() {
    const n = navigator, ua = n.userAgent || '';
    const iPad = /iPad/.test(ua) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
    const iPhone = /iPhone|iPod/.test(ua);
    const safari = (/Version\/([\d.]+)/.exec(ua) || [])[1];
    const os = (/OS (\d+(?:_\d+)*) like Mac OS X/.exec(ua) || [])[1];
    const chrome = (/(?:Chrome|CriOS)\/([\d.]+)/.exec(ua) || [])[1];
    const firefox = (/(?:Firefox|FxiOS)\/([\d.]+)/.exec(ua) || [])[1];
    const przegl = chrome ? 'Chrome ' + chrome.split('.')[0] : firefox ? 'Firefox ' + firefox.split('.')[0] : safari ? 'Safari ' + safari : /AppleWebKit/.test(ua) ? 'WebKit' : 'przeglądarka';
    if (iPad || iPhone) {
      const wersja = os ? os.replace(/_/g, '.') : safari;
      return (iPad ? 'iPad, iPadOS ' : 'iPhone, iOS ') + (wersja || '?') + ' (' + przegl + ')';
    }
    const sys = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : 'inny system';
    return sys + ', ' + przegl;
  }
  function trybOkna() {
    const mm = (q) => { try { return matchMedia(q).matches; } catch (e) { return false; } };
    const dm = ['standalone', 'fullscreen', 'minimal-ui', 'browser'].find((m) => mm('(display-mode: ' + m + ')')) || '?';
    const st = navigator.standalone;
    const zEkranu = st === true || dm === 'standalone' || dm === 'fullscreen';
    return { dm, st, zEkranu, opis: zEkranu ? 'z ekranu głównego' : 'w karcie przeglądarki' };
  }
  function orientacja() {
    const t = screen.orientation && screen.orientation.type;
    let pion; try { pion = matchMedia('(orientation: portrait)').matches; } catch (e) { pion = innerHeight > innerWidth; }
    return (pion ? 'pionowo' : 'poziomo') + (t ? ' (' + t + ')' : '');
  }
  function kluczePracowni() {
    let n = 0, wszystkie = 0, znaki = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); wszystkie++;
        if (!/^(pracownia-|nzp\.|przeliczniki-|generator-sylwetki-|rysunek-techniczny-|wzory)/.test(k || '')) continue;
        n++; znaki += k.length + (localStorage.getItem(k) || '').length;
      }
    } catch (e) {}
    return { n, wszystkie, bajty: znaki * 2 };
  }
  function sciezkaWzgledna(url) {
    try { const p = new URL(url).pathname; return p.indexOf(KATALOG) === 0 ? (p.slice(KATALOG.length) || './') : p; } catch (e) { return url; }
  }
  function parsujSw(t) {
    const w = {};
    const r = (nazwa) => { const m = new RegExp('const\\s+' + nazwa + "\\s*=\\s*['\"]([^'\"]+)['\"]").exec(t); return m ? m[1] : null; };
    w.WERSJA = r('WERSJA'); w.OBRAZY = r('OBRAZY'); w.PAKIET = r('PAKIET');
    const m = /const\s+PLIKI\s*=\s*\[([\s\S]*?)\]\s*;/.exec(t);
    w.PLIKI = m ? Array.from(m[1].replace(/\/\/[^\n]*/g, '').matchAll(/["']([^"']+)["']/g), (x) => x[1]) : null;
    return w;
  }
  // fetch sw.js przechodzi przez service worker, który dopisuje odpowiedź do pamięci. Adres z ?diagnostyka=
  // nie trafi na starą kopię, a tę kopię potem sprzątamy.
  async function sprzatnijKopieSw() {
    if (!window.caches) return;
    try {
      for (const n of await caches.keys()) {
        const c = await caches.open(n);
        for (const r of await c.keys()) if (/[?&]diagnostyka=/.test(r.url)) await c.delete(r);
      }
    } catch (e) {}
  }
  async function pamiecOffline() {
    const w = { sw: 'serviceWorker' in navigator, kontroler: null, rejestracja: null, pamieci: [], serwer: null, wersjaPamieci: null };
    if (w.sw) {
      const c = navigator.serviceWorker.controller;
      w.kontroler = c ? { stan: c.state, skrypt: sciezkaWzgledna(c.scriptURL) } : null;
      try {
        const r = await zCzasem(navigator.serviceWorker.getRegistration(), 3000);
        if (r) w.rejestracja = { aktywny: r.active ? r.active.state : null, czeka: !!r.waiting, instaluje: !!r.installing };
      } catch (e) {}
    }
    try {
      // bez sieci nie ma serwera do porównania: od razu „brak sieci” zamiast żądania, które i tak padnie (błąd w konsoli Safari)
      if (navigator.onLine === false) throw new TypeError('Brak sieci, wersji na serwerze nie da się teraz sprawdzić');
      const odp = await zCzasem(fetch(u('sw.js') + '?diagnostyka=' + Date.now(), { cache: 'no-store' }), 8000);
      if (odp.ok) w.serwer = parsujSw(await odp.text());
    } catch (e) { w.bladSerwera = komunikat(e); }
    setTimeout(sprzatnijKopieSw, 2500);
    if (window.caches) {
      try {
        for (const n of await caches.keys()) {
          const c = await caches.open(n), k = await c.keys();
          w.pamieci.push({ nazwa: n, wpisy: k.filter((r) => !/[?&]diagnostyka=/.test(r.url)).map((r) => sciezkaWzgledna(r.url)) });
        }
      } catch (e) { w.bladPamieci = komunikat(e); }
    }
    const S = w.serwer || {};
    const wersyjne = w.pamieci.filter((p) => p.nazwa !== S.OBRAZY && p.nazwa !== S.PAKIET && /-v\d+$/.test(p.nazwa))
      .sort((a, b) => Number(/(\d+)$/.exec(b.nazwa)[1]) - Number(/(\d+)$/.exec(a.nazwa)[1]));
    const glowna = (S.WERSJA && w.pamieci.find((p) => p.nazwa === S.WERSJA)) || wersyjne[wersyjne.length - 1] || null;
    w.wersjeWPamieci = wersyjne.map((p) => p.nazwa);
    // gdy w pamięci są dwie wersje, starsza jest tą, która teraz działa (nowa czeka na zamknięcie aplikacji)
    w.wersjaPamieci = wersyjne.length ? wersyjne[wersyjne.length - 1].nazwa : null;
    w.glowna = glowna;
    const mam = new Set(glowna ? glowna.wpisy : []);
    // listę z serwera porównujemy tylko z pamięcią tej samej wersji (nowsza wersja ma inne pliki)
    w.zgodnaLista = !!(S.PLIKI && glowna && glowna.nazwa === S.WERSJA);
    if (w.zgodnaLista) {
      w.plikiLista = S.PLIKI.length;
      w.plikiMam = S.PLIKI.filter((p) => mam.has(p)).length;
      w.brakuje = S.PLIKI.filter((p) => !mam.has(p));
    }
    const strony = new Set();
    w.pamieci.forEach((p) => p.wpisy.forEach((x) => { if (/\.html$/.test(x) || x === './') strony.add(x); }));
    w.strony = Array.from(strony).sort();
    w.stronyListy = S.PLIKI ? S.PLIKI.filter((p) => /\.html$/.test(p) || p === './') : null;
    return w;
  }

  async function urzadzenie() {
    const n = navigator, tr = trybOkna();
    const off = await pamiecOffline().catch((e) => ({ blad: komunikat(e), pamieci: [], strony: [] }));
    let est = null, trwala = null;
    try { if (n.storage && n.storage.estimate) est = await zCzasem(n.storage.estimate(), 4000); } catch (e) {}
    try { if (n.storage && n.storage.persisted) trwala = await zCzasem(n.storage.persisted(), 4000); } catch (e) {}
    const ls = kluczePracowni();
    const S = off.serwer || {};
    const aktualna = off.wersjaPamieci && S.WERSJA ? off.wersjaPamieci === S.WERSJA : null;
    const prac = [];
    prac.push(['W pamięci offline', off.wersjeWPamieci && off.wersjeWPamieci.length ? off.wersjeWPamieci.join(', ') + (off.wersjeWPamieci.length > 1 ? ' (nowsza czeka: zamknij Pracownię i otwórz ją jeszcze raz)' : '') : 'brak (strona nie jest jeszcze zapisana do pracy bez internetu)']);
    prac.push(['Na serwerze', S.WERSJA ? S.WERSJA + (aktualna === true ? ', ta sama' : aktualna === false ? ', nowsza niż w pamięci' : '') : 'nie sprawdzono' + (off.bladSerwera ? ' (' + (n.onLine === false ? 'bez internetu' : off.bladSerwera) + ')' : '')]);
    prac.push(['Service worker', !off.sw ? 'brak w tej przeglądarce' : off.kontroler ? 'kontroluje stronę (' + off.kontroler.stan + ')' : 'nie kontroluje strony' + (off.rejestracja ? ' (zarejestrowany: ' + (off.rejestracja.aktywny || 'w trakcie') + ', odśwież stronę)' : ' (pierwsze otwarcie?)')]);
    if (off.rejestracja && (off.rejestracja.czeka || off.rejestracja.instaluje)) prac.push(['Aktualizacja', off.rejestracja.czeka ? 'nowa wersja czeka na zamknięcie Pracowni' : 'nowa wersja się instaluje']);
    prac.push(['Pamięci podręczne', off.pamieci.length ? off.pamieci.map((p) => p.nazwa + ': ' + ile(p.wpisy.length, ['plik', 'pliki', 'plików'])).join('; ') : 'brak']);
    if (off.plikiLista != null) prac.push(['Pliki offline', off.plikiMam + ' z ' + off.plikiLista + ' z listy sw.js' + (off.brakuje.length ? '. Brakuje: ' + off.brakuje.slice(0, 12).join(', ') + (off.brakuje.length > 12 ? ' i ' + (off.brakuje.length - 12) + ' innych' : '') : '')]);
    prac.push(['Strony offline', off.strony.length ? off.strony.length + ': ' + off.strony.map((s) => s === './' ? 'start' : s.replace(/\.html$/, '')).join(', ') : 'brak']);
    if (off.stronyListy) { const bez = off.stronyListy.filter((s) => off.strony.indexOf(s) < 0); if (bez.length) prac.push(['Strony bez kopii', bez.join(', ')]); }

    const urz = [];
    urz.push(['Rozpoznane', opisUrzadzenia()]);
    urz.push(['Przeglądarka', n.userAgent || '?']);
    const uad = n.userAgentData ? ', userAgentData: ' + (n.userAgentData.platform || '?') + (n.userAgentData.mobile ? ', mobile' : '') : '';
    urz.push(['Platforma', (n.platform || '?') + ', punkty dotyku: ' + (n.maxTouchPoints || 0) + uad]);
    urz.push(['Ekran', screen.width + ' × ' + screen.height + ' (dostępne ' + screen.availWidth + ' × ' + screen.availHeight + '), gęstość ' + liczba(window.devicePixelRatio || 1, 2) + ', kolor ' + (screen.colorDepth || '?') + ' bitów']);
    const vv = window.visualViewport;
    urz.push(['Okno', innerWidth + ' × ' + innerHeight + (vv ? ' (widoczne ' + Math.round(vv.width) + ' × ' + Math.round(vv.height) + ', powiększenie ' + liczba(vv.scale, 2) + ')' : '') + ', ' + orientacja()]);
    urz.push(['Uruchomiona', tr.opis + ' (navigator.standalone: ' + (tr.st === undefined ? 'brak' : String(tr.st)) + ', display-mode: ' + tr.dm + ')']);
    let ciemny = false, ruch = false; try { ciemny = matchMedia('(prefers-color-scheme: dark)').matches; ruch = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    urz.push(['Wygląd', (ciemny ? 'ciemny' : 'jasny') + ', ograniczony ruch: ' + tak(ruch)]);
    let strefa = '?'; try { strefa = Intl.DateTimeFormat().resolvedOptions().timeZone || '?'; } catch (e) {}
    urz.push(['Język', (n.language || '?') + (n.languages && n.languages.length ? ' (' + Array.from(n.languages).join(', ') + ')' : '') + ', strefa ' + strefa]);
    urz.push(['Internet', n.onLine === false ? 'brak' : 'jest' + (n.connection && n.connection.effectiveType ? ' (' + n.connection.effectiveType + ')' : '')]);
    urz.push(['Procesor', (n.hardwareConcurrency || '?') + ' rdzeni' + (n.deviceMemory ? ', pamięć ok. ' + n.deviceMemory + ' GB' : '')]);

    const mie = [];
    mie.push(['Miejsce', est && est.quota ? 'zajęte ' + bajty(est.usage) + ' z ' + bajty(est.quota) + ' (' + liczba(100 * (est.usage || 0) / est.quota, 1) + '%)' : 'brak navigator.storage.estimate']);
    mie.push(['Trwała pamięć', trwala === null ? 'brak navigator.storage.persisted' : trwala ? 'tak' : 'nie (Safari może usunąć dane, gdy brakuje miejsca; zrób kopię zapasową)']);
    mie.push(['localStorage', ile(ls.n, ['klucz', 'klucze', 'kluczy']) + ' Pracowni, ' + bajty(ls.bajty) + (ls.wszystkie > ls.n ? ' (wszystkich kluczy: ' + ls.wszystkie + ')' : '')]);
    mie.push(['Pakiet', opisPakietu()]);

    return {
      grupy: [{ nazwa: 'Pracownia', pary: prac }, { nazwa: 'Urządzenie', pary: urz }, { nazwa: 'Pamięć', pary: mie }],
      skrot: { opis: opisUrzadzenia(), tryb: tr.opis, okno: innerWidth + ' × ' + innerHeight, dpr: window.devicePixelRatio || 1, wersja: off.wersjaPamieci, wersjaSerwera: S.WERSJA || null },
      _off: off, _est: est, _trwala: trwala, _ls: ls,
    };
  }
  function stanPakietu() { try { return JSON.parse(localStorage.getItem('pracownia-pakiet') || '{}') || {}; } catch (e) { return {}; } }
  function opisPakietu() {
    const p = stanPakietu(), pob = p.pobrane || {};
    const n = Object.keys(pob).length;
    return n ? 'pobrane ' + ile(n, ['plik', 'pliki', 'plików']) + (p.manifest ? ' z ' + p.manifest.filter((x) => x && x.plik).length : '') : 'nic jeszcze nie pobrano' + (p.manifest ? ' (lista ma ' + p.manifest.filter((x) => x && x.plik).length + ' plików)' : '');
  }
  function pedzlePakietu() {
    const p = stanPakietu(), pob = p.pobrane || {}, kiedy = p.kiedy || {};
    return [['Test A', 'pedzel-test-a'], ['Test B', 'pedzel-test-b'], ['Test C', 'pedzel-test-c'], ['Ściegi Pracowni', 'pedzle-sciegi']]
      .map(([n, id]) => n + ' ' + (pob[id] ? 'wersja ' + pob[id] + (kiedy[id] ? ' (' + dzienGodz(kiedy[id]) + ')' : '') : 'nie'))
      .join(', ');
  }

  /* ---------------- IndexedDB ---------------- */
  function idbOtworz(nazwa, wersja, upgrade) {
    return new Promise((res, rej) => {
      let r;
      try { r = wersja ? indexedDB.open(nazwa, wersja) : indexedDB.open(nazwa); } catch (e) { rej(e); return; }
      // bez upgrade: nie twórz bazy, której nie ma (otwarcie bez wersji tworzy pustą bazę)
      r.onupgradeneeded = () => { try { if (upgrade) upgrade(r.result); else r.transaction.abort(); } catch (e) { rej(e); } };
      r.onsuccess = () => res(r.result);
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); rej(r.error || new Error('nie otworzono bazy')); };
      r.onblocked = () => rej(new Error('baza zablokowana przez inną kartę'));
    });
  }
  function idbUsun(nazwa) {
    return new Promise((res) => {
      try { const r = indexedDB.deleteDatabase(nazwa); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch (e) { res(); }
      setTimeout(res, 4000);
    });
  }
  function idbZadanie(db, magazyn, tryb, fn) {
    return new Promise((res, rej) => {
      let t, q, wynik;
      try { t = db.transaction(magazyn, tryb); q = fn(t.objectStore(magazyn)); } catch (e) { rej(e); return; }
      if (q) q.onsuccess = () => { wynik = q.result; };
      t.oncomplete = () => res(wynik);
      t.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); rej(t.error || (q && q.error) || new Error('błąd zapisu')); };
      t.onabort = () => rej(t.error || (q && q.error) || new Error('transakcja przerwana'));
    });
  }
  const WZOR = (i) => (i * 31 + 7) & 255;
  function bufor5() { const b = new Uint8Array(5 * MB); for (let i = 0; i < b.length; i++) b[i] = WZOR(i); return b; }
  function zgodny(buf) {
    if (!buf || buf.byteLength !== 5 * MB) return false;
    const v = new Uint8Array(buf);
    for (let i = 0; i < v.length; i += 4093) if (v[i] !== WZOR(i)) return false;
    return v[v.length - 1] === WZOR(v.length - 1);
  }
  async function idbProba(wartosc, sprawdzOdczyt) {
    await idbUsun(PROBA);
    const db = await idbOtworz(PROBA, 1, (d) => d.createObjectStore('s'));
    try {
      const t1 = teraz();
      await idbZadanie(db, 's', 'readwrite', (s) => s.put(wartosc, 'proba'));
      const zapis = teraz() - t1, t2 = teraz();
      const w = await idbZadanie(db, 's', 'readonly', (s) => s.get('proba'));
      const wynik = await sprawdzOdczyt(w);
      return 'zapis ' + ms(zapis) + ', odczyt ' + ms(teraz() - t2) + (wynik ? ', ' + wynik : '');
    } finally { try { db.close(); } catch (e) {} await idbUsun(PROBA); }
  }
  async function liczRekordy(db, m) {
    try { return await zCzasem(idbZadanie(db, m, 'readonly', (s) => s.count()), 4000); } catch (e) { return '?'; }
  }

  /* ---------------- płótno ---------------- */
  function plotnoDziala(w, h) {
    let c = null;
    try {
      c = plotno(w, h);
      if (c.width !== w || c.height !== h) return false;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return false;
      g.fillStyle = 'rgb(255,46,147)'; g.fillRect(w - 4, h - 4, 4, 4);
      return blisko(g.getImageData(w - 1, h - 1, 1, 1).data, ROZ, 3);
    } catch (e) { return false; } finally { zwolnij(c); }
  }
  const megapiksele = (w, h) => String(Math.floor(w * h / 1e5) / 10).replace('.', ',') + ' MP';
  const pole = (w, h) => w + ' × ' + h + ' (' + megapiksele(w, h) + ')';
  function testPlotna(w, h, opisBledu) {
    return () => {
      const ok = plotnoDziala(w, h);
      return ok ? { stan: 'PASS', wartosc: megapiksele(w, h) + ', rysuje i oddaje piksele' } : { stan: opisBledu ? 'WARN' : 'FAIL', wartosc: 'nie działa' + (opisBledu ? ': ' + opisBledu : '') };
    };
  }
  function doBloba(c, typ, q) {
    return new Promise((res, rej) => {
      try { c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob oddał pusty wynik'))), typ, q); } catch (e) { rej(e); }
    });
  }
  function rysujProbe(c, napis) {
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgb(255,46,147)'; g.lineWidth = Math.max(2, w / 400);
    const k = Math.max(20, Math.round(w / 24));
    for (let x = k; x < w; x += k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = '#141414';
    g.font = '800 ' + Math.round(w / 8) + 'px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
    g.fillText(napis || 'Pracownia', w / 12, h / 3);
    g.font = '400 ' + Math.round(w / 30) + 'px "Sofia Sans", sans-serif';
    g.fillText('Test Pracowni, ' + dataCzas(Date.now()), w / 12, h / 3 + w / 14);
  }

  /* ---------------- udostępnianie: typy plików, które wysyła Pracownia ---------------- */
  const UDOSTEPNIANIE = [
    ['png', 'obraz.png', 'image/png', 'sylwetki, wzory, karty'],
    ['pdf', 'forma.pdf', 'application/pdf', 'formy, wykroje, Pakiet'],
    ['svg', 'rysunek.svg', 'image/svg+xml', 'rysunek techniczny, formy'],
    ['psd', 'sylwetka.psd', 'image/vnd.adobe.photoshop', 'PSD z warstwami'],
    ['swatches', 'paleta.swatches', 'application/zip', 'palety z narzędzi'],
    ['swatches-pakiet', 'paleta.swatches', 'application/octet-stream', 'palety z Pakietu'],
    ['brushset', 'pedzle.brushset', 'application/octet-stream', 'zestaw pędzli z Pakietu'],
    ['brush', 'pedzel.brush', 'application/octet-stream', 'pędzel testowy z Pakietu'],
    ['brush-zip', 'pedzel.brush', 'application/zip', 'ten sam pędzel opisany jako ZIP'],
    ['ics', 'terminy.ics', 'text/calendar;charset=utf-8', 'Kalendarz'],
    ['pracownia', 'kopia.pracownia', 'application/zip', 'Kopia zapasowa'],
    ['zip', 'teczka.zip', 'application/zip', 'Teczka, Pakiet'],
    ['csv', 'plan.csv', 'text/csv;charset=utf-8', 'Plan kolekcji, Wycena'],
    ['txt', 'raport.txt', 'text/plain', 'ten raport'],
  ];
  function testUdostepniania([id, nazwa, typ, gdzie]) {
    return {
      id: 'udostepnij-' + id, grupa: 'Udostępnianie i schowek', nazwa: 'Okno udostępniania: .' + nazwa.split('.').pop() + ' (' + typ.split(';')[0] + ', ' + gdzie + ')',
      f() {
        if (!navigator.canShare) return { stan: 'WARN', wartosc: 'brak navigator.canShare: plik się pobierze zamiast okna' };
        let ok = false;
        try { ok = navigator.canShare({ files: [new File([new Uint8Array([80, 75, 3, 4, 0, 0, 0, 0])], nazwa, { type: typ })] }); } catch (e) { return { stan: 'FAIL', wartosc: 'błąd: ' + komunikat(e) }; }
        return ok ? { stan: 'PASS', wartosc: 'okno przyjmie plik' } : { stan: 'FAIL', wartosc: 'okno odrzuca, plik się pobierze' };
      },
    };
  }

  /* ---------------- testy automatyczne ---------------- */
  // f(kontekst) → {stan:'PASS'|'FAIL'|'WARN', wartosc} albo wyjątek (= FAIL). limit w ms.
  const TESTY = [
    { id: 'localstorage', grupa: 'Zapis pracy', nazwa: 'localStorage: zapis i odczyt 100 kB',
      f() {
        const k = 'pracownia-diagnostyka-proba', v = 'Pracownia ąę '.repeat(7900);
        localStorage.setItem(k, v);
        const ok = localStorage.getItem(k) === v;
        localStorage.removeItem(k);
        if (!ok) throw new Error('odczyt inny niż zapis');
        const l = kluczePracowni();
        return { stan: l.bajty > 3.5 * MB ? 'WARN' : 'PASS', wartosc: 'Pracownia trzyma tu ' + ile(l.n, ['klucz', 'klucze', 'kluczy']) + ', ' + bajty(l.bajty) + (l.bajty > 3.5 * MB ? ' (blisko limitu 5 MB)' : '') };
      } },
    { id: 'idb-bufor', grupa: 'Zapis pracy', nazwa: 'IndexedDB: ArrayBuffer 5 MB', limit: 30000,
      async f() {
        if (!window.indexedDB) throw new Error('brak IndexedDB');
        const v = await idbProba(bufor5().buffer, (w) => { if (!zgodny(w)) throw new Error('odczytano co innego (' + (w && w.constructor ? w.constructor.name : typeof w) + ')'); return ''; });
        return { stan: 'PASS', wartosc: v };
      } },
    { id: 'idb-blob', grupa: 'Zapis pracy', nazwa: 'IndexedDB: Blob 5 MB', limit: 30000,
      async f() {
        if (!window.indexedDB) throw new Error('brak IndexedDB');
        try {
          const v = await idbProba(new Blob([bufor5()], { type: 'application/octet-stream' }), async (w) => {
            if (!(w instanceof Blob)) throw new Error('odczytano ' + (w && w.constructor ? w.constructor.name : typeof w) + ' zamiast Blob');
            const b = w.arrayBuffer ? await w.arrayBuffer() : await new Response(w).arrayBuffer();
            if (!zgodny(b)) throw new Error('odczytano inne bajty');
            return 'treść zgodna';
          });
          return { stan: 'PASS', wartosc: v };
        } catch (e) {
          // Pracownia zapisuje pliki jako ArrayBuffer, więc brak Blobów w bazie niczego nie psuje
          return { stan: 'WARN', wartosc: 'nie działa (' + komunikat(e) + '). Pracownia zapisuje ArrayBuffer, więc to nie przeszkadza' };
        }
      } },
    { id: 'idb-bazy', grupa: 'Zapis pracy', nazwa: 'Bazy danych Pracowni (nazwy i liczba wpisów)', limit: 30000,
      async f() {
        if (!window.indexedDB) throw new Error('brak IndexedDB');
        const maLista = typeof indexedDB.databases === 'function';
        let nazwy = maLista ? (await zCzasem(indexedDB.databases(), 5000)).map((d) => d.name).filter(Boolean) : BAZY_ZNANE.slice();
        nazwy = nazwy.filter((n) => n !== PROBA).sort();
        const opisy = [];
        for (const n of nazwy) {
          try {
            const db = await zCzasem(idbOtworz(n), 5000);
            try {
              const czesci = [];
              for (const m of Array.from(db.objectStoreNames)) czesci.push(m + ' ' + (await liczRekordy(db, m)));
              opisy.push(n + ' (' + (czesci.join(', ') || 'pusta') + ')');
            } finally { db.close(); }
          } catch (e) { if (maLista) opisy.push(n + ' (nie otworzono: ' + komunikat(e) + ')'); }
        }
        return { stan: 'PASS', wartosc: (opisy.length ? opisy.join('; ') : 'brak baz, Pracownia nic jeszcze w nich nie zapisała') + (maLista ? '' : ' (bez indexedDB.databases, tylko znane nazwy)') };
      } },
    // tylko sprawdza, nie prosi o trwałą pamięć (o to prosi Kopia zapasowa)
    { id: 'trwala-pamiec', grupa: 'Zapis pracy', nazwa: 'Trwała pamięć (navigator.storage.persisted)', limit: 5000,
      async f() {
        const s = navigator.storage;
        if (!s || typeof s.persisted !== 'function') return { stan: 'WARN', wartosc: 'brak navigator.storage.persisted' };
        return (await s.persisted()) ? { stan: 'PASS', wartosc: 'tak' } : { stan: 'WARN', wartosc: 'Safari może usunąć dane przy braku miejsca' };
      } },
    // informacyjny: czy przeglądarka umie sama zapytać, gdzie zapisać plik. Test niczego nie otwiera.
    { id: 'wybor-zapisu', grupa: 'Zapis pracy', nazwa: 'Wybór miejsca zapisu (showSaveFilePicker)',
      f() {
        return typeof window.showSaveFilePicker === 'function' ? { stan: 'PASS', wartosc: 'jest' } : { stan: 'WARN', wartosc: 'brak, pliki wychodzą przez okno udostępniania' };
      } },
    { id: 'plotno-4096', grupa: 'Płótno i obrazy', nazwa: 'Płótno 4096 × 4096', f: testPlotna(4096, 4096) },
    { id: 'plotno-8192x2048', grupa: 'Płótno i obrazy', nazwa: 'Płótno 8192 × 2048', f: testPlotna(8192, 2048) },
    { id: 'plotno-a4', grupa: 'Płótno i obrazy', nazwa: 'Płótno A4 300 dpi (2480 × 3508)', f: testPlotna(2480, 3508) },
    { id: 'plotno-ponad', grupa: 'Płótno i obrazy', nazwa: 'Płótno ponad 16,7 MP (4096 × 4097)', f: testPlotna(4096, 4097, 'limit Safari to 16,7 MP, narzędzia go pilnują') },
    { id: 'plotno-max', grupa: 'Płótno i obrazy', nazwa: 'Największe kwadratowe płótno (do 8192)', limit: 40000,
      async f() {
        const GORA = 8192, KROK = 16;
        if (plotnoDziala(GORA, GORA)) return { stan: 'PASS', wartosc: 'co najmniej ' + pole(GORA, GORA) + ' (górna granica testu)' };
        let lo = 1024, hi = GORA;
        if (!plotnoDziala(lo, lo)) return { stan: 'FAIL', wartosc: 'nawet 1024 × 1024 nie działa' };
        while (hi - lo > KROK) {
          const sr = Math.round((lo + hi) / 2 / KROK) * KROK;
          if (plotnoDziala(sr, sr)) lo = sr; else hi = sr;
          await odpocznij();
        }
        return { stan: lo >= 4096 ? 'PASS' : 'WARN', wartosc: pole(lo, lo) + (lo < 4096 ? ', mniej niż 4096: duże eksporty mogą się nie udać' : '') };
      } },
    { id: 'png-a4', grupa: 'Płótno i obrazy', nazwa: 'PNG A4 300 dpi z płótna (toBlob)', limit: 30000,
      async f(k) {
        const c = plotno(2480, 3508);
        try {
          if (!c.getContext('2d')) throw new Error('brak kontekstu 2d');
          rysujProbe(c, 'Pracownia');
          const t = teraz(), b = await doBloba(c, 'image/png');
          k.png = b;
          if (b.type !== 'image/png' || b.size < 1000) return { stan: 'FAIL', wartosc: 'zły wynik: ' + (b.type || 'bez typu') + ', ' + bajty(b.size) };
          return { stan: 'PASS', wartosc: bajty(b.size) + ', kodowanie ' + ms(teraz() - t) };
        } finally { zwolnij(c); }
      } },
    { id: 'imagebitmap', grupa: 'Płótno i obrazy', nazwa: 'createImageBitmap z pliku PNG', limit: 20000,
      async f(k) {
        if (!window.createImageBitmap) return { stan: 'WARN', wartosc: 'brak, obrazy wczytują się wolniejszą drogą przez <img>' };
        let b = k.png;
        if (!b) { const c = plotno(512, 512); rysujProbe(c); b = await doBloba(c, 'image/png'); zwolnij(c); }
        const t = teraz(), bm = await createImageBitmap(b), czas = teraz() - t;
        const w = bm.width + ' × ' + bm.height;
        if (bm.close) bm.close();
        return { stan: 'PASS', wartosc: w + ', ' + ms(czas) };
      } },
    { id: 'offscreen', grupa: 'Płótno i obrazy', nazwa: 'OffscreenCanvas (2d, convertToBlob)',
      async f() {
        if (typeof OffscreenCanvas === 'undefined') return { stan: 'WARN', wartosc: 'brak (Pracownia z niego nie korzysta)' };
        const oc = new OffscreenCanvas(256, 256), g = oc.getContext('2d');
        if (!g) return { stan: 'WARN', wartosc: 'jest, ale bez kontekstu 2d' };
        g.fillStyle = 'rgb(255,46,147)'; g.fillRect(0, 0, 256, 256);
        if (!oc.convertToBlob) return { stan: 'WARN', wartosc: '2d działa, brak convertToBlob' };
        const b = await oc.convertToBlob({ type: 'image/png' });
        return { stan: b && b.size > 0 ? 'PASS' : 'WARN', wartosc: '2d i convertToBlob, ' + bajty(b ? b.size : 0) };
      } },
    { id: 'kroje', grupa: 'Płótno i obrazy', nazwa: 'Krój Sofia Sans (strona i płótno)', limit: 15000,
      async f() {
        if (!document.fonts || !document.fonts.load) return { stan: 'WARN', wartosc: 'brak document.fonts' };
        const KROJE = [['Sofia Sans', 400], ['Sofia Sans', 700], ['Sofia Sans Condensed', 700], ['Sofia Sans Extra Condensed', 800]];
        const zle = [];
        for (const [r, w] of KROJE) {
          const opis = w + ' 40px "' + r + '"';
          let ok = false;
          try { const f = await document.fonts.load(opis, 'Pracownia źdźbło'); ok = f.length > 0 && document.fonts.check(opis, 'Pracownia źdźbło'); } catch (e) {}
          if (!ok) zle.push(r + ' ' + w);
        }
        // eksporty PNG ładują kroje przez FontFace i rysują nimi na płótnie
        let ff = 'brak FontFace';
        if (window.FontFace) {
          try { await new FontFace('Diagnostyka Sofia', 'url(' + u('fonty/sofia-sans-extra-condensed.woff2') + ')', { weight: '100 900' }).load(); ff = 'FontFace działa'; }
          catch (e) { ff = 'FontFace nie działa (' + komunikat(e) + ')'; }
        }
        const c = plotno(20, 20), g = c.getContext('2d');
        g.font = '800 40px "Sofia Sans Extra Condensed", monospace'; const a = g.measureText('Pracownia ąę').width;
        g.font = '800 40px monospace'; const b = g.measureText('Pracownia ąę').width;
        zwolnij(c);
        const naPlotnie = Math.abs(a - b) > 1;
        const ok = !zle.length && naPlotnie && /działa$/.test(ff);
        return { stan: ok ? 'PASS' : zle.length ? 'FAIL' : 'WARN',
          wartosc: (zle.length ? 'nie wczytano: ' + zle.join(', ') : '4 odmiany wczytane') + ', na płótnie: ' + (naPlotnie ? 'tak' : 'nie, rysuje krój zastępczy') + ', ' + ff + ', fontów w dokumencie: ' + document.fonts.size };
      } },
    { id: 'worker', grupa: 'Wątki i biblioteki', nazwa: 'Web Worker (skan.js, jak w Skanie szkicu)', limit: 15000,
      async f() {
        if (!window.Worker) return { stan: 'FAIL', wartosc: 'brak Worker: skan liczy na stronie, wolniej' };
        const t = teraz(), w = new Worker(u('skan.js'));
        try {
          const odp = await new Promise((res, rej) => {
            w.onmessage = (e) => res(e.data);
            w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); rej(new Error((e && e.message) || 'błąd workera')); };
            w.postMessage({ id: 1, typ: 'zrodlo', dane: { w: 2, h: 2, buf: new Uint8ClampedArray(16).buffer } });
          });
          if (!odp || !odp.ok) throw new Error((odp && odp.blad) || 'zła odpowiedź');
          return { stan: 'PASS', wartosc: 'odpowiada, ' + ms(teraz() - t) };
        } finally { w.terminate(); }
      } },
    { id: 'worker-modul', grupa: 'Wątki i biblioteki', nazwa: 'Worker jako moduł (import formy-fs.js)', limit: 15000,
      async f() {
        if (!window.Worker) return { stan: 'FAIL', wartosc: 'brak Worker' };
        const kod = 'import { WERSJA_FREESEWING } from ' + JSON.stringify(u('formy-fs.js')) + '; postMessage({ ok: true, v: WERSJA_FREESEWING });';
        const url = URL.createObjectURL(new Blob([kod], { type: 'text/javascript' }));
        const t = teraz(); let w = null;
        try {
          w = new Worker(url, { type: 'module' });
          const odp = await new Promise((res, rej) => {
            w.onmessage = (e) => res(e.data);
            w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); rej(new Error((e && e.message) || 'moduł się nie wczytał')); };
          });
          return { stan: odp && odp.ok ? 'PASS' : 'FAIL', wartosc: 'import działa (FreeSewing ' + (odp && odp.v) + '), ' + ms(teraz() - t) };
        } finally { if (w) w.terminate(); URL.revokeObjectURL(url); }
      } },
    // Przymierzalnia 3D: obie spódnice na każdej dokładności, liczone w Workerze jak na stronie (figura EU 38, popelina);
    // czas od zlecenia do spoczynku i liczba punktów symulacji, do porównania iPadów i wersji
    { id: 'przymierzalnia', grupa: 'Wątki i biblioteki', nazwa: 'Przymierzalnia 3D: szycie spódnic (Worker)', limit: 240000,
      async f() {
        if (!window.Worker) return { stan: 'FAIL', wartosc: 'brak Worker: Przymierzalnia nie uszyje spódnicy' };
        await wczytajSkrypt('tkanina.js'); await wczytajSkrypt('awatar.js');
        const [FS, W3D, A, karty] = await Promise.all([formyFs(), import(u('wykroj-3d.js')), window.Awatar.wczytaj(u('awatar.bin')),
          fetch(u('tkaniny.json')).then((r) => r.json()).then((j) => j.tkaniny || [])]);
        const T = window.Tkanina, karta = karty.find((x) => x.id === 'popelina') || karty[0], par = T.parametryZKarty(karta, karty);
        const m = Object.assign({}, FS.PRZYKLAD_EU38), aw = A.zbuduj(m), C = T.cialo(Object.assign({}, aw, { reka: A.reka }));
        const szw = new T.Szwalnia(u('tkanina-worker.js')), czesci = [], NAZWY = { sandy: 'z koła', penelope: 'ołówkowa' }, POZ = { szybka: 'szybka', zwykla: 'zwykła', dokladna: 'dokładna' };
        let najdluzej = 0;
        try {
          for (const forma of ['sandy', 'penelope']) {
            const w = W3D.rozloz(await W3D.zForm(forma, m)), wiersz = [];
            for (const poziom of ['szybka', 'zwykla', 'dokladna']) {
              const t = teraz();
              const W = await new Promise((ok, zle) => { szw.uszyj(w, C, par, { poziom, swiezo: true, gotowe: ok }).catch(zle); });
              const czas = teraz() - t; najdluzej = Math.max(najdluzej, czas);
              wiersz.push(POZ[poziom] + ' ' + ms(czas) + ' (' + W.nSym + ' pkt, ' + liczba(W.czas, 1) + ' s ruchu)');
              await odpocznij();
            }
            czesci.push(NAZWY[forma] + ': ' + wiersz.join(', '));
          }
        } finally { szw.zamknij(); }
        return { stan: najdluzej > 15000 ? 'WARN' : 'PASS', wartosc: czesci.join('; ') + (najdluzej > 15000 ? '; najdłuższe ponad 15 s' : '') };
      } },
    { id: 'pdf-lib', grupa: 'Wątki i biblioteki', nazwa: 'pdf-lib: nowy PDF (vendor/pdf-lib-2.11.1)', limit: 30000,
      async f(k) {
        const t = teraz(), FS = await formyFs(), L = await FS.pdfLib(), wczyt = teraz() - t;
        const t2 = teraz(), d = await L.PDFDocument.create();
        d.setTitle('Test Pracowni'); d.setAuthor(''); d.setProducer('Pracownia'); d.setCreator('Pracownia');
        const s = d.addPage([200, 200]);
        s.drawRectangle({ x: 50, y: 50, width: 100, height: 100, color: L.rgb(1, 46 / 255, 147 / 255) });
        const b = await d.save();
        k.pdf = b;
        return { stan: b && b.length > 200 ? 'PASS' : 'FAIL', wartosc: 'wczytanie ' + ms(wczyt) + ', PDF ' + bajty(b.length) + ' w ' + ms(teraz() - t2) };
      } },
    { id: 'pdfjs', grupa: 'Wątki i biblioteki', nazwa: 'pdf.js: odczyt i rysowanie PDF (vendor/pdfjs-6.5.438)', limit: 40000,
      async f(k) {
        if (!window.Aplikacje || !Aplikacje.teczka || !Aplikacje.teczka.pdfjs) throw new Error('brak aplikacje.js');
        const t = teraz(), lib = await Aplikacje.teczka.pdfjs(), wczyt = teraz() - t;
        if (!k.pdf) return { stan: 'WARN', wartosc: 'wczytany w ' + ms(wczyt) + ', brak PDF do narysowania (pdf-lib nie zadziałał)' };
        const t2 = teraz(), zad = lib.getDocument({ data: new Uint8Array(k.pdf), isEvalSupported: false });
        const c = plotno(200, 200);
        try {
          const doc = await zad.promise, s = await doc.getPage(1), v = s.getViewport({ scale: 1 }), g = c.getContext('2d', { willReadFrequently: true });
          g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200);
          await s.render({ canvasContext: g, viewport: v, canvas: c }).promise;
          const ok = blisko(g.getImageData(100, 100, 1, 1).data, ROZ, 8);
          return { stan: ok ? 'PASS' : 'FAIL', wartosc: 'wczytanie ' + ms(wczyt) + ', strona ' + Math.round(v.width) + ' × ' + Math.round(v.height) + ' narysowana w ' + ms(teraz() - t2) + (ok ? '' : ', ale kolor się nie zgadza') };
        } finally { zwolnij(c); try { zad.destroy(); } catch (e) {} }
      } },
    { id: 'freesewing-wczytanie', grupa: 'Wątki i biblioteki', nazwa: 'FreeSewing: wczytanie wzoru Penelope', limit: 40000,
      async f(k) {
        const t = teraz(), FS = await formyFs(), t2 = teraz();
        await FS.zaladuj('penelope');
        k.fs = FS;
        return { stan: 'PASS', wartosc: 'formy-fs.js ' + ms(t2 - t) + ', wzór ' + ms(teraz() - t2) + ' (FreeSewing ' + FS.WERSJA_FREESEWING + ')' };
      } },
    { id: 'freesewing-forma', grupa: 'Wątki i biblioteki', nazwa: 'FreeSewing: spódnica ołówkowa, EU 38', limit: 40000,
      async f(k) {
        const FS = k.fs || (await formyFs());
        const t = teraz(), r = await FS.draft('penelope', FS.PRZYKLAD_EU38, {}, 1), czas = teraz() - t;
        if (!r.pieces || !r.pieces.length) throw new Error('forma bez elementów');
        return { stan: czas > 4000 ? 'WARN' : 'PASS', wartosc: ile(r.pieces.length, ['element', 'elementy', 'elementów']) + ', arkusz ' + liczba(r.szerMm / 10, 1) + ' × ' + liczba(r.wysMm / 10, 1) + ' cm, rysowanie ' + ms(czas) + (czas > 4000 ? ' (wolno)' : '') };
      } },
    { id: 'color-thief', grupa: 'Wątki i biblioteki', nazwa: 'Color Thief: paleta z obrazu', limit: 15000,
      async f() {
        const t = teraz(), CT = await skrypt('vendor/color-thief-3.5.0/color-thief.global.js', 'ColorThief'), wczyt = teraz() - t;
        const c = plotno(64, 64), g = c.getContext('2d', { willReadFrequently: true });
        [['rgb(255,46,147)', 0, 0], ['rgb(20,20,20)', 32, 0], ['rgb(255,225,74)', 0, 32], ['rgb(47,107,76)', 32, 32]].forEach(([k, x, y]) => { g.fillStyle = k; g.fillRect(x, y, 32, 32); });
        const dane = g.getImageData(0, 0, 64, 64);
        zwolnij(c);
        const p = CT.getPaletteSync(dane, { colorCount: 4, quality: 1, colorSpace: 'oklch' }) || [];
        const hexy = p.map((x) => (x && x.hex ? x.hex() : String(x)));
        return { stan: hexy.length >= 2 ? 'PASS' : 'FAIL', wartosc: 'wczytanie ' + ms(wczyt) + ', kolory: ' + (hexy.join(', ') || 'brak') };
      } },
    { id: 'pakiet', grupa: 'Wątki i biblioteki', nazwa: 'Pakiet: lista plików i pobranie małego PDF (sha256)', limit: 30000,
      async f(k) {
        const p = await przygotujPakiet(true);
        k.pakiet = p;
        return { stan: p.stanTestu, wartosc: p.opis };
      } },
    { id: 'pamiec-offline', grupa: 'Wątki i biblioteki', nazwa: 'Pamięć offline (sw.js) kompletna',
      f(k) {
        const off = k.urz && k.urz._off;
        if (!off || !off.sw) return { stan: 'WARN', wartosc: 'brak service workera w tej przeglądarce' };
        if (!off.kontroler) return { stan: 'WARN', wartosc: 'service worker nie kontroluje strony: odśwież stronę albo otwórz Pracownię z ekranu głównego' };
        const S = off.serwer || {};
        if (S.WERSJA && off.wersjaPamieci && S.WERSJA !== off.wersjaPamieci) return { stan: 'WARN', wartosc: 'w pamięci ' + off.wersjaPamieci + ', na serwerze ' + S.WERSJA + ': zamknij Pracownię i otwórz ją jeszcze raz' };
        if (off.plikiLista == null) return { stan: 'WARN', wartosc: 'w pamięci ' + (off.wersjaPamieci || '?') + ', listy plików z serwera nie sprawdzono' + (navigator.onLine === false ? ' (bez internetu)' : '') };
        if (off.brakuje.length) return { stan: 'FAIL', wartosc: 'brakuje ' + off.brakuje.length + ' z ' + off.plikiLista + ': ' + off.brakuje.slice(0, 8).join(', ') };
        return { stan: 'PASS', wartosc: off.plikiMam + ' z ' + off.plikiLista + ' plików, ' + (off.wersjaPamieci || '?') };
      } },
  ].concat([
    { id: 'udostepnianie', grupa: 'Udostępnianie i schowek', nazwa: 'Okno udostępniania (navigator.share, canShare)',
      f() {
        const s = typeof navigator.share === 'function', c = typeof navigator.canShare === 'function';
        return { stan: s && c ? 'PASS' : 'WARN', wartosc: 'share: ' + tak(s) + ', canShare: ' + tak(c) + (s && c ? '' : '. Pliki się pobiorą zamiast okna') };
      } },
  ], UDOSTEPNIANIE.map(testUdostepniania), [
    { id: 'schowek', grupa: 'Udostępnianie i schowek', nazwa: 'Schowek (navigator.clipboard, ClipboardItem)',
      f() {
        const c = navigator.clipboard || {};
        const r = typeof c.read === 'function', w = typeof c.write === 'function', rt = typeof c.readText === 'function', wt = typeof c.writeText === 'function';
        const ci = typeof window.ClipboardItem === 'function';
        let png = '?'; try { if (ci && ClipboardItem.supports) png = tak(ClipboardItem.supports('image/png')); } catch (e) {}
        return { stan: r && w && ci ? 'PASS' : 'WARN', wartosc: 'read: ' + tak(r) + ', write: ' + tak(w) + ', readText: ' + tak(rt) + ', writeText: ' + tak(wt) + ', ClipboardItem: ' + tak(ci) + (png !== '?' ? ', image/png: ' + png : '') + (r ? '' : '. Wklejanie zostaje przez pole „Dotknij i wybierz Wklej”') };
      } },
    { id: 'aparat-pole', grupa: 'Udostępnianie i schowek', nazwa: 'Aparat z pola pliku (atrybut capture)',
      f() {
        const ok = 'capture' in document.createElement('input');
        return { stan: ok ? 'PASS' : 'WARN', wartosc: ok ? 'obsługiwany: „Zrób zdjęcie” otworzy aparat' : 'brak: zamiast aparatu otworzy się wybór pliku' };
      } },
  ]);

  /* ---------------- Pakiet: mały plik do próby ---------------- */
  let pakietObietnica = null, pakietGotowy = null;
  function przygotujPakiet(odNowa) {
    if (pakietObietnica && !odNowa) return pakietObietnica;
    pakietObietnica = (async () => {
      const w = { stanTestu: 'FAIL', opis: '', blob: null, nazwa: '', poz: null };
      if (!window.Pakiet) { w.opis = 'brak pakiet.js'; return w; }
      const t = teraz();
      let m;
      try { m = await Pakiet.manifest(); }
      catch (e) { w.stanTestu = navigator.onLine === false ? 'WARN' : 'FAIL'; w.opis = 'lista plików się nie wczytała (' + komunikat(e) + ')'; return w; }
      const z = m.lista.filter((p) => p && p.plik);
      const p = z.find((x) => x.id === 'przeliczniki') || z.filter((x) => /pdf$/i.test(x.plik)).sort((a, b) => a.rozmiar - b.rozmiar)[0] || z[0];
      if (!p) { w.opis = 'lista bez plików'; return w; }
      w.poz = p; w.nazwa = p.plik.split('/').pop();
      const lista = ile(z.length, ['plik', 'pliki', 'plików']) + (m.zSieci ? ' z sieci' : ' z pamięci (bez internetu)');
      try {
        const r = await fetch(u(p.plik) + '?v=' + p.wersja);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = new Blob([await r.arrayBuffer()], { type: p.typ || 'application/octet-stream' });
        if (b.size !== p.rozmiar) throw new Error('rozmiar ' + b.size + ' zamiast ' + p.rozmiar);
        let sha = 'bez sprawdzenia sha256 (brak crypto.subtle)';
        if (window.crypto && crypto.subtle) {
          const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer())), (x) => x.toString(16).padStart(2, '0')).join('');
          if (h !== p.sha256) throw new Error('sha256 się nie zgadza');
          sha = 'sha256 zgodne';
        }
        w.blob = b; pakietGotowy = w;
        w.stanTestu = /bez sprawdzenia/.test(sha) ? 'WARN' : 'PASS';
        w.opis = lista + '; ' + p.nazwa + ', ' + bajty(b.size) + ', ' + sha + ', ' + ms(teraz() - t);
      } catch (e) {
        w.stanTestu = navigator.onLine === false ? 'WARN' : 'FAIL';
        w.opis = lista + '; ' + p.nazwa + ': ' + (navigator.onLine === false ? 'bez internetu nie pobierzesz pliku, którego nie było w pamięci' : komunikat(e));
      }
      return w;
    })();
    return pakietObietnica;
  }

  /* ---------------- przebieg ---------------- */
  let trwa = null;
  function sprawdz(opcje) {
    if (trwa) return trwa;
    const o = opcje || {}, na = typeof o.postep === 'function' ? o.postep : () => {};
    trwa = (async () => {
      const kiedy = Date.now(), t0 = teraz(), k = {}, wyniki = [];
      const z = TESTY.length + 1;
      na({ krok: 0, z, nazwa: 'Urządzenie i aplikacja' });
      await sprzatnijKopieSw();
      let urz;
      try { urz = await zCzasem(urzadzenie(), 25000); }
      catch (e) { urz = { grupy: [{ nazwa: 'Urządzenie', pary: [['Urządzenie', opisUrzadzenia()], ['Błąd', komunikat(e)]] }], skrot: { opis: opisUrzadzenia(), tryb: trybOkna().opis, okno: innerWidth + ' × ' + innerHeight, dpr: window.devicePixelRatio || 1 } }; }
      k.urz = urz;
      for (let i = 0; i < TESTY.length; i++) {
        const t = TESTY[i];
        na({ krok: i + 1, z, nazwa: t.nazwa });
        await odpocznij();
        const ts = teraz();
        let r;
        try { r = await zCzasem(Promise.resolve().then(() => t.f(k)), t.limit || 20000); }
        catch (e) { r = { stan: 'FAIL', wartosc: komunikat(e) }; }
        if (!r || !/^(PASS|FAIL|WARN)$/.test(r.stan)) r = { stan: 'FAIL', wartosc: 'test nie zwrócił wyniku' };
        wyniki.push({ id: t.id, grupa: t.grupa, nazwa: t.nazwa, stan: r.stan, wartosc: String(r.wartosc == null ? '' : r.wartosc), ms: Math.round(teraz() - ts) });
        o.poTescie && o.poTescie(wyniki[wyniki.length - 1]);
      }
      const przebieg = { kiedy, ms: Math.round(teraz() - t0), urz: { grupy: urz.grupy, skrot: urz.skrot }, testy: wyniki };
      na({ krok: z, z, nazwa: 'Gotowe' });
      zmien((s) => {
        s.ostatni = przebieg;
        if (urz.skrot && urz.skrot.wersja) s.pamiecWersja = urz.skrot.wersja;
        const tekst = raport(s);
        s.raporty = [{ id: String(kiedy), kiedy, wersja: (urz.skrot && urz.skrot.wersja) || null, licz: licz(wyniki), tekst, wyslano: null }].concat((s.raporty || []).filter((r) => r.id !== String(kiedy))).slice(0, MAKS_RAPORTOW);
      });
      return przebieg;
    })().finally(() => { trwa = null; });
    return trwa;
  }
  const licz = (t) => ({ PASS: t.filter((x) => x.stan === 'PASS').length, FAIL: t.filter((x) => x.stan === 'FAIL').length, WARN: t.filter((x) => x.stan === 'WARN').length });

  /* ---------------- próby ręczne ---------------- */
  const RECZNE = [
    { id: 'paleta', grupa: 'podstawy', skrot: 'paleta', tytul: 'Paleta do Procreate', opis: 'Dotknij i w oknie wybierz Zachowaj w Plikach (Procreate nie ma palet w tym oknie). Potem dotknij pliku w Plikach, a Procreate doda paletę na koniec listy w Kolory, Palety.', przycisk: 'Wyślij paletę', pytanie: 'Czy paleta „Test Pracowni” pojawiła się w Procreate?' },
    { id: 'procreate', grupa: 'podstawy', skrot: 'Procreate', tytul: 'Otwieranie Procreate', opis: 'Safari zapyta, czy otworzyć Procreate. Potem wróć tutaj.', przycisk: 'Otwórz Procreate', pytanie: 'Czy Procreate się otworzył?' },
    { id: 'png', grupa: 'podstawy', skrot: 'PNG', tytul: 'Obraz PNG', opis: 'Dotknij i w oknie wybierz Zachowaj obraz albo Procreate.', przycisk: 'Wyślij obraz PNG', pytanie: 'Czy okno się otworzyło i obraz dało się zapisać?' },
    { id: 'wklej', grupa: 'podstawy', skrot: 'wklejanie', tytul: 'Wklejanie obrazu', opis: 'W Procreate skopiuj warstwę (trzy palce w dół, Kopiuj). Wróć tutaj i dotknij Wklej obraz.', przycisk: 'Wklej obraz', pytanie: 'Czy obraz się wkleił?' },
    { id: 'aparat', grupa: 'podstawy', skrot: 'aparat', tytul: 'Aparat', opis: 'Zrób dowolne zdjęcie. Zostaje na iPadzie, raport zapisze tylko jego rozmiar.', przycisk: 'Zrób zdjęcie', pytanie: 'Czy otworzył się aparat i zdjęcie tu dotarło?' },
    { id: 'pakiet', grupa: 'podstawy', skrot: 'Pakiet', tytul: 'Plik z Pakietu', opis: 'Mały PDF z Pakietu (Przeliczniki). W oknie wybierz Zapisz w Plikach.', przycisk: 'Wyślij plik z Pakietu', pytanie: 'Czy plik zapisał się w Plikach?' },
    // Rysik i Procreate: rzeczy z wersji 48–50, których nie da się sprawdzić poza iPadem
    { id: 'rysik-dlon', grupa: 'v50', skrot: 'dłoń', tytul: 'Dłoń przy Pencilu', opis: 'Otwórz Moodboard, dodaj dowolne zdjęcie i przesuwaj je Pencilem, opierając dłoń o ekran. Potem wróć tutaj.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy tablica stała w miejscu, gdy dłoń leżała na ekranie?' },
    { id: 'dwa-palce', grupa: 'v50', skrot: 'dwa palce', tytul: 'Cofanie dwoma palcami', opis: 'W Moodboardzie przesuń zdjęcie, a potem dotknij ekranu dwoma palcami naraz.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy zdjęcie wróciło na miejsce?' },
    { id: 'trzy-palce', grupa: 'v50', skrot: 'trzy palce', tytul: 'Ponawianie trzema palcami', opis: 'Zaraz po cofnięciu dotknij ekranu trzema palcami naraz. iPadOS może tu pokazać swój pasek edycji, wtedy odpowiedz „Nie zadziałało”.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy zdjęcie znowu się przesunęło?' },
    { id: 'nacisk', grupa: 'v50', skrot: 'nacisk', tytul: 'Nacisk Pencila w Skanie', opis: 'W Skanie szkicu zrób zdjęcie kartki, otwórz zakładkę Poprawki, wybierz Pędzel i narysuj dwie kreski: lekko i mocno.', link: { href: 'skan.html', tekst: 'Otwórz Skan szkicu' }, pytanie: 'Czy mocniej dociśnięta kreska jest grubsza?' },
    { id: 'reka', grupa: 'v50', skrot: 'ręka', tytul: 'Panel dla leworęcznych', opis: 'Na ekranie startowym, w stopce spisu, wybierz Ręka z rysikiem: Lewa i otwórz Rysunek techniczny. Potem ustaw rękę, którą rysujesz na co dzień.', link: { href: 'index.html', tekst: 'Otwórz ekran startowy' }, pytanie: 'Czy panel z opcjami stał po prawej stronie?' },
    { id: 'kopiuj-png', grupa: 'v50', skrot: 'kopiuj PNG', tytul: 'Kopiowanie obrazu do Procreate', opis: 'Dotknij Kopiuj PNG, otwórz Procreate, w dowolnym płótnie przesuń trzema palcami w dół i wybierz Wklej.', typ: 'kopiuj', przycisk: 'Kopiuj PNG', pytanie: 'Czy w Procreate wkleił się różowy obraz testowy?' },
    { id: 'przeciagnij', grupa: 'v50', skrot: 'przeciąganie', tytul: 'Przeciąganie do Procreate', opis: 'Otwórz Procreate obok Pracowni na podzielonym ekranie. Przytrzymaj miniaturę i przeciągnij ją na płótno Procreate.', typ: 'uchwyt', pytanie: 'Czy obraz pojawił się w Procreate?' },
    { id: 'psd-grupy', grupa: 'v50', skrot: 'PSD z grupą', tytul: 'PSD z grupą i kłódkami', opis: 'Dotknij i w oknie wybierz Procreate. W panelu Warstwy powinna być grupa Ubranie z warstwami Kolor, Cienie i Szkic, a warstwy Papier i Siatka z kłódką.', przycisk: 'Wyślij PSD', pytanie: 'Czy grupa i kłódki są w Procreate?' },
    { id: 'stemple', grupa: 'v50', skrot: 'stemple', tytul: 'Stemple do Procreate', opis: 'Dotknij, zachowaj zestaw w Plikach i dotknij pliku w Plikach. W Procreate wybierz pędzel „Guzik, 4 dziurki” z zestawu Stemple Pracowni i raz dotknij płótna Pencilem.', przycisk: 'Wyślij stemple', pytanie: 'Czy jedno dotknięcie postawiło jeden guzik?' },
    { id: 'procreate-plik', grupa: 'v50', skrot: 'plik .procreate', tytul: 'Plik Procreate w Pracowni', opis: 'Dotknij i wybierz w Plikach dowolny rysunek .procreate. Jeśli plik jest szary i nie da się go wybrać, przeciągnij go z Plików na to pole. Ten sam plik przyda się do zapisu w formacie Procreate, więc wyślij go razem z raportem.', typ: 'plik', pytanie: 'Czy podgląd poniżej wygląda jak rysunek w Procreate?' },
    { id: 'projektor', grupa: 'v50', skrot: 'projektor', tytul: 'Projektor i mata', opis: 'Podłącz projektor do iPada jako lustrzane odbicie ekranu, otwórz Projektor, wczytaj dowolny wykrój i dotknij Kalibruj. Zostaw obraz na 5 minut.', link: { href: 'projektor.html', tekst: 'Otwórz Projektor' }, pytanie: 'Czy wykrój był na macie, a ekran nie zgasł przez 5 minut?', pomin: 'Nie mam projektora' },
    // Nowe w wersjach 52–55: rzeczy, których nikt nie sprawdził na iPadzie. Jedno zdanie, co zrobić; przycisk otwiera narzędzie
    // dokładnie w miejscu próby (pakiet.html#p-<id>, plan-30-dni.html#d<N>, slownik.html#haslo=…, rysunek z wzorem w adresie…).
    // Kolejność idzie po narzędziach, żeby jak najmniej skakać między aplikacjami. Odpowiedź: Działa, Nie działa, Nie wiem.
    { id: 'model-3d', grupa: 'v55', skrot: 'model 3D w oknie', tytul: 'Model 3D w oknie udostępniania', opis: 'W Pakiecie dotknij Wyślij przy modelu Bazowa: A-poza, a gdy w oknie nie ma Procreate, wybierz Zachowaj w Plikach i zaimportuj plik w Galerii Procreate.', link: { href: 'pakiet.html#p-3d-bazowa-a-poza', tekst: 'Otwórz model w Pakiecie' }, pytanie: 'Czy Procreate był w oknie udostępniania?' },
    { id: 'model-3d-malowanie', grupa: 'v55', skrot: 'malowanie na modelu', tytul: 'Malowanie na modelu 3D', opis: 'Otwórz model w Procreate, dotknij manekina, dodaj warstwę, narysuj kreskę na tułowiu i obróć model jednym palcem.', przycisk: 'Otwórz Procreate', akcja: 'procreate', pytanie: 'Czy kreska została na tułowiu po obróceniu modelu?' },
    { id: 'model-3d-ar', grupa: 'v55', skrot: 'model w AR', tytul: 'Model 3D w AR', opis: 'Na otwartym modelu w Procreate dotknij Czynności, 3D, View in AR i skieruj iPada na podłogę.', przycisk: 'Otwórz Procreate', akcja: 'procreate', pytanie: 'Czy manekin stanął na podłodze?' },
    { id: 'pakiet-plan', grupa: 'v55', skrot: 'Pakiet w Planie na 30 dni', tytul: 'Plik z Pakietu w Planie na 30 dni', opis: 'Przy dniu 4 dotknij Wyślij przy pliku Chód, przód, gdy wiersz jest już na ekranie.', link: { href: 'plan-30-dni.html#d4', tekst: 'Otwórz dzień 4' }, pytanie: 'Czy okno udostępniania otworzyło się po pierwszym dotknięciu?' },
    { id: 'pakiet-sylwetka', grupa: 'v55', skrot: 'gotowe pozy w Sylwetce', tytul: 'Gotowe pozy w Sylwetce', opis: 'W Sylwetce dotknij pierwszej miniatury w Gotowych pozach z Pakietu.', link: { href: 'generator-sylwetki.html#pozy-pakietu', tekst: 'Otwórz gotowe pozy' }, pytanie: 'Czy okno udostępniania otworzyło się po pierwszym dotknięciu?' },
    { id: 'psd-sylwetka', grupa: 'v55', skrot: 'PSD z Sylwetki w Procreate', tytul: 'PSD z Sylwetki w Procreate', opis: 'Wyślij pierwszą gotową pozę z Sylwetki do Procreate i otwórz w niej panel Warstwy.', link: { href: 'generator-sylwetki.html#pozy-pakietu', tekst: 'Otwórz gotowe pozy' }, pytanie: 'Czy jest grupa Ubranie z warstwami Kolor, Cienie i Szkic, a pod nią warstwy manekina?' },
    { id: 'pakiet-wyzwanie', grupa: 'v55', skrot: 'Pakiet przy wyzwaniu', tytul: 'Plik z Pakietu przy wyzwaniu', opis: 'Pod wyzwaniem dnia, w Plikach z Pakietu, dotknij Wyślij przy pierwszym pliku.', link: { href: 'wyzwanie.html#pliki-wyzwania', tekst: 'Otwórz wyzwanie dnia' }, pytanie: 'Czy okno udostępniania otworzyło się po pierwszym dotknięciu?' },
    { id: 'moodboard-png', grupa: 'v55', skrot: 'PNG tablicy ze wzorami', tytul: 'PNG tablicy z sześcioma wzorami', opis: 'Diagnostyka dopisze do Moodboardu tablicę „Próba z Diagnostyki” z sześcioma wzorami, a ty wyślij z niej PNG i potem możesz ją usunąć.', przycisk: 'Otwórz tablicę próbną', akcja: 'tablica', pytanie: 'Czy PNG tablicy się wysłał i widać na nim wszystkie wzory?' },
    { id: 'inspiracje-tablica', grupa: 'v55', skrot: 'Inspiracje na tablicę', tytul: 'Obraz z Inspiracji na tablicę', opis: 'Dotknij Dodaj do tablicy, wybierz tablicę z listy (lista jest, gdy masz co najmniej dwie tablice) i dotknij Otwórz tablicę.', link: { href: 'inspiracje.html#obraz=met-170006', tekst: 'Otwórz obraz w Inspiracjach' }, pytanie: 'Czy obraz jest na wybranej tablicy?' },
    { id: 'rysunek-pdf', grupa: 'v55', skrot: 'karta PDF ze wzorem', tytul: 'Karta PDF ze wzorem', opis: 'Rysunek otworzy się z pepitką: w menu Więcej formatów dotknij Wyślij kartę techniczną PDF, zachowaj ją w Plikach i otwórz ją tam.', link: { href: 'rysunek-techniczny.html#k=pepitka', tekst: 'Otwórz rysunek z pepitką' }, pytanie: 'Czy na karcie ubranie ma pepitkę, a w materiałach jest jej raport?' },
    { id: 'rysunek-svg', grupa: 'v55', skrot: 'wzór w SVG w Affinity', tytul: 'Wzór z rysunku w SVG', opis: 'W menu Więcej formatów dotknij Wyślij SVG, zachowaj plik w Plikach i otwórz go w Affinity.', link: { href: 'rysunek-techniczny.html#k=pepitka', tekst: 'Otwórz rysunek z pepitką' }, pytanie: 'Czy ubranie w Affinity jest wypełnione pepitką?', pomin: 'Nie mam Affinity' },
    { id: 'svg-affinity', grupa: 'v55', skrot: 'szablony SVG w Affinity', tytul: 'Szablony SVG w Affinity', opis: 'W Pakiecie wyślij ZIP z szablonami SVG do Plików, dotknij go tam, żeby się rozpakował, i otwórz jeden szablon w Affinity.', link: { href: 'pakiet.html#p-manekin-3d-svg', tekst: 'Otwórz ZIP w Pakiecie' }, pytanie: 'Czy szablon otworzył się w Affinity, a linie są ostre po przybliżeniu?', pomin: 'Nie mam Affinity' },
    { id: 'slownik-wstecz', grupa: 'v55', skrot: 'Słownik i powrót gestem', tytul: 'Ze Słownika do Tkanin i z powrotem', opis: 'Przy haśle flizelina dotknij Wkład klejowy w Tkaninach, a potem wróć, przesuwając palcem od lewej krawędzi ekranu.', link: { href: 'slownik.html#haslo=flizelina', tekst: 'Otwórz hasło flizelina' }, pytanie: 'Czy powrót pokazał wiersz flizeliny?', aplikacja: true },
    { id: 'szukanie', grupa: 'v55', skrot: 'szukanie na starcie', tytul: 'Szukanie na starcie', opis: 'Wpisz w pole Szukaj słowo flizelina, dotknij Szukaj na klawiaturze, potem wyniku Wkład klejowy z Tkanin i wróć, przesuwając palcem od lewej krawędzi.', link: { href: 'index.html', tekst: 'Otwórz ekran startowy' }, pytanie: 'Czy otworzyła się karta Wkład klejowy, a powrót pokazał te same wyniki?', aplikacja: true },
    { id: 'ilustracja-ramka', grupa: 'v55', skrot: 'tytuł lekcji bez ramki', tytul: 'Lekcja w Ilustracji', opis: 'Na liście lekcji dotknij dowolnej lekcji.', link: { href: 'ilustracja.html', tekst: 'Otwórz Ilustrację' }, pytanie: 'Czy tytuł lekcji jest bez różowej ramki?' },
    // Nowe w wersjach 59–65: Rysunek techniczny w trybie Własny (Pencil), Przymierzalnia i Moodboard. Odpowiedź: Działa, Nie działa, Nie wiem.
    // Kolejność idzie po narzędziach. Rysunek: przy każdej próbie najpierw kartka od zera (Nowy rysunek, Od zera, Dalej), jeśli jeszcze jej nie ma.
    { id: 'wlasny-lustro', grupa: 'v65', skrot: 'lustro przy kresce', tytul: 'Lustro przy kresce Pencilem', opis: 'Dotknij Nowy rysunek, wybierz Od zera i Dalej. Przy włączonym Lustrze narysuj Pencilem kilka kresek po lewej stronie osi, szybko i wolno.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy druga połowa rysuje się sama, a kreska nie skacze pod rysikiem?' },
    { id: 'wlasny-dlon', grupa: 'v65', skrot: 'dłoń w rysunku', tytul: 'Dłoń oparta o ekran przy rysowaniu', opis: 'W Rysunku technicznym, w trybie Własny, oprzyj dłoń o ekran i rysuj Pencilem.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy dłoń nic nie narysowała i nie przesunęła kartki?' },
    { id: 'wlasny-cofanie', grupa: 'v65', skrot: 'cofanie w rysunku', tytul: 'Cofanie i ponawianie palcami', opis: 'Narysuj trzy kreski. Dotknij ekranu dwoma palcami naraz, a potem trzema. Jeśli iPadOS pokaże pasek edycji, odpowiedz Nie działa.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy dwa palce cofnęły kreskę, a trzy ją przywróciły?' },
    { id: 'wlasny-przyblizanie', grupa: 'v65', skrot: 'przybliżanie rysunku', tytul: 'Przybliżanie i przesuwanie kartki', opis: 'Dwoma palcami przybliż kartkę, potem odsuń. Po narysowaniu kreski rysikiem przesuń kartkę jednym palcem.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy kartka przybliża się i jeden palec ją przesuwa, a rysik nadal rysuje?' },
    { id: 'wlasny-rekaw', grupa: 'v65', skrot: 'punkt rękawa', tytul: 'Punkt rękawa po zamianie sukienki', opis: 'W trybie Z części złóż sukienkę, dotknij Własny i potwierdź Rysuj po swojemu. Przeciągnij Pencilem punkt konturu rękawa.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy rusza się też odbicie po drugiej stronie i nic nie zacina?' },
    { id: 'wlasny-z-czesci', grupa: 'v65', skrot: 'Z części i Własny', tytul: 'Przełącznik Z części i Własny', opis: 'Na sukience z części dotknij Własny i potwierdź. Potem otwórz Zapisane rysunki i dotknij Z części.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy wersja z części jest w Zapisanych, a powrót do niej działa?' },
    { id: 'wlasny-zapis', grupa: 'v65', skrot: 'zapis po zamknięciu', tytul: 'Zapis po zamknięciu Pracowni', opis: 'Narysuj kreskę, od razu otwórz przełącznik aplikacji i zamknij Pracownię. Otwórz ją ponownie i wróć do tego rysunku.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy ostatnia kreska jest na rysunku?' },
    { id: 'wlasny-png', grupa: 'v65', skrot: 'PNG własnego rysunku', tytul: 'PNG własnego rysunku w Procreate', opis: 'W trybie Własny dotknij Wyślij PNG i wybierz Procreate. W Procreate sprawdź kolor linii i tło.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy linie są czarne, a tło przezroczyste?' },
    { id: 'wlasny-pdf', grupa: 'v65', skrot: 'karta PDF własnego rysunku', tytul: 'Karta PDF własnego rysunku', opis: 'W trybie Własny otwórz menu Więcej formatów, dotknij Wyślij kartę techniczną PDF, zachowaj ją w Plikach i otwórz ją tam.', link: { href: 'rysunek-techniczny.html', tekst: 'Otwórz Rysunek techniczny' }, pytanie: 'Czy na karcie jest twój rysunek przodu i tyłu?' },
    { id: 'przymierzalnia-postacie', grupa: 'v65', skrot: '11 postaci', tytul: 'Postacie w Przymierzalni', opis: 'W panelu Postać dotknij po kolei każdej z postaci, od Twoich wymiarów do ostatniej męskiej. Przy kilku z nich zmień też spódnicę.', link: { href: 'przymierzalnia.html', tekst: 'Otwórz Przymierzalnię' }, pytanie: 'Czy każda postać się wczytała, a zmiana rozmiaru jest płynna?' },
    { id: 'moodboard-kolor', grupa: 'v65', skrot: 'jeden kolor z koła', tytul: 'Dodaj kolor w systemowym kole', opis: 'Dotknij Kolor na pasku Dodaj na tablicę i w kole przesuwaj palcem po różnych barwach. Zamknij koło.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy na tablicy pojawiła się jedna próbka koloru?' },
    { id: 'moodboard-pasek', grupa: 'v65', skrot: 'pasek Moodboardu', tytul: 'Pasek dodawania na tablicy', opis: 'Obejrzyj pasek Dodaj na tablicę pod tablicą, najpierw w pionie, potem w poziomie.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy pasek stoi w jednym rzędzie w obu ustawieniach?' },
    { id: 'moodboard-kroje', grupa: 'v65', skrot: '13 krojów', tytul: 'Kroje napisów', opis: 'Dotknij Tekst na pasku, a w panelu elementu przewiń listę Krój. Dotknij kilku krojów.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy jest 13 krojów i każda nazwa jest napisana swoim krojem?' },
    { id: 'moodboard-kroje-offline', grupa: 'v65', skrot: 'kroje bez internetu', tytul: 'Kroje bez internetu', opis: 'Włącz tryb samolotowy, zamknij Pracownię i otwórz ją z ikony. W Moodboardzie dodaj tekst i dotknij kilku krojów.', link: { href: 'moodboard.html', tekst: 'Otwórz Moodboard' }, pytanie: 'Czy kroje wyglądają tak samo jak z internetem?' },
  ];
  // odpowiedź w próbie ręcznej: 'tak', 'nie', 'nie-wiem' (grupa v55), 'pomin' (karta z polem pomin, np. „Nie mam projektora”) albo null
  const ODP_RAPORT = { tak: 'zadziałało', nie: 'nie zadziałało', 'nie-wiem': 'nie wiem', pomin: 'nie dotyczy' };
  const ODP_KROTKO = { tak: 'tak', nie: 'nie', 'nie-wiem': 'nie wiem', pomin: 'nie dotyczy' };   // krotko() i sekcja „Rysik i Procreate”
  const ODP_V55 = { tak: 'działa', nie: 'nie działa', 'nie-wiem': 'nie wiem' };                  // sekcja „Nowe w wersjach 52–55”
  const GRUPA_V55 = 'Nowe w wersjach 52–55';
  const GRUPA_V65 = 'Nowe w wersjach 59–65';
  const MAKS_UWAGI = 300;
  const PEDZLE = ['A', 'B', 'C'];
  const OPIS_PEDZLA = { tak: 'tak', nie: 'nie', 'nie-zaimportowal': 'nie zaimportował się', 'nie-sprawdzalam': 'nie sprawdzono' };
  const v55 = (id) => RECZNE.some((r) => r.id === id && r.grupa === 'v55');
  function odpowiedz(id, wartosc, szczegol, uwaga) {
    return zmien((s) => {
      const o = s.odpowiedzi[id] || {};
      if (wartosc !== undefined) {
        o.stan = wartosc; o.kiedy = Date.now();
        // próby z gestem wstecz zależą od trybu: zapamiętaj, gdzie padła odpowiedź
        if (v55(id)) { if (wartosc) o.zEkranu = trybOkna().zEkranu; else delete o.zEkranu; }
      }
      if (szczegol !== undefined) { o.szczegol = szczegol; o.kiedySzczegol = Date.now(); }
      if (uwaga !== undefined) { const t = String(uwaga || '').replace(/\s+/g, ' ').trim().slice(0, MAKS_UWAGI); if (t) o.uwaga = t; else delete o.uwaga; }
      s.odpowiedzi[id] = o;
      odswiezBiezacy(s);
    });
  }
  function pedzel(lit, wartosc) { return zmien((s) => { s.pedzle[lit] = wartosc; odswiezBiezacy(s); }); }
  function uwagi(tekst) { return zmien((s) => { s.uwagi = String(tekst || '').slice(0, 4000); odswiezBiezacy(s); }); }
  // najnowszy raport w historii idzie za odpowiedziami, dopóki nie został wysłany
  function odswiezBiezacy(s) {
    const r = s.raporty && s.raporty[0];
    if (r && !r.wyslano && s.ostatni && r.id === String(s.ostatni.kiedy)) r.tekst = raport(s);
  }

  /* ---------------- raport ---------------- */
  const STAN_PL = { PASS: 'działa', FAIL: 'nie działa', WARN: 'uwaga' };
  // WERSJA z sw.js na serwerze, gdy strona ją sprawdziła (urzadzenie() przy otwarciu Diagnostyki); bez zapisu w stanie
  let wersjaSerwera = null;
  // Wersja do raportu: ta, która działa (pamięć offline service workera), a bez niej WERSJA z sw.js na serwerze.
  function opisWersji(s) {
    const sk = (s.ostatni && s.ostatni.urz && s.ostatni.urz.skrot) || {};
    const pamiec = s.pamiecWersja || sk.wersja || null, serwer = wersjaSerwera || sk.wersjaSerwera || null;
    if (pamiec) return pamiec + ' (pamięć offline)' + (serwer && serwer !== pamiec ? ', na serwerze ' + serwer : '');
    return serwer ? serwer + ' (z serwera, strona nie jest w pamięci offline)' : 'nieznana';
  }
  // Sekcja „Nowe w wersjach 52–55”: wersja, tryb okna i jeden wiersz na próbę (skrot: odpowiedź (szczegół; tryb; uwaga))
  // Sekcja „Nowe w wersjach 59–65” ma ten sam kształt (grupa v65, bez prób z gestem wstecz)
  function sekcjaV55(s, grupa, tytul) {
    grupa = grupa || 'v55'; tytul = tytul || GRUPA_V55;
    const tr = trybOkna(), L = [tytul];
    L.push('  Wersja: ' + opisWersji(s));
    L.push('  Uruchomiona: ' + tr.opis + ' (navigator.standalone: ' + (tr.st === undefined ? 'brak' : String(tr.st)) + ', display-mode: ' + tr.dm + ')');
    RECZNE.filter((r) => r.grupa === grupa).forEach((r) => {
      const a = (s.odpowiedzi || {})[r.id] || {};
      const pomin = r.pomin || 'nie dotyczy', st = a.stan === 'pomin' ? pomin.charAt(0).toLowerCase() + pomin.slice(1) : ODP_V55[a.stan] || 'bez odpowiedzi';
      const dop = [a.szczegol || ''];
      if (r.aplikacja && a.stan && typeof a.zEkranu === 'boolean') dop.push(a.zEkranu ? 'z ekranu głównego' : 'w karcie przeglądarki');
      if (a.uwaga) dop.push('uwaga: ' + a.uwaga);
      const d = dop.filter(Boolean).join('; ');
      L.push('  ' + r.skrot + ': ' + st + (d ? ' (' + d + ')' : ''));
    });
    return L;
  }
  function raport(sx) {
    const s = sx || stan(), o = s.ostatni, L = [];
    L.push('Pracownia, raport diagnostyki');
    L.push('Utworzono: ' + dataCzas(Date.now()));
    L.push(o ? 'Testy automatyczne z: ' + dataCzas(o.kiedy) + ' (trwały ' + ms(o.ms) + ')' : 'Testów automatycznych jeszcze nie uruchomiono.');
    L.push(''); L.push('Podsumowanie');
    krotkieLinie(s).slice(2).forEach((x) => L.push('  ' + x));
    if (o && o.testy) {
      const uw = o.testy.filter((t) => t.stan === 'WARN' && !/^udostepnij-/.test(t.id)).map((t) => t.nazwa);
      if (uw.length) L.push('  Z uwagą: ' + uw.join('; '));
      const ud = o.testy.filter((t) => /^udostepnij-/.test(t.id));
      if (ud.length) {
        const rozsz = (t) => { const m = /: (\.[a-z]+) \(([^,)]+)/.exec(t.nazwa); return m ? [m[1], m[2].split('/').pop()] : [t.nazwa, '']; };
        const roz = (t) => { const [e, typ] = rozsz(t); return ud.filter((x) => rozsz(x)[0] === e).length > 1 ? e + ' (' + typ + ')' : e; };
        const przyj = ud.filter((t) => t.stan === 'PASS').map(roz), odrz = ud.filter((t) => t.stan === 'FAIL').map(roz);
        L.push('  Okno udostępniania: ' + (!przyj.length && !odrz.length ? 'brak w tej przeglądarce, pliki się pobierają' : 'przyjmuje ' + (przyj.join(', ') || 'nic') + (odrz.length ? '; odrzuca ' + odrz.join(', ') : '')));
      }
    }
    // nowe próby na górze raportu: to je czyta się najpierw, a testy automatyczne bywają długie
    L.push(''); sekcjaV55(s, 'v65', GRUPA_V65).forEach((x) => L.push(x));
    L.push(''); sekcjaV55(s).forEach((x) => L.push(x));
    if (o && o.urz) {
      o.urz.grupy.forEach((g) => { L.push(''); L.push(g.nazwa); g.pary.forEach(([k, v]) => L.push('  ' + k + ': ' + v)); });
    } else {
      L.push(''); L.push('Urządzenie'); L.push('  Rozpoznane: ' + opisUrzadzenia()); L.push('  Przeglądarka: ' + navigator.userAgent);
      L.push('  Okno: ' + innerWidth + ' × ' + innerHeight + ', gęstość ' + liczba(window.devicePixelRatio || 1, 2) + ', ' + trybOkna().opis);
    }
    if (o && o.testy) {
      const c = licz(o.testy);
      L.push(''); L.push('Testy automatyczne: ' + c.PASS + ' PASS, ' + c.FAIL + ' FAIL, ' + c.WARN + ' WARN');
      let g = null;
      o.testy.forEach((t) => {
        if (t.grupa !== g) { g = t.grupa; L.push('  ' + g); }
        L.push('    ' + (t.stan + '    ').slice(0, 5) + t.nazwa + ': ' + t.wartosc + ' (' + ms(t.ms) + ')');
      });
    }
    L.push(''); L.push('Sprawdzone ręcznie');
    RECZNE.filter((r) => r.grupa === 'podstawy').forEach((r) => {
      const a = (s.odpowiedzi || {})[r.id] || {};
      const st = ODP_RAPORT[a.stan] || 'brak odpowiedzi';
      const sz = [a.kiedy ? dzienGodz(a.kiedy) : '', a.szczegol || ''].filter(Boolean).join('; ');
      L.push('  ' + r.tytul + ': ' + st + (sz ? ' (' + sz + ')' : ''));
    });
    L.push(''); L.push('Rysik i Procreate (wersje 48–50)');
    RECZNE.filter((r) => r.grupa === 'v50').forEach((r) => {
      const a = (s.odpowiedzi || {})[r.id] || {};
      L.push('  ' + r.skrot + ': ' + (ODP_KROTKO[a.stan] || 'bez odpowiedzi') + (a.szczegol ? ' (' + a.szczegol + ')' : ''));
    });
    L.push(''); L.push('Pędzle');
    PEDZLE.forEach((p) => L.push('  Test ' + p + ' rysuje po imporcie? ' + (OPIS_PEDZLA[(s.pedzle || {})[p]] || 'brak odpowiedzi')));
    L.push('  Pobrane z Pakietu: ' + pedzlePakietu());
    L.push(''); L.push('Co nie działa');
    L.push(s.uwagi && s.uwagi.trim() ? s.uwagi.trim().split('\n').map((x) => '  ' + x).join('\n') : '  (nic nie wpisano)');
    return L.join('\n');
  }

  function krotko() { return krotkieLinie(stan()).join('\n'); }
  function krotkieLinie(s) {
    const o = s.ostatni, sk = (o && o.urz && o.urz.skrot) || {};
    const strona = (location.pathname.split('/').pop() || 'index.html');
    const wersja = s.pamiecWersja || sk.wersja || 'wersja nieznana';
    const l1 = 'Pracownia ' + wersja + ', strona ' + strona + ', ' + dataCzas(Date.now());
    const l2 = opisUrzadzenia() + ', ' + trybOkna().opis + ', okno ' + innerWidth + ' × ' + innerHeight + ' @' + liczba(window.devicePixelRatio || 1, 2);
    let l3 = 'Diagnostyka: jeszcze nie uruchomiona', l4 = 'Nie działa: nie wiadomo';
    if (o && o.testy) {
      const c = licz(o.testy);
      l3 = 'Diagnostyka ' + dataCzas(o.kiedy) + ': ' + c.PASS + ' działa, ' + c.FAIL + ' nie działa, ' + c.WARN + ' z uwagą';
      const zle = o.testy.filter((t) => t.stan === 'FAIL').map((t) => t.nazwa);
      l4 = 'Nie działa: ' + (zle.length ? zle.slice(0, 4).join('; ') + (zle.length > 4 ? ' i ' + (zle.length - 4) + ' innych' : '') : 'nic z testów automatycznych');
    }
    const p = PEDZLE.map((x) => x + ' ' + (OPIS_PEDZLA[(s.pedzle || {})[x]] || '?')).join(', ');
    const r = RECZNE.filter((x) => (s.odpowiedzi || {})[x.id] && s.odpowiedzi[x.id].stan).map((x) => x.skrot + ' ' + (ODP_KROTKO[s.odpowiedzi[x.id].stan] || 'nie'));
    const l5 = 'Pędzle: ' + p + '. Próby ręczne: ' + (r.length ? r.join(', ') : 'brak');
    return [l1, l2, l3, l4, l5];
  }

  // w tle: zapamiętaj wersję z pamięci offline, żeby krotko() znało ją na każdej stronie
  function odswiezWersje() {
    if (!window.caches) return;
    caches.keys().then((ks) => {
      const v = ks.filter((k) => /-v\d+$/.test(k)).sort((a, b) => Number(/(\d+)$/.exec(a)[1]) - Number(/(\d+)$/.exec(b)[1]))[0];
      if (v && stan().pamiecWersja !== v) zmien((s) => { s.pamiecWersja = v; });
    }).catch(() => {});
  }

  /* =====================================================================
     Strona diagnostyka.html
     ===================================================================== */
  function strona() {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let toastCzas;
    function toast(t) { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toastCzas); toastCzas = setTimeout(() => el.classList.remove('on'), 2600); }

    /* ---- urządzenie i testy ---- */
    function rysujUrzadzenie(urz) {
      const el = $('urzadzenie');
      el.innerHTML = '<table><tbody>' + urz.grupy.map((g) => '<tr><th colspan="2">' + esc(g.nazwa) + '</th></tr>' + g.pary.map(([k, v]) => '<tr><td class="klucz">' + esc(k) + '</td><td class="wart">' + esc(v) + '</td></tr>').join('')).join('</tbody><tbody>') + '</tbody></table>';
    }
    function rysujTesty(testy, wTrakcie) {
      const el = $('testy');
      if (!testy || !testy.length) { el.innerHTML = '<div class="pusto"><strong>Tu pojawią się wyniki</strong>Dotknij Sprawdź iPada.</div>'; return; }
      const grupy = [];
      testy.forEach((t) => { let g = grupy.find((x) => x.nazwa === t.grupa); if (!g) grupy.push(g = { nazwa: t.grupa, t: [] }); g.t.push(t); });
      el.innerHTML = '<table class="wyniki"><thead><tr><th>Test</th><th>Wynik</th><th>Szczegóły</th><th class="liczba czas">Czas</th></tr></thead>' + grupy.map((g) => '<tbody><tr><th colspan="4">' + esc(g.nazwa) + '</th></tr>' +
        g.t.map((t) => '<tr data-id="' + esc(t.id) + '"><td>' + esc(t.nazwa) + '</td><td class="st st-' + t.stan.toLowerCase() + '">' + STAN_PL[t.stan] + '</td><td class="wart">' + esc(t.wartosc) + '</td><td class="liczba czas">' + ms(t.ms) + '</td></tr>').join('') + '</tbody>').join('') + '</table>' +
        (wTrakcie ? '' : '');
    }
    function rysujPodsumowanie(o) {
      const w = $('wynik'), op = $('wynik-opis'), li = $('lista-bledow');
      if (!o || !o.testy) { w.textContent = ''; op.textContent = ''; $('wynik-kiedy').textContent = ''; li.innerHTML = ''; return; }
      const c = licz(o.testy), n = o.testy.length;
      w.textContent = c.PASS + ' z ' + n;
      op.textContent = 'działa. Nie działa: ' + c.FAIL + ', z uwagą: ' + c.WARN + '.';
      $('wynik-kiedy').textContent = 'Wyniki z ' + dataCzas(o.kiedy) + '.';
      const zle = o.testy.filter((t) => t.stan === 'FAIL');
      li.innerHTML = zle.slice(0, 6).map((t) => '<li>' + esc(t.nazwa) + '</li>').join('') + (zle.length > 6 ? '<li>i ' + (zle.length - 6) + ' innych</li>' : '');
      li.classList.toggle('ukryj', !zle.length);
    }
    function rysujRaport() {
      const s = stan();
      $('raport').textContent = raport(s);
      const lista = $('poprzednie'), r = s.raporty || [];
      if (!r.length) { lista.innerHTML = '<p class="male">Jeszcze nie ma zapisanych raportów. Każde sprawdzenie zapisuje jeden, najwyżej ' + MAKS_RAPORTOW + '.</p>'; return; }
      lista.innerHTML = '<table><thead><tr><th>Kiedy</th><th>Wersja</th><th>Wynik</th><th>Wysłany</th><th><span class="sr">Akcja</span></th></tr></thead><tbody>' + r.map((x) =>
        '<tr><td>' + esc(dataCzas(x.kiedy)) + '</td><td>' + esc(x.wersja || '?') + '</td><td>' + (x.licz ? x.licz.PASS + ' działa, ' + x.licz.FAIL + ' nie, ' + x.licz.WARN + ' uwagi' : '') + '</td><td>' + (x.wyslano ? esc(dzienGodz(x.wyslano)) : 'nie') + '</td>' +
        '<td class="liczba"><button class="btn cichy mala" type="button" data-kopiuj="' + esc(x.id) + '">Kopiuj</button></td></tr>').join('') + '</tbody></table>';
    }

    let pokazany = stan().ostatni;
    rysujTesty(pokazany && pokazany.testy);
    rysujPodsumowanie(pokazany);
    if (pokazany && pokazany.urz) rysujUrzadzenie(pokazany.urz);
    urzadzenie().then((u2) => {
      if (!trwa) rysujUrzadzenie(u2);
      // wersja do sekcji „Nowe w wersjach 52–55”, także bez testu automatycznego
      wersjaSerwera = (u2.skrot && u2.skrot.wersjaSerwera) || null;
      if (u2.skrot && u2.skrot.wersja && stan().pamiecWersja !== u2.skrot.wersja) zmien((s) => { s.pamiecWersja = u2.skrot.wersja; });
      rysujRaport();
    }).catch(() => {});
    if (pokazany) $('sprawdz').textContent = 'Sprawdź jeszcze raz';
    $('postep').textContent = pokazany ? 'Wynik zapisany na tym iPadzie. Po aktualizacji Pracowni sprawdź jeszcze raz.' : ile(TESTY.length, ['test', 'testy', 'testów']) + '. Wynik zostanie na tym iPadzie.';

    const tasma = $('tasma');
    $('sprawdz').addEventListener('click', async () => {
      const b = $('sprawdz');
      if (b.disabled) return;
      b.disabled = true; b.textContent = 'Sprawdzam…';
      $('postep').textContent = 'Zaczynam.';
      const czesciowe = [];
      document.documentElement.dataset.diagnostyka = 'trwa';
      try {
        const o = await sprawdz({
          postep: (p) => {
            tasma.style.setProperty('--wartosc', p.z ? p.krok / p.z : 0);
            tasma.setAttribute('aria-valuenow', p.krok); tasma.setAttribute('aria-valuemax', p.z);
            $('postep').textContent = p.krok < p.z ? p.krok + ' z ' + p.z + ': ' + p.nazwa : 'Gotowe.';
          },
          poTescie: (t) => { czesciowe.push(t); rysujTesty(czesciowe, true); },
        });
        rysujTesty(o.testy); rysujPodsumowanie(o); rysujUrzadzenie(o.urz); rysujRaport();
        $('postep').textContent = 'Gotowe w ' + ms(o.ms) + '. Wynik zapisany na tym iPadzie.';
        toast('Sprawdzono: ' + licz(o.testy).PASS + ' z ' + o.testy.length + ' działa');
      } catch (e) {
        $('postep').textContent = 'Test przerwany: ' + komunikat(e) + '. Dotknij, żeby spróbować jeszcze raz.';
      } finally {
        b.disabled = false; b.textContent = 'Sprawdź jeszcze raz';
        document.documentElement.dataset.diagnostyka = 'gotowe';
      }
    });

    /* ---- próby ręczne ---- */
    const OPIS_WYSYLKI = { udostepniono: 'okno udostępniania: wysłano', anulowano: 'okno udostępniania zamknięte bez wyboru', pobrano: 'okno się nie otworzyło, plik pobrany' };
    function wyslijProbe(id, blob, nazwa) {
      if (!window.Aplikacje || !Aplikacje.wyslijPlik) { toast('Brak aplikacje.js. Odśwież stronę.'); return; }
      // bez await przed wywołaniem: Safari otwiera okno udostępniania tylko w czasie stuknięcia
      Aplikacje.wyslijPlik(blob, nazwa, { teczka: false, punkty: false })
        .then((w) => { odpowiedz(id, undefined, OPIS_WYSYLKI[w] || w); odswiezKarte(id); rysujRaport(); const t = Aplikacje.komunikat ? Aplikacje.komunikat(w, nazwa, nazwa) : ''; if (/\.(swatches|brush|brushset|ase)$/i.test(nazwa) && t) toast(t); else if (w === 'pobrano') toast('Pobieram: ' + nazwa); })
        .catch((e) => { odpowiedz(id, undefined, 'błąd: ' + komunikat(e)); odswiezKarte(id); rysujRaport(); });
    }
    // PNG do próby: gotowy przed stuknięciem
    let pngProby = null;
    function przygotujPng() {
      const c = plotno(1200, 800);
      try {
        rysujProbe(c, 'Test Pracowni');
        return doBloba(c, 'image/png').then((b) => { pngProby = b; zwolnij(c); }, () => zwolnij(c));
      } catch (e) { zwolnij(c); return Promise.resolve(); }
    }
    function pngTeraz() {
      if (pngProby) return pngProby;
      const c = plotno(600, 400); rysujProbe(c, 'Test Pracowni');
      const d = atob(c.toDataURL('image/png').split(',')[1]), b = new Uint8Array(d.length);
      for (let i = 0; i < d.length; i++) b[i] = d.charCodeAt(i);
      zwolnij(c);
      return new Blob([b], { type: 'image/png' });
    }
    const pngGotowe = (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(przygotujPng, przygotujPng);

    // PSD próbne 600 × 400: Papier i Siatka z kłódką, grupa Ubranie (Kolor, Cienie w trybie Pomnóż, Szkic z napisem)
    async function psdProby() {
      await wczytajSkrypt('psd.js');
      try { if (document.fonts && document.fonts.load) await document.fonts.load('800 56px "Sofia Sans Extra Condensed"', 'Test Pracowni'); } catch (e) {}
      const W = 600, H = 400, K = Kolor.plotno();
      const ksztalt = (g) => { g.beginPath(); g.moveTo(240, 90); g.lineTo(360, 90); g.lineTo(440, 350); g.lineTo(160, 350); g.closePath(); };
      const siatka = plotno(W, H), kolor = plotno(W, H), cienie = plotno(W, H), szkic = plotno(W, H);
      try {
        let g = siatka.getContext('2d');
        g.strokeStyle = K.linia; g.globalAlpha = 0.5; g.lineWidth = 1;
        for (let x = 50; x < W; x += 50) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
        for (let y = 50; y < H; y += 50) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
        g = kolor.getContext('2d'); g.fillStyle = K.linia; ksztalt(g); g.fill();
        g = cienie.getContext('2d'); g.fillStyle = '#9a9a9a';
        g.beginPath(); g.moveTo(320, 90); g.lineTo(360, 90); g.lineTo(440, 350); g.lineTo(360, 350); g.closePath(); g.fill();
        g = szkic.getContext('2d'); g.strokeStyle = '#141414'; g.lineWidth = 4; g.lineJoin = 'round'; ksztalt(g); g.stroke();
        g.fillStyle = '#141414'; g.font = '800 56px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; g.fillText('Test Pracowni', 24, 64);
        return PSD.zapisz({ width: W, height: H, warstwy: [
          { nazwa: 'Papier', kolor: '#ffffff', zablokowana: true },
          { nazwa: 'Siatka', canvas: siatka, zablokowana: true },
          { grupa: 'Ubranie', warstwy: [{ nazwa: 'Kolor', canvas: kolor }, { nazwa: 'Cienie', canvas: cienie, tryb: 'pomnoz' }, { nazwa: 'Szkic', canvas: szkic }] },
        ] });
      } finally { [siatka, kolor, cienie, szkic].forEach(zwolnij); }
    }
    async function stempleProby() {
      for (const src of ['swatches.js', 'pedzel.js', 'stemple-szablon.js', 'stemple.js']) await wczytajSkrypt(src);
      return Stemple.zbuduj();
    }

    async function opiszObraz(f) {
      let wym = '';
      try { if (window.createImageBitmap) { const bm = await createImageBitmap(f); wym = ', ' + bm.width + ' × ' + bm.height; if (bm.close) bm.close(); } } catch (e) { wym = ', nie dało się odczytać obrazu'; }
      return (f.type || 'bez typu') + ', ' + bajty(f.size) + wym;
    }
    function pokazObraz(id, f) {
      const el = document.querySelector('.reczna[data-id="' + id + '"] .proba-podglad');
      if (!el) return;
      const url = URL.createObjectURL(f), img = new Image();
      img.alt = 'Podgląd: ' + (f.name || 'obraz'); img.onload = () => setTimeout(() => URL.revokeObjectURL(url), 1000); img.src = url;
      el.innerHTML = ''; el.appendChild(img); el.classList.remove('ukryj');
    }
    async function obrazDotarl(id, f) {
      if (!f) return;
      pokazObraz(id, f);
      const opis = await opiszObraz(f);
      const s = stan(), a = s.odpowiedzi[id];
      odpowiedz(id, a && a.stan ? undefined : 'tak', opis);
      odswiezKarte(id); rysujRaport();
      toast(id === 'wklej' ? 'Wklejono obraz' : 'Zdjęcie dotarło');
    }

    // karty w dwóch sekcjach: „Sprawdź ręcznie” (grupa podstawy) i „Rysik i Procreate” (grupa v50)
    function kartaHtml(r) {
      let akcja;
      if (r.id === 'aparat') akcja = '<label class="btn alt plik-btn">' + esc(r.przycisk) + '<input type="file" accept="image/*" capture="environment" id="aparat-plik"></label>';
      else if (r.link) akcja = '<a class="btn alt" href="' + esc(r.link.href) + '">' + esc(r.link.tekst) + '</a>';
      else akcja = '<button class="btn alt" type="button" data-akcja="' + r.id + '"' + (/^Wyślij/.test(r.przycisk) ? ' data-wyslij' : '') + '>' + esc(r.przycisk) + '</button>';
      // typ 'uchwyt': zamiast przycisku miniatura prawdziwego pliku do przeciągnięcia (Przenies.uchwyt)
      // typ 'plik': pole wyboru pliku i strefa upuszczania w jednym (iPadOS potrafi wyszarzyć .procreate w wyborze)
      const blok = r.typ === 'uchwyt' ? '<div class="uchwyt-proby"></div>'
        : r.typ === 'plik' ? '<label class="drop">Dotknij, aby wybrać plik .procreate<small>Albo przeciągnij go tutaj z Plików.</small><input type="file" accept="image/*,.procreate"></label>'
          : '<div class="przyciski">' + akcja + '</div>';
      // grupy v55 i v65: Działa, Nie działa, Nie wiem (i pomin) oraz pole „Co było inaczej?” zapisywane razem z odpowiedzią
      const nowa = r.grupa === 'v55' || r.grupa === 'v65';
      const odp = (nowa ? [['tak', 'Działa'], ['nie', 'Nie działa'], ['nie-wiem', 'Nie wiem']] : [['tak', 'Zadziałało'], ['nie', 'Nie zadziałało']])
        .concat(r.pomin ? [['pomin', r.pomin]] : [])
        .map(([v, t]) => '<button type="button" aria-pressed="false" data-odp="' + v + '">' + esc(t) + '</button>').join('');
      const uwagaProby = nowa ? '<label class="pole uwaga-proby"><span>Co było inaczej?</span><input type="text" maxlength="' + MAKS_UWAGI + '" autocomplete="off" enterkeyhint="done" data-uwaga></label>' : '';
      return '<div class="card reczna" data-id="' + r.id + '"><h3>' + esc(r.tytul) + '</h3><p class="male">' + esc(r.opis) + '</p>' +
        blok + '<div class="proba-podglad ukryj"></div><p class="male szczegol" aria-live="polite"></p>' +
        '<p class="pytanie">' + esc(r.pytanie) + '</p>' +
        '<div class="seg" role="group" aria-label="' + esc(r.pytanie) + '">' + odp + '</div>' + uwagaProby + '</div>';
    }
    const karty = $('reczne'), kartyV50 = $('reczne-v50'), kartyV55 = $('reczne-v55'), kartyV65 = $('reczne-v65');
    [[karty, 'podstawy'], [kartyV50, 'v50'], [kartyV55, 'v55'], [kartyV65, 'v65']].forEach(([el, g]) => { if (el) el.innerHTML = RECZNE.filter((r) => r.grupa === g).map(kartaHtml).join(''); });
    const karta = (id) => document.querySelector('.reczna[data-id="' + id + '"]');
    function odswiezKarte(id) {
      const el = karta(id), a = stan().odpowiedzi[id] || {};
      if (!el) return;
      el.querySelectorAll('[data-odp]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.odp === a.stan)));
      el.querySelector('.szczegol').textContent = a.szczegol ? 'Wynik: ' + String(a.szczegol).replace(/\.$/, '') + '.' : '';
      // pole uwagi: nie nadpisuj tekstu, który ktoś właśnie pisze
      const u = el.querySelector('[data-uwaga]');
      if (u && document.activeElement !== u) u.value = a.uwaga || '';
    }
    RECZNE.forEach((r) => odswiezKarte(r.id));
    const klikKarty = (e) => {
      const odp = e.target.closest('[data-odp]');
      if (odp) {
        const id = odp.closest('.reczna').dataset.id, a = stan().odpowiedzi[id] || {};
        odpowiedz(id, a.stan === odp.dataset.odp ? null : odp.dataset.odp);
        odswiezKarte(id); rysujRaport();
        return;
      }
      const b = e.target.closest('[data-akcja]');
      if (!b) return;
      const id = b.dataset.akcja, r = RECZNE.find((x) => x.id === id) || {};
      if (r.akcja === 'procreate') {
        if (window.Aplikacje) Aplikacje.otworz('procreate');
      } else if (r.akcja === 'tablica') {
        otworzTabliceProby(b, id);
      } else if (id === 'paleta') {
        if (!window.Swatches) { toast('Brak swatches.js. Odśwież stronę.'); return; }
        wyslijProbe('paleta', Swatches.swatchesBlob('Test Pracowni', ['#FF2E93', '#D6006E', '#FFE1EF', '#141414', '#5B5B5B', '#FFE14A', '#2F6B4C', '#FFFFFF']), 'Test-Pracowni.swatches');
      } else if (id === 'png') {
        wyslijProbe('png', pngTeraz(), 'test-pracowni.png');
      } else if (id === 'procreate') {
        odpowiedz('procreate', undefined, 'dotknięto ' + dzienGodz(Date.now()));
        odswiezKarte('procreate'); rysujRaport();
        if (window.Aplikacje) Aplikacje.otworz('procreate');
      } else if (id === 'pakiet') {
        if (pakietGotowy && pakietGotowy.blob) { wyslijProbe('pakiet', pakietGotowy.blob, pakietGotowy.nazwa); return; }
        b.disabled = true; b.textContent = 'Przygotowuję…';
        przygotujPakiet().then((p) => {
          b.disabled = false; b.textContent = p.blob ? 'Wyślij gotowy plik' : 'Wyślij plik z Pakietu'; if (window.Aplikacje && Aplikacje.etykiety) Aplikacje.etykiety(b);
          odpowiedz('pakiet', undefined, p.blob ? 'plik gotowy: ' + p.opis : p.opis); odswiezKarte('pakiet'); rysujRaport();
        });
      }
    };
    [karty, kartyV50, kartyV55, kartyV65].forEach((el) => { if (el) el.addEventListener('click', klikKarty); });
    // pole „Co było inaczej?” w grupie v55: zapis po chwili od ostatniej litery, od razu przy zmianie i przy wyjściu ze strony
    const czasyUwag = {};
    const zapiszUwage = (u) => { const id = u.closest('.reczna').dataset.id; clearTimeout(czasyUwag[id]); delete czasyUwag[id]; odpowiedz(id, undefined, undefined, u.value); rysujRaport(); };
    [kartyV55, kartyV65].forEach((kont) => { if (!kont) return;
      kont.addEventListener('input', (e) => {
        const u = e.target.closest('[data-uwaga]'); if (!u) return;
        const id = u.closest('.reczna').dataset.id;
        clearTimeout(czasyUwag[id]); czasyUwag[id] = setTimeout(() => zapiszUwage(u), 400);
      });
      kont.addEventListener('change', (e) => { const u = e.target.closest('[data-uwaga]'); if (u) zapiszUwage(u); });
      kont.addEventListener('keydown', (e) => { const u = e.target.closest('[data-uwaga]'); if (u && e.key === 'Enter') { e.preventDefault(); u.blur(); } });
      addEventListener('pagehide', () => kont.querySelectorAll('[data-uwaga]').forEach((u) => { const id = u.closest('.reczna').dataset.id; if (czasyUwag[id]) zapiszUwage(u); }));
    });
    // Pracownia z ekranu początkowego albo w karcie Safari: próby z gestem wstecz mają sens tylko w pierwszym trybie
    const trybEl = $('tryb-v55');
    if (trybEl) {
      const tr = trybOkna(), nazwy = RECZNE.filter((x) => x.grupa === 'v55' && x.aplikacja).map((x) => '„' + x.tytul + '”');
      trybEl.className = tr.zEkranu ? 'male tryb-v55' : 'uwaga tryb-v55';
      trybEl.textContent = tr.zEkranu ? 'Pracownia jest otwarta z ekranu początkowego, tak jak trzeba do prób z powrotem gestem.'
        : 'Pracownia jest otwarta w karcie przeglądarki. Próby ' + nazwy.join(' i ') + ' zrób w Pracowni otwartej z ikony na ekranie początkowym.';
    }
    /* ---- tablica próbna w Moodboardzie: sześć wzorów z biblioteki Wzorów, zapis przez tablica-dodaj.js ---- */
    const WZORY_PROBY = ['pepitka', 'kratka-vichy', 'tartan', 'grochy-male', 'jodelka', 'stokrotki'];
    const NAZWA_TABLICY = 'Próba z Diagnostyki';
    // element jak „Dodaj do tablicy” we Wzorach (generator-wzorow.html, elementWzoru): miejsce tymczasowe, Moodboard układa go sam (uloz)
    function elementWzoru(w, szablon) {
      const W0 = 1200, H0 = Math.round(W0 / TablicaDodaj.szablon(szablon)[1]);
      return { id: TablicaDodaj.noweId(), typ: 'wzor', x: W0 / 2, y: H0 / 2, w: 220, h: 260, rot: 0, gest: 2, uloz: true, wzor: w, nazwa: WzoryRysuj.nazwa(w) };
    }
    async function tablicaProby() {
      await wczytajSkrypt('tablica-dodaj.js'); await wczytajSkrypt('wzory-rysuj.js');
      const bylo = stan().tablicaProby;
      if (bylo && (await TablicaDodaj.lista()).some((t) => t.id === bylo)) return { id: bylo, nowa: false };
      let id = null;
      for (const k of WZORY_PROBY) {
        const w = WzoryRysuj.poprawny({ k });
        if (!w) continue;
        const wyn = await TablicaDodaj.zapisz(id, { nazwa: NAZWA_TABLICY, jest: () => false, obraz: null, element: (_, szablon) => elementWzoru(w, szablon) });
        id = wyn.tablica.id;
      }
      if (!id) throw new Error('Nie udało się zrobić tablicy próbnej.');
      zmien((s) => { s.tablicaProby = id; });
      return { id, nowa: true };
    }
    const BLEDY_TABLICY = { miejsce: 'Brak miejsca na tablicę próbną. Usuń stare tablice w Moodboardzie albo stare pliki w Teczce.', zapis: 'Nie udało się zapisać tablicy próbnej. Spróbuj jeszcze raz.' };
    let robiTablice = false;
    async function otworzTabliceProby(b, id) {
      if (robiTablice) return;
      robiTablice = true; b.setAttribute('aria-busy', 'true');
      try {
        const t = await tablicaProby();
        odpowiedz(id, undefined, t.nowa ? 'tablica próbna z ' + WZORY_PROBY.length + ' wzorami' : 'tablica próbna była już w Moodboardzie');
        odswiezKarte(id); rysujRaport();
        location.href = 'moodboard.html#otworz=' + encodeURIComponent(t.id);
      } catch (e) {
        // kody z tablica-dodaj.js: miejsce i zapis mówią tu o tablicy próbnej, baza, wersja i zniknela są wspólne
        const kod = e && e.kod, t = BLEDY_TABLICY[kod] || (kod && window.TablicaDodaj && TablicaDodaj.BLEDY && TablicaDodaj.BLEDY[kod]) || (kod ? BLEDY_TABLICY.zapis : (e && e.message) || BLEDY_TABLICY.zapis);
        odpowiedz(id, undefined, 'błąd: ' + t); odswiezKarte(id); rysujRaport(); toast(t);
      } finally { robiTablice = false; b.removeAttribute('aria-busy'); }
    }
    // Pakiet: pobieranie zaczyna się przy dotknięciu, zanim palec puści przycisk
    const bPakiet = karty.querySelector('[data-akcja="pakiet"]');
    ['pointerdown', 'touchstart', 'focus'].forEach((ev) => bPakiet.addEventListener(ev, () => { przygotujPakiet(); }, { passive: true }));
    $('aparat-plik').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; obrazDotarl('aparat', f); });
    if (window.Wklej) {
      Wklej.podlacz({ przycisk: karty.querySelector('[data-akcja="wklej"]'), sluchaj: true, naObrazy: (pl) => obrazDotarl('wklej', pl[0]), toast });
    } else karty.querySelector('[data-akcja="wklej"]').addEventListener('click', () => toast('Brak wklej.js. Odśwież stronę.'));

    /* ---- Rysik i Procreate: schowek, przeciąganie, PSD, stemple ---- */
    const bKopiuj = document.querySelector('[data-akcja="kopiuj-png"]');
    if (bKopiuj) {
      if (window.Przenies) {
        Przenies.kopiuj(bKopiuj, () => pngTeraz(), { co: 'PNG', toast: (t) => {
          toast(t);
          odpowiedz('kopiuj-png', undefined, /^Skopiowano/.test(t) ? 'skopiowano do schowka' : 'nie udało się skopiować');
          odswiezKarte('kopiuj-png'); rysujRaport();
        } });
      } else bKopiuj.hidden = true;
      if (bKopiuj.hidden) bKopiuj.closest('.przyciski').insertAdjacentHTML('afterend', '<p class="male">Ta przeglądarka nie kopiuje obrazów do schowka. Odpowiedz „Nie zadziałało”.</p>');
    }
    const miejsceUchwytu = document.querySelector('.reczna[data-id="przeciagnij"] .uchwyt-proby');
    if (miejsceUchwytu && window.Przenies) {
      const uchwytProby = Przenies.uchwyt(miejsceUchwytu, { nazwa: () => 'test-pracowni.png' });
      pngGotowe.then(() => uchwytProby.ustaw(pngTeraz()));
    }
    // plik powstaje po await (dociągnięty skrypt), więc przycisk w dwóch krokach: „Przygotowuję…”, potem „Wyślij gotowy …”
    function wysylkaProby(id, przygotuj, co, nazwa, wyslij) {
      const b = document.querySelector('[data-akcja="' + id + '"]');
      if (!b || !window.Aplikacje || !Aplikacje.przyciskWysylki) return;
      Aplikacje.przyciskWysylki(b, async () => ({ blob: await przygotuj(), nazwa, meta: { teczka: false, punkty: false } }), {
        wyslij, przygotowuje: 'Przygotowuję…',
        wynik: (w) => {
          odpowiedz(id, undefined, OPIS_WYSYLKI[w] || w); odswiezKarte(id); rysujRaport();
          const t = Aplikacje.komunikat(w, co, nazwa); if (t) toast(t);
        },
        blad: (e) => { odpowiedz(id, undefined, 'błąd: ' + komunikat(e)); odswiezKarte(id); rysujRaport(); toast((e && e.message) || 'Nie udało się przygotować pliku.'); },
      });
    }
    wysylkaProby('psd-grupy', psdProby, 'PSD', 'test-pracowni-grupy.psd', 'Wyślij gotowy PSD');
    wysylkaProby('stemple', stempleProby, 'stemple', 'Stemple-Pracowni.brushset', 'Wyślij gotowe stemple');

    /* ---- plik .procreate: podgląd i szczegóły do raportu ---- */
    // szczegół: „kompozyt, 2480×3508, ułożenie: odbicie w pionie, obrót 0°, różnica 2,1”, „miniatura (powód)” albo treść błędu
    function opisProcreate(o, dok) {
      if (o.zrodlo !== 'kompozyt') return 'miniatura (' + (o.powod || 'bez powodu') + ')';
      const p = o.przeksztalcenie || { pion: false, k: 0 };
      return 'kompozyt, ' + (dok ? dok.szer + '×' + dok.wys : o.canvas.width + '×' + o.canvas.height) +
        ', ułożenie: ' + (p.pion ? 'odbicie w pionie' : 'bez odbicia') + ', obrót ' + ((p.k || 0) * 90) + '°, ' +
        (o.roznica == null ? 'bez miniatury do porównania' : 'różnica ' + o.roznica.toFixed(1).replace('.', ','));
    }
    function podgladProcreate(el, zr) {
      const s = Math.min(280 / zr.width, 420 / zr.height), c = plotno(Math.max(1, Math.round(zr.width * s)), Math.max(1, Math.round(zr.height * s)));
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(zr, 0, 0, c.width, c.height);
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Podgląd rysunku z pliku Procreate');
      el.querySelectorAll('canvas').forEach(zwolnij);
      el.innerHTML = ''; el.appendChild(c); el.classList.remove('ukryj');
    }
    const kartaPliku = karta('procreate-plik');
    let plikNr = 0;
    async function plikProcreate(f) {
      if (!f || !kartaPliku) return;
      const nr = ++plikNr, el = kartaPliku.querySelector('.proba-podglad');
      kartaPliku.querySelector('.szczegol').textContent = 'Czytam ' + (f.name || 'plik') + '…';
      let opis, c = null;
      try {
        await wczytajSkrypt('procreate.js');
        const o = await Procreate.obraz(f, { maks: 1200 });
        c = o.canvas;
        let dok = null;
        if (o.zrodlo === 'kompozyt') { try { dok = await Procreate.czytaj(f); } catch (e) {} }
        opis = opisProcreate(o, dok);
        if (nr === plikNr) podgladProcreate(el, c);
      } catch (e) {
        opis = (e && e.message) || String(e);
        if (nr === plikNr) { el.querySelectorAll('canvas').forEach(zwolnij); el.innerHTML = ''; el.classList.add('ukryj'); }
      } finally { zwolnij(c); }
      if (nr !== plikNr) return;   // w międzyczasie wybrano inny plik
      odpowiedz('procreate-plik', undefined, opis); odswiezKarte('procreate-plik'); rysujRaport();
    }
    const strefa = kartaPliku && kartaPliku.querySelector('.drop');
    if (strefa) {
      const pole = strefa.querySelector('input');
      pole.addEventListener('change', () => { const f = pole.files && pole.files[0]; pole.value = ''; plikProcreate(f); });
      strefa.addEventListener('dragover', (e) => { e.preventDefault(); strefa.classList.add('nad'); });
      strefa.addEventListener('dragleave', () => strefa.classList.remove('nad'));
      strefa.addEventListener('drop', (e) => {
        e.preventDefault(); strefa.classList.remove('nad');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) plikProcreate(f); else toast('Upuść plik .procreate z Plików.');
      });
    }

    /* ---- pędzle ---- */
    const pedzleEl = $('pedzle');
    pedzleEl.innerHTML = PEDZLE.map((p) => '<div class="pedzel" data-p="' + p + '"><span class="pedzel-nazwa">Test ' + p + ' rysuje po imporcie?</span>' +
      '<div class="seg" role="group" aria-label="Test ' + p + ' rysuje po imporcie?">' + Object.keys(OPIS_PEDZLA).map((k) => '<button type="button" aria-pressed="false" data-v="' + k + '">' + OPIS_PEDZLA[k].charAt(0).toUpperCase() + OPIS_PEDZLA[k].slice(1) + '</button>').join('') + '</div></div>').join('');
    function odswiezPedzle() {
      const s = stan();
      pedzleEl.querySelectorAll('.pedzel').forEach((el) => el.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String((s.pedzle || {})[el.dataset.p] === b.dataset.v))));
      $('pedzle-pakiet').textContent = 'Pobrane z Pakietu: ' + pedzlePakietu() + '.';
    }
    odswiezPedzle();
    pedzleEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const p = b.closest('.pedzel').dataset.p, s = stan();
      pedzel(p, (s.pedzle || {})[p] === b.dataset.v ? null : b.dataset.v);
      odswiezPedzle(); rysujRaport();
    });

    /* ---- raport ---- */
    const pole = $('uwagi');
    pole.value = stan().uwagi || '';
    let czasUwag;
    pole.addEventListener('input', () => { clearTimeout(czasUwag); czasUwag = setTimeout(() => { uwagi(pole.value); rysujRaport(); }, 300); });
    const zapiszUwagi = () => { clearTimeout(czasUwag); uwagi(pole.value); };
    async function kopiujTekst(t) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
      const ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { ta.setSelectionRange(0, t.length); } catch (e) {}
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      return ok;
    }
    function oznaczWyslany(id) {
      zmien((s) => { const r = (s.raporty || []).find((x) => x.id === id); if (r) { r.tekst = raport(s); r.wyslano = Date.now(); } });
      rysujRaport();
    }
    const biezacyId = () => { const s = stan(); return s.ostatni && s.raporty && s.raporty[0] && s.raporty[0].id === String(s.ostatni.kiedy) ? s.raporty[0].id : null; };
    $('kopiuj').addEventListener('click', () => {
      zapiszUwagi();
      const t = raport(), id = biezacyId();
      kopiujTekst(t).then((ok) => {
        toast(ok ? 'Skopiowano raport. Wklej go w wiadomości.' : 'Nie udało się skopiować. Zaznacz tekst raportu niżej i wybierz Kopiuj.');
        if (ok && id) oznaczWyslany(id);
      });
    });
    $('wyslij').addEventListener('click', () => {
      zapiszUwagi();
      const t = raport(), id = biezacyId(), d = new Date();
      const nazwa = 'diagnostyka-pracowni-' + d.getFullYear() + '-' + dwa(d.getMonth() + 1) + '-' + dwa(d.getDate()) + '-' + dwa(d.getHours()) + dwa(d.getMinutes()) + '.txt';
      if (!window.Aplikacje) { toast('Brak aplikacje.js. Skopiuj raport.'); return; }
      Aplikacje.wyslijPlik(new Blob([t], { type: 'text/plain' }), nazwa, { teczka: false, punkty: false }).then((w) => {
        if (w === 'anulowano') return;
        toast(w === 'pobrano' ? 'Pobieram raport: ' + nazwa : 'Wysłano raport');
        if (id) oznaczWyslany(id);
      }).catch(() => {});
    });
    $('poprzednie').addEventListener('click', (e) => {
      const b = e.target.closest('[data-kopiuj]'); if (!b) return;
      const r = (stan().raporty || []).find((x) => x.id === b.dataset.kopiuj);
      if (r) kopiujTekst(r.tekst).then((ok) => toast(ok ? 'Skopiowano raport z ' + dataCzas(r.kiedy) : 'Nie udało się skopiować.'));
    });
    rysujRaport();
    addEventListener('storage', (e) => { if (e.key === KLUCZ) { RECZNE.forEach((r) => odswiezKarte(r.id)); odswiezPedzle(); rysujRaport(); } });
    addEventListener('pagehide', zapiszUwagi);
  }

  window.Diagnostyka = { KLUCZ, TESTY, RECZNE, PEDZLE, krotko, sprawdz, urzadzenie, raport: () => raport(), odpowiedz, pedzel, stan: () => JSON.parse(JSON.stringify(stan())), strona, _przygotujPakiet: przygotujPakiet };
  try { odswiezWersje(); } catch (e) {}
})();
