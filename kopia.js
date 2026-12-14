// Kopia zapasowa Pracowni: cała praca (localStorage tej aplikacji i wszystkie jej bazy IndexedDB) w jednym pliku.
// Safari potrafi usunąć dane aplikacji z ekranu głównego, więc kopia leży poza nią: w Plikach albo na iCloud Drive.
//
// Plik „pracownia-kopia-RRRR-MM-DD.pracownia” to zwykły ZIP (metoda STORE, bez kompresji):
//   manifest.json                     {format:'pracownia-kopia', wersja:1, utworzono, bezOryginalowTeczki, localStorage:{klucze},
//                                      bazy:[{nazwa, folder, wersja, magazyny:[{nazwa, keyPath, autoIncrement, indeksy, rekordy, pliki, bajty, pominiety}]}],
//                                      razem:{rekordy, pliki, bajty}}
//   localStorage.json                 {klucz: tekst} tylko klucze Pracowni (KLUCZE niżej)
//   <baza>/<magazyn>.json             [{v: wartość}] albo [{k: klucz, v: wartość}] gdy magazyn nie ma keyPath
//   <baza>/<magazyn>/000001.bin       dane binarne (ArrayBuffer, widoki, Blob, File) jako osobne pliki
// Wartości niebędące czystym JSON-em są zapisane jako {"$typ": …}: ArrayBuffer, Uint8Array i inne widoki, DataView,
// Blob, File, Date, RegExp, Map, Set, undefined, NaN, ±Infinity, -0, BigInt. Zwykły obiekt, który sam ma pole
// "$typ", jest owinięty w {"$typ":"Object", v:{…}}, więc nic się nie pomyli.
//
// API (window.Kopia):
//   przeglad()                     → Promise<{bazy, localStorage, razem, szacunek:{pelna, bezOryginalow}}> co jest i ile zajmie
//   zrob({bezOryginalow})          → Promise<{blob, nazwa, manifest}>
//   wyslij(kopia)                  → Promise<'udostepniono'|'anulowano'|'pobrano'> przez Aplikacje.wyslijPlik (bez Teczki i punktów);
//                                    wołaj w dotknięciu, nie po długim await (Safari)
//   wczytaj(file)                  → Promise<{manifest, podglad, plik}> sprawdza plik, nic nie zapisuje; rzuca Error z .kod
//   planScalania(wczytana, wezZKopii?) → Promise<{ls:[{klucz, narzedzie, wynik, opis}], bazy:[{baza, magazyn, zKopii, zastapi, zostaje, puste, tylkoIpad}]}>
//                                  co zrobi „Scal” (wczytaj() liczy to od razu w podglad.plan); szczegóły strategii przy STRATEGIE
//   przywroc(wczytana, {tryb:'scal'|'zastap', postep, wezZKopii:[klucze z różnicą, które mają przyjść z kopii]})
//                                  → Promise<{tryb, bazy, localStorage}>. Przy błędzie wszystko wraca do stanu sprzed
//                                    przywracania i leci Error (z .kod)
//   ostatnia()                     → {kiedy, rozmiar, nazwa, bezOryginalow} | null
//   przypomnienie(el)              → bool. Wpisuje w el „Ostatnia kopia: 9 dni temu. Zrób kopię”, gdy kopia ma ponad 7 dni
//                                    (albo nie było jej, a Pracownia jest używana od ponad 7 dni), a przy młodszej kopii
//                                    „Od ostatniej kopii wysłano 15 plików. Zrób kopię”, gdy od kopii wyszło PROG_ZMIAN plików
//                                    z pracy (licznik 'pracownia-kopia-zmiany' z Aplikacje.wyslijPlik). W innym razie el.hidden = true.
//   przypomnienieMiejsca(el)       → Promise<bool>. Gdy zajęte jest co najmniej 80% przydziału albo wolne mniej niż 300 MB,
//                                    nadpisuje el zdaniem „Na iPadzie kończy się miejsce dla Pracowni. Zrób kopię Potem usuń
//                                    stare pliki w Teczce.” i pokazuje go. Bez estimate(), przy błędzie albo quota 0 nie rusza el.
//   trwalosc(prosic)               → Promise<{wspierane, trwala}> navigator.storage.persisted()/persist()
//   miejsce()                      → Promise<{zajete, przydzial} | null> navigator.storage.estimate()
(function () {
  'use strict';
  const FORMAT = 'pracownia-kopia', WERSJA = 1;
  const LS_OSTATNIA = 'pracownia-kopia-ostatnia', LS_PIERWSZE = 'pracownia-kopia-pierwsze';
  // pliki z pracy wysłane od ostatniej kopii: podbija Aplikacje.wyslijPlik, zeruje zapamietaj()
  const LS_ZMIANY = 'pracownia-kopia-zmiany';
  const DNI_PRZYPOMNIENIA = 7, PROG_ZMIAN = 15;
  const TECZKA = 'pracownia-teczka', TECZKA_ORYGINALY = 'pliki', TECZKA_WPISY = 'wpisy';

  // Klucze localStorage tej aplikacji (stan z 28.11.2026, opis: pracownia-plany/kopia-integracja.md).
  // Nowe narzędzia piszą pod „pracownia-…”, wtedy kopia obejmie je sama.
  const PRZEDROSTKI = ['pracownia-', 'nzp.', 'przeliczniki-', 'generator-sylwetki-', 'rysunek-techniczny-', 'wzory-'];
  const KLUCZE_DOKLADNE = ['wzory'];
  const czyKluczAplikacji = (k) => !/^pracownia-kopia-/.test(k) && (KLUCZE_DOKLADNE.includes(k) || PRZEDROSTKI.some((p) => k.startsWith(p)));
  // Bazy tej aplikacji. indexedDB.databases() znajdzie też nowe „pracownia-…”; ta lista to zapas dla przeglądarek bez databases().
  const BAZY_ZNANE = ['pracownia-teczka', 'pracownia-moodboard', 'pracownia-kolekcja', 'pracownia-portfolio', 'pracownia-metki', 'pracownia-projektor', 'pracownia-rysunek', 'pracownia-moje-wzory', 'pracownia-looki'];
  const czyBazaAplikacji = (n) => typeof n === 'string' && n.startsWith('pracownia-');

  /* ---------------- nazwy do wyświetlenia ---------------- */
  const NAZWY_BAZ = {
    'pracownia-teczka': ['Teczka', { wpisy: ['plik', 'pliki', 'plików'], pliki: ['oryginał', 'oryginały', 'oryginałów'] }],
    'pracownia-moodboard': ['Moodboard', { tablice: ['tablica', 'tablice', 'tablic'], obrazy: ['obraz', 'obrazy', 'obrazów'] }],
    'pracownia-kolekcja': ['Plan kolekcji', { kolekcje: ['kolekcja', 'kolekcje', 'kolekcji'], obrazy: ['szkic', 'szkice', 'szkiców'] }],
    'pracownia-portfolio': ['Portfolio', { portfolia: ['portfolio', 'portfolia', 'portfoliów'], obrazy: ['obraz', 'obrazy', 'obrazów'], miniatury: ['miniatura', 'miniatury', 'miniatur'] }],
    'pracownia-metki': ['Metki', { pliki: ['logo', 'logo', 'logo'] }],
    'pracownia-projektor': ['Projektor', { projekty: ['wykrój', 'wykroje', 'wykrojów'], pliki: ['plik PDF', 'pliki PDF', 'plików PDF'] }],
    'pracownia-rysunek': ['Rysunek techniczny', { kafle: ['kafelek', 'kafelki', 'kafelków'] }],
    'pracownia-moje-wzory': ['Wzory', { wzory: ['własny wzór', 'własne wzory', 'własnych wzorów'], obrazy: ['obraz wzoru', 'obrazy wzorów', 'obrazów wzorów'] }],
    'pracownia-looki': ['Looki', { looki: ['look', 'looki', 'looków'] }],
  };
  // nazwy jak wiersze ekranu startowego; klucze nzp.* (dawne Narzędzia projektantki) pod stronami-gospodarzami
  const NAZWY_KLUCZY = [
    [/^pracownia-zuzycie/, 'Układ na tkaninie'], [/^pracownia-formy/, 'Formy'], [/^pracownia-start/, 'Ekran startowy'], [/^pracownia-(kolor|reka)$/, 'Ekran startowy'], [/^pracownia-projektor/, 'Projektor'], [/^pracownia-przymierzalnia/, 'Przymierzalnia 3D'],
    [/^pracownia-pakiet/, 'Pakiet na iPada'], [/^pracownia-diagnostyka/, 'Diagnostyka'], [/^pracownia-nowosci/, 'Nowości'], [/^generator-sylwetki-/, 'Sylwetka'], [/^wzory/, 'Wzory'],
    [/^pracownia-gry/, 'Gry'], [/^pracownia-ilustracja/, 'Ilustracja modowa'], [/^pracownia-looki/, 'Plan kolekcji'], [/^pracownia-kolekcja/, 'Plan kolekcji'], [/^pracownia-ruch/, 'Pracownia'],
    [/^pracownia-kolory/, 'Kolory'], [/^pracownia-marka/, 'Metki'], [/^pracownia-moodboard/, 'Moodboard'],
    [/^nzp\.wz/, 'Wzory'], [/^nzp\.pal/, 'Kolory'], [/^nzp\.kalk/, 'Przeliczniki'], [/^nzp\.sz/, 'Wymiary'], [/^nzp\.kol/, 'Plan kolekcji'], [/^nzp\./, 'Pracownia'],
    [/^pracownia-plan30/, 'Plan na 30 dni'], [/^pracownia-pomiary/, 'Wymiary'],
    [/^pracownia-portfolio/, 'Portfolio'], [/^pracownia-postepy/, 'Postępy'], [/^przeliczniki-/, 'Przeliczniki'],
    [/^rysunek-techniczny-/, 'Rysunek techniczny'], [/^pracownia-slownik/, 'Słownik mody'], [/^pracownia-teczka/, 'Teczka'],
    [/^pracownia-wycena/, 'Wycena modelu'], [/^pracownia-wyzwani/, 'Wyzwanie dnia'],
    [/^pracownia-kalendarz/, 'Kalendarz'], [/^pracownia-skan/, 'Skan szkicu'], [/^pracownia-uklad/, 'Układ na tkaninie'],
  ];
  const narzedzieKlucza = (k) => { for (const [r, n] of NAZWY_KLUCZY) if (r.test(k)) return n; return 'Pracownia'; };
  function odm(n, a, b, c) { n = Math.abs(n); if (n === 1) return a; const d = n % 10, s = n % 100; return (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? b : c; }
  function opisMagazynu(baza, magazyn, n) {
    const z = NAZWY_BAZ[baza], f = z && z[1][magazyn];
    return n + ' ' + (f ? odm(n, f[0], f[1], f[2]) : odm(n, 'rekord', 'rekordy', 'rekordów') + ' (' + magazyn + ')');
  }
  // kolejność magazynów do wyświetlania: najpierw to, co widać w narzędziu (tablice), potem obrazy
  const kolejnosc = (baza, m) => { const z = NAZWY_BAZ[baza]; const i = z ? Object.keys(z[1]).indexOf(m) : -1; return i < 0 ? 99 : i; };
  const posortuj = (baza, lista) => lista.slice().sort((a, b) => kolejnosc(baza, a.nazwa) - kolejnosc(baza, b.nazwa) || (a.nazwa < b.nazwa ? -1 : 1));
  const nazwaBazy = (b) => (NAZWY_BAZ[b] ? NAZWY_BAZ[b][0] : b.replace(/^pracownia-/, ''));

  const blad = (kod, tekst) => Object.assign(new Error(tekst), { kod });
  const enc = new TextEncoder(), dec = new TextDecoder();
  const czekaj = () => new Promise((r) => setTimeout(r, 0));

  /* ---------------- CRC-32 i ZIP ---------------- */
  const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b, c) { c = c === undefined ? 0xFFFFFFFF : c; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return c; }
  const crcKoniec = (c) => (c ^ 0xFFFFFFFF) >>> 0;
  function dosCzas(t) {
    const d = new Date(t);
    return { czas: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  // pliki: [{nazwa, dane: Uint8Array|Blob, crc, rozmiar}] → Blob. Części zostają Blobami (bez jednej wielkiej tablicy).
  function zipBlob(pliki, kiedy) {
    const czesci = [], centralne = []; let offset = 0;
    const { czas, data } = dosCzas(kiedy);
    for (const p of pliki) {
      const nazwa = enc.encode(p.nazwa), len = p.rozmiar;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, czas, true); lh.setUint16(12, data, true); lh.setUint32(14, p.crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true);
      lh.setUint16(26, nazwa.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, czas, true); ch.setUint16(14, data, true); ch.setUint32(16, p.crc, true); ch.setUint32(20, len, true); ch.setUint32(24, len, true);
      ch.setUint16(28, nazwa.length, true); ch.setUint32(42, offset, true);
      czesci.push(new Uint8Array(lh.buffer), nazwa, p.dane);
      centralne.push(new Uint8Array(ch.buffer), nazwa);
      offset += 30 + nazwa.length + len;
      if (offset > 0xFFFFFFF0) throw blad('za-duza', 'Kopia ma ponad 4 GB. Zaznacz „Bez oryginałów z Teczki” albo zdejmij stare oryginały w Teczce.');
    }
    if (pliki.length > 0xFFFF) throw blad('za-duza', 'Za dużo plików w jednej kopii.');
    const rozmiarCD = centralne.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, pliki.length, true); e.setUint16(10, pliki.length, true);
    e.setUint32(12, rozmiarCD, true); e.setUint32(16, offset, true);
    return new Blob([...czesci, ...centralne, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  const NAGLOWEK_ZIP = 30 + 46; // + 2 × długość nazwy
  // czyta spis ZIP z File/Blob; → Map(nazwa → {offset, rozmiar, rozmiarSpakowany, metoda, crc})
  async function czytajSpis(plik) {
    const bajty = async (a, b) => new Uint8Array(await plik.slice(a, b).arrayBuffer());
    if (plik.size < 22) throw blad('nie-kopia', 'Ten plik to nie kopia Pracowni. Wybierz plik .pracownia.');
    const od = Math.max(0, plik.size - 22 - 65535), ogon = await bajty(od, plik.size);
    let p = -1;
    for (let i = ogon.length - 22; i >= 0; i--) if (ogon[i] === 0x50 && ogon[i + 1] === 0x4b && ogon[i + 2] === 5 && ogon[i + 3] === 6) { p = i; break; }
    if (p < 0) {
      const poczatek = await bajty(0, 4); // zaczyna się jak ZIP, ale nie ma końca: plik niedopisany albo ucięty
      if (poczatek[0] === 0x50 && poczatek[1] === 0x4b && poczatek[2] === 3 && poczatek[3] === 4) throw blad('uszkodzona', 'Plik kopii jest ucięty. Zapisz kopię jeszcze raz albo wybierz inną.');
      throw blad('nie-kopia', 'Ten plik to nie kopia Pracowni. Wybierz plik .pracownia.');
    }
    const e = new DataView(ogon.buffer, ogon.byteOffset + p, 22);
    const ile = e.getUint16(10, true), rozmiarCD = e.getUint32(12, true), offsetCD = e.getUint32(16, true);
    if (offsetCD + rozmiarCD > plik.size) throw blad('uszkodzona', 'Plik kopii jest ucięty. Zapisz kopię jeszcze raz albo wybierz inną.');
    const cd = await bajty(offsetCD, offsetCD + rozmiarCD), v = new DataView(cd.buffer, cd.byteOffset, cd.length);
    const spis = new Map();
    let q = 0;
    for (let i = 0; i < ile; i++) {
      if (q + 46 > cd.length || v.getUint32(q, true) !== 0x02014b50) throw blad('uszkodzona', 'Plik kopii jest uszkodzony. Wybierz inną kopię.');
      const metoda = v.getUint16(q + 10, true), crc = v.getUint32(q + 16, true), spak = v.getUint32(q + 20, true), rozm = v.getUint32(q + 24, true);
      const ln = v.getUint16(q + 28, true), le = v.getUint16(q + 30, true), lk = v.getUint16(q + 32, true), off = v.getUint32(q + 42, true);
      const nazwa = dec.decode(cd.subarray(q + 46, q + 46 + ln));
      spis.set(nazwa, { offset: off, rozmiar: rozm, rozmiarSpakowany: spak, metoda, crc });
      q += 46 + ln + le + lk;
    }
    return spis;
  }
  // → Uint8Array z treścią pliku w ZIP, sprawdza CRC
  async function czytajWpis(plik, spis, nazwa) {
    const w = spis.get(nazwa);
    if (!w) throw blad('uszkodzona', 'W kopii brakuje pliku ' + nazwa + '. Wybierz inną kopię.');
    const lh = new DataView(await plik.slice(w.offset, w.offset + 30).arrayBuffer());
    if (lh.byteLength < 30 || lh.getUint32(0, true) !== 0x04034b50) throw blad('uszkodzona', 'Plik kopii jest uszkodzony. Wybierz inną kopię.');
    const start = w.offset + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    let dane = new Uint8Array(await plik.slice(start, start + w.rozmiarSpakowany).arrayBuffer());
    if (dane.length !== w.rozmiarSpakowany) throw blad('uszkodzona', 'Plik kopii jest ucięty. Zapisz kopię jeszcze raz albo wybierz inną.');
    if (w.metoda === 8) {
      if (!window.DecompressionStream) throw blad('uszkodzona', 'Ta kopia jest spakowana inaczej niż w Pracowni. Wybierz oryginalny plik .pracownia.');
      const s = new Blob([dane]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      dane = new Uint8Array(await new Response(s).arrayBuffer());
    } else if (w.metoda !== 0) throw blad('uszkodzona', 'Ta kopia jest spakowana inaczej niż w Pracowni. Wybierz oryginalny plik .pracownia.');
    if (dane.length !== w.rozmiar || crcKoniec(crc32(dane)) !== w.crc) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (' + nazwa + '). Wybierz inną kopię.');
    return dane;
  }

  /* ---------------- kodowanie wartości ---------------- */
  const WIDOKI = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array };
  if (typeof BigInt64Array !== 'undefined') { WIDOKI.BigInt64Array = BigInt64Array; WIDOKI.BigUint64Array = BigUint64Array; }
  const nazwaWidoku = (v) => Object.keys(WIDOKI).find((n) => v instanceof WIDOKI[n]);
  // ctx.binarny(dane: Uint8Array|Blob) → ścieżka w ZIP
  function koduj(v, ctx) {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v === 'number') {
      if (Number.isNaN(v)) return { $typ: 'Number', v: 'NaN' };
      if (v === Infinity) return { $typ: 'Number', v: 'Infinity' };
      if (v === -Infinity) return { $typ: 'Number', v: '-Infinity' };
      if (v === 0 && 1 / v < 0) return { $typ: 'Number', v: '-0' };
      return v;
    }
    if (v === undefined) return { $typ: 'undefined' };
    if (typeof v === 'bigint') return { $typ: 'BigInt', v: v.toString() };
    if (typeof v !== 'object') return null; // funkcje i symbole nie trafiają do IndexedDB
    if (v instanceof Date) return { $typ: 'Date', v: v.getTime() };
    if (v instanceof RegExp) return { $typ: 'RegExp', zrodlo: v.source, flagi: v.flags };
    if (v instanceof ArrayBuffer) return { $typ: 'ArrayBuffer', plik: ctx.binarny(new Uint8Array(v)) };
    if (ArrayBuffer.isView(v)) {
      const u8 = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
      if (v instanceof DataView) return { $typ: 'DataView', plik: ctx.binarny(u8) };
      return { $typ: 'Widok', klasa: nazwaWidoku(v) || 'Uint8Array', plik: ctx.binarny(u8) };
    }
    if (typeof File !== 'undefined' && v instanceof File) return { $typ: 'File', nazwa: v.name, typ: v.type, zmiana: v.lastModified, plik: ctx.binarny(v) };
    if (v instanceof Blob) return { $typ: 'Blob', typ: v.type, plik: ctx.binarny(v) };
    if (v instanceof Map) return { $typ: 'Map', v: [...v].map(([a, b]) => [koduj(a, ctx), koduj(b, ctx)]) };
    if (v instanceof Set) return { $typ: 'Set', v: [...v].map((a) => koduj(a, ctx)) };
    if (Array.isArray(v)) { const o = new Array(v.length); for (let i = 0; i < v.length; i++) o[i] = koduj(v[i], ctx); return o; }
    const o = {};
    for (const k of Object.keys(v)) o[k] = koduj(v[k], ctx);
    return Object.prototype.hasOwnProperty.call(v, '$typ') ? { $typ: 'Object', v: o } : o;
  }
  // pliki: Map(ścieżka → ArrayBuffer) z wcześniej odczytanego ZIP
  function dekoduj(v, pliki) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => dekoduj(x, pliki));
    const zObiektu = (o) => { const r = {}; for (const k of Object.keys(o)) if (k !== '__proto__') r[k] = dekoduj(o[k], pliki); return r; };
    if (!Object.prototype.hasOwnProperty.call(v, '$typ')) return zObiektu(v);
    // ten sam plik użyty drugi raz dostaje własną kopię bufora
    const bufor = () => {
      const b = pliki.get(v.plik); if (!b) throw blad('uszkodzona', 'W kopii brakuje pliku ' + v.plik + '. Wybierz inną kopię.');
      if (!pliki.uzyte) pliki.uzyte = new Set();
      if (pliki.uzyte.has(v.plik)) return b.slice(0);
      pliki.uzyte.add(v.plik); return b;
    };
    switch (v.$typ) {
      case 'Object': return zObiektu(v.v || {});
      case 'Number': return v.v === 'NaN' ? NaN : v.v === 'Infinity' ? Infinity : v.v === '-Infinity' ? -Infinity : -0;
      case 'undefined': return undefined;
      case 'BigInt': return typeof BigInt === 'function' ? BigInt(v.v) : Number(v.v);
      case 'Date': return new Date(v.v);
      case 'RegExp': return new RegExp(v.zrodlo, v.flagi);
      case 'ArrayBuffer': return bufor();
      case 'DataView': return new DataView(bufor());
      case 'Widok': { const K = WIDOKI[v.klasa] || Uint8Array; return new K(bufor()); }
      case 'Blob': return new Blob([bufor()], { type: v.typ || '' });
      case 'File': return new File([bufor()], v.nazwa || 'plik', { type: v.typ || '', lastModified: v.zmiana || Date.now() });
      case 'Map': return new Map((v.v || []).map(([a, b]) => [dekoduj(a, pliki), dekoduj(b, pliki)]));
      case 'Set': return new Set((v.v || []).map((a) => dekoduj(a, pliki)));
      default: throw blad('nowsza', 'Ta kopia pochodzi z nowszej Pracowni. Zaktualizuj aplikację i spróbuj jeszcze raz.');
    }
  }
  // ścieżki plików binarnych użyte w zakodowanej wartości
  // (tak samo jak dekoduj: wnętrze {"$typ":"Object"} to zwykłe pola, nie znacznik)
  function sciezki(v, out) {
    if (!v || typeof v !== 'object') return out;
    if (Array.isArray(v)) { for (const x of v) sciezki(x, out); return out; }
    if (!Object.prototype.hasOwnProperty.call(v, '$typ')) { for (const k of Object.keys(v)) sciezki(v[k], out); return out; }
    if (v.$typ === 'Object') { const o = v.v || {}; for (const k of Object.keys(o)) sciezki(o[k], out); }
    else if (v.$typ === 'Map' || v.$typ === 'Set') sciezki(v.v, out);
    else if (typeof v.plik === 'string') out.push(v.plik);
    return out;
  }

  /* ---------------- IndexedDB ---------------- */
  const zadanie = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function listaBaz() {
    let nazwy = null;
    try { if (indexedDB.databases) nazwy = (await indexedDB.databases()).map((d) => d.name).filter(czyBazaAplikacji); } catch (e) { nazwy = null; }
    if (nazwy) return [...new Set(nazwy)].sort();
    const jest = [];
    for (const n of BAZY_ZNANE) { const d = await otworzIstniejaca(n); if (d) { jest.push(n); d.close(); } }
    return jest;
  }
  // otwiera bazę bez zmiany wersji; jeśli jej nie ma, nie zakłada pustej (przerywa upgrade) i zwraca null
  function otworzIstniejaca(nazwa) {
    return new Promise((res) => {
      let r; try { r = indexedDB.open(nazwa); } catch (e) { return res(null); }
      let nowa = false;
      r.onupgradeneeded = (ev) => { if (ev.oldVersion === 0) { nowa = true; try { r.transaction.abort(); } catch (e) {} } };
      r.onsuccess = () => { const d = r.result; if (nowa) { d.close(); return res(null); } d.onversionchange = () => d.close(); res(d); };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); res(null); };
      r.onblocked = () => res(null);
    });
  }
  function schemat(d) {
    const nazwy = [...d.objectStoreNames];
    if (!nazwy.length) return [];
    const t = d.transaction(nazwy, 'readonly');
    return nazwy.map((n) => {
      const s = t.objectStore(n);
      return { nazwa: n, keyPath: s.keyPath === undefined ? null : s.keyPath, autoIncrement: !!s.autoIncrement,
        indeksy: [...s.indexNames].map((i) => { const x = s.index(i); return { nazwa: i, keyPath: x.keyPath, unique: !!x.unique, multiEntry: !!x.multiEntry }; }) };
    });
  }
  // przechodzi kursorem po magazynie; fn(klucz, wartość) synchronicznie (wartość nie żyje dłużej niż trzeba)
  function przejdz(d, magazyn, fn) {
    return new Promise((res, rej) => {
      const t = d.transaction(magazyn, 'readonly'), r = t.objectStore(magazyn).openCursor();
      r.onsuccess = () => { const c = r.result; if (!c) return; try { fn(c.primaryKey, c.value); } catch (e) { try { t.abort(); } catch (_) {} return rej(e); } c.continue(); };
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || blad('odczyt', 'Nie udało się odczytać bazy ' + d.name + '.'));
    });
  }
  const pominiety = (baza, magazyn, o) => !!(o && o.bezOryginalow && baza === TECZKA && magazyn === TECZKA_ORYGINALY);

  /* ---------------- localStorage ---------------- */
  function kluczeLS() {
    const k = [];
    try { for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (n != null && czyKluczAplikacji(n)) k.push(n); } } catch (e) {}
    return k.sort();
  }
  function stanLS() { const o = {}; for (const k of kluczeLS()) { try { o[k] = localStorage.getItem(k); } catch (e) {} } return o; }

  /* ---------------- przegląd i szacunek rozmiaru ---------------- */
  const folderBazy = (n) => n.replace(/[^A-Za-z0-9._-]+/g, '_');
  const folderMagazynu = (n) => n.replace(/[^A-Za-z0-9._-]+/g, '_');
  async function przeglad() {
    const bazy = [];
    let pelna = 0, oryginaly = 0;
    for (const nazwa of await listaBaz()) {
      const d = await otworzIstniejaca(nazwa); if (!d) continue;
      try {
        const sch = schemat(d), mag = [];
        for (const s of sch) {
          let rekordy = 0, pliki = 0, bajty = 0, json = 2;
          const fM = folderBazy(nazwa) + '/' + folderMagazynu(s.nazwa) + '/000000.bin';
          const ctx = { binarny: (x) => { pliki++; bajty += x instanceof Blob ? x.size : x.byteLength; return fM; } };
          await przejdz(d, s.nazwa, (k, v) => {
            rekordy++;
            const z = { v: koduj(v, ctx) }; if (s.keyPath === null) z.k = koduj(k, ctx);
            json += JSON.stringify(z).length + 1;
          });
          const razem = json + bajty + pliki * (NAGLOWEK_ZIP + 2 * fM.length);
          mag.push({ nazwa: s.nazwa, rekordy, pliki, bajty, szacunek: razem, opis: opisMagazynu(nazwa, s.nazwa, rekordy) });
          pelna += razem; if (nazwa === TECZKA && s.nazwa === TECZKA_ORYGINALY) oryginaly += razem;
          await czekaj();
        }
        bazy.push({ nazwa, narzedzie: nazwaBazy(nazwa), wersja: d.version, magazyny: posortuj(nazwa, mag) });
      } finally { d.close(); }
    }
    const ls = stanLS(), klucze = Object.keys(ls);
    const lsBajty = JSON.stringify(ls).length;
    pelna += lsBajty + 2048;
    const narz = {}; for (const k of klucze) narz[narzedzieKlucza(k)] = (narz[narzedzieKlucza(k)] || 0) + 1;
    return { bazy, localStorage: { klucze: klucze.length, bajty: lsBajty, narzedzia: narz }, szacunek: { pelna, bezOryginalow: pelna - oryginaly } };
  }

  /* ---------------- robienie kopii ---------------- */
  const dzienKlucz = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function wpisJson(nazwa, obiekt) { const u8 = enc.encode(JSON.stringify(obiekt)); return { nazwa, dane: u8, rozmiar: u8.length, crc: crcKoniec(crc32(u8)) }; }
  async function zrob(opcje) {
    const o = opcje || {}, teraz = Date.now(), postep = o.postep || (() => {});
    trwalosc(true).catch(() => {});
    const pliki = [], doCrc = [], manifestBazy = [];
    let razemRek = 0, razemPlik = 0, razemBajty = 0;
    const lista = await listaBaz();
    for (let bi = 0; bi < lista.length; bi++) {
      const nazwa = lista[bi], d = await otworzIstniejaca(nazwa); if (!d) continue;
      try {
        const sch = schemat(d), folder = folderBazy(nazwa), mag = [];
        for (const s of sch) {
          const m = Object.assign({}, s, { rekordy: 0, pliki: 0, bajty: 0 });
          if (pominiety(nazwa, s.nazwa, o)) { m.pominiety = true; mag.push(m); continue; }
          const fm = folder + '/' + folderMagazynu(s.nazwa), rekordy = [];
          const ctx = {
            binarny: (x) => {
              const sc = fm + '/' + String(++m.pliki).padStart(6, '0') + '.bin';
              if (x instanceof Blob) { const w = { nazwa: sc, dane: x, rozmiar: x.size, crc: 0 }; pliki.push(w); doCrc.push(w); m.bajty += x.size; }
              else { pliki.push({ nazwa: sc, dane: new Blob([x]), rozmiar: x.byteLength, crc: crcKoniec(crc32(x)) }); m.bajty += x.byteLength; }
              return sc;
            },
          };
          await przejdz(d, s.nazwa, (k, v) => {
            const z = { v: koduj(v, ctx) }; if (s.keyPath === null) z.k = koduj(k, ctx);
            rekordy.push(z); m.rekordy++;
          });
          pliki.push(wpisJson(fm + '.json', rekordy));
          razemRek += m.rekordy; razemPlik += m.pliki; razemBajty += m.bajty;
          mag.push(m);
          await czekaj();
        }
        manifestBazy.push({ nazwa, folder, wersja: d.version, magazyny: mag });
      } finally { d.close(); }
      postep((bi + 1) / (lista.length + 1) * 0.8);
    }
    // Bloby z bazy: CRC liczy się po odczycie (poza transakcją)
    for (const w of doCrc) { w.crc = crcKoniec(crc32(new Uint8Array(await w.dane.arrayBuffer()))); await czekaj(); }
    const ls = stanLS();
    pliki.push(wpisJson('localStorage.json', ls));
    const manifest = {
      format: FORMAT, wersja: WERSJA, utworzono: new Date(teraz).toISOString(), aplikacja: 'Pracownia',
      bezOryginalowTeczki: !!o.bezOryginalow,
      localStorage: { klucze: Object.keys(ls).length }, bazy: manifestBazy,
      razem: { rekordy: razemRek, pliki: razemPlik, bajty: razemBajty },
    };
    pliki.unshift(wpisJson('manifest.json', manifest));
    const blob = zipBlob(pliki, teraz);
    postep(1);
    return { blob, nazwa: 'pracownia-kopia-' + dzienKlucz(teraz) + '.pracownia', manifest, kiedy: teraz };
  }
  async function wyslij(kopia) {
    let wynik;
    if (window.Aplikacje && window.Aplikacje.wyslijPlik) wynik = await window.Aplikacje.wyslijPlik(kopia.blob, kopia.nazwa, { teczka: false, punkty: false });
    else {
      const u = URL.createObjectURL(kopia.blob), a = Object.assign(document.createElement('a'), { href: u, download: kopia.nazwa });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); wynik = 'pobrano';
    }
    if (wynik !== 'anulowano') zapamietaj(kopia);
    return wynik;
  }
  function zapamietaj(kopia) {
    try { localStorage.setItem(LS_OSTATNIA, JSON.stringify({ kiedy: kopia.kiedy || Date.now(), rozmiar: kopia.blob ? kopia.blob.size : 0, nazwa: kopia.nazwa, bezOryginalow: !!(kopia.manifest && kopia.manifest.bezOryginalowTeczki) })); } catch (e) {}
    try { localStorage.setItem(LS_ZMIANY, '0'); } catch (e) {}
  }

  /* ---------------- wczytanie i sprawdzenie kopii ---------------- */
  async function wczytaj(plik) {
    if (!plik || !(plik instanceof Blob)) throw blad('nie-kopia', 'Wybierz plik kopii (.pracownia).');
    const spis = await czytajSpis(plik);
    if (!spis.has('manifest.json')) throw blad('nie-kopia', 'Ten plik to nie kopia Pracowni. Wybierz plik .pracownia.');
    let manifest;
    try { manifest = JSON.parse(dec.decode(await czytajWpis(plik, spis, 'manifest.json'))); } catch (e) { if (e.kod) throw e; manifest = null; }
    if (!manifest || manifest.format !== FORMAT || !Array.isArray(manifest.bazy)) throw blad('nie-kopia', 'Ten plik to nie kopia Pracowni. Wybierz plik .pracownia.');
    if (!(manifest.wersja >= 1) || manifest.wersja > WERSJA) throw blad('nowsza', 'Ta kopia pochodzi z nowszej Pracowni. Zaktualizuj aplikację i spróbuj jeszcze raz.');
    if (!spis.has('localStorage.json')) throw blad('uszkodzona', 'W kopii brakuje pliku localStorage.json. Wybierz inną kopię.');
    for (const b of manifest.bazy) {
      if (!czyBazaAplikacji(b.nazwa) || !Array.isArray(b.magazyny) || !Number.isInteger(b.wersja) || !(b.wersja >= 1) || b.wersja > 1000) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (spis baz). Wybierz inną kopię.');
      // baza w wersji, której narzędzia nie znają: po przywróceniu nie dałoby się jej otworzyć (VersionError), więc nic nie zapisujemy
      if (WERSJE_BAZ[b.nazwa] && b.wersja > WERSJE_BAZ[b.nazwa]) throw blad('nowsza', 'Ta kopia pochodzi z nowszej Pracowni (' + nazwaBazy(b.nazwa) + '). Zaktualizuj aplikację i spróbuj jeszcze raz. Nic nie zostało zmienione.');
      for (const m of b.magazyny) {
        if (m.pominiety) continue;
        const f = (b.folder || folderBazy(b.nazwa)) + '/' + folderMagazynu(m.nazwa);
        if (!spis.has(f + '.json')) throw blad('uszkodzona', 'W kopii brakuje pliku ' + f + '.json. Wybierz inną kopię.');
        for (let i = 1; i <= (m.pliki || 0); i++) if (!spis.has(f + '/' + String(i).padStart(6, '0') + '.bin')) throw blad('uszkodzona', 'W kopii brakuje części danych (' + f + '). Wybierz inną kopię.');
      }
    }
    const ls = JSON.parse(dec.decode(await czytajWpis(plik, spis, 'localStorage.json')));
    if (!ls || typeof ls !== 'object' || Array.isArray(ls)) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (localStorage.json). Wybierz inną kopię.');
    const w = { plik, spis, manifest, ls };
    w.podglad = await podglad(manifest, ls);
    w.podglad.plan = await planScalania(w);
    return w;
  }
  // co zrobi „Scal”: [{narzedzie, klucz?, baza?, magazyn?, wynik, opis}]; ten sam rachunek, którego używa przywroc()
  async function planScalania(w, wezZKopii) {
    const czasKopii = Date.parse(w.manifest.utworzono) || null;
    const ls = planLS(lsZKopii(w.ls), stanLS(), czasKopii, wezZKopii).filter((x) => x.wynik !== 'bez-zmian');
    let bazy = [];
    try { bazy = await planBaz(w); } catch (e) { console.warn('Kopia: plan baz', e); }
    return { ls, bazy };
  }
  // porównanie kopii z tym, co jest teraz na urządzeniu
  async function podglad(manifest, ls) {
    const teraz = await przeglad(), wiersze = [];
    const terazMag = (b, m) => { const x = teraz.bazy.find((y) => y.nazwa === b); const s = x && x.magazyny.find((y) => y.nazwa === m); return s ? s.rekordy : 0; };
    for (const b of manifest.bazy) for (const m of posortuj(b.nazwa, b.magazyny)) {
      wiersze.push({ narzedzie: nazwaBazy(b.nazwa), baza: b.nazwa, magazyn: m.nazwa, wKopii: m.pominiety ? null : m.rekordy, teraz: terazMag(b.nazwa, m.nazwa),
        opisKopii: m.pominiety ? 'pominięte w kopii' : opisMagazynu(b.nazwa, m.nazwa, m.rekordy), opisTeraz: opisMagazynu(b.nazwa, m.nazwa, terazMag(b.nazwa, m.nazwa)), pominiety: !!m.pominiety });
    }
    // bazy na urządzeniu, których nie ma w kopii (w trybie „zastąp” zostaną wyczyszczone)
    const tylkoTeraz = [];
    for (const x of teraz.bazy) if (!manifest.bazy.some((b) => b.nazwa === x.nazwa)) for (const s of x.magazyny) if (s.rekordy) tylkoTeraz.push({ narzedzie: x.narzedzie, baza: x.nazwa, magazyn: s.nazwa, teraz: s.rekordy, opisTeraz: s.opis });
    const narzK = {}; for (const k of Object.keys(ls)) if (czyKluczAplikacji(k)) { const n = narzedzieKlucza(k); narzK[n] = (narzK[n] || 0) + 1; }
    return { wiersze, tylkoTeraz, localStorage: { wKopii: Object.keys(ls).filter(czyKluczAplikacji).length, teraz: teraz.localStorage.klucze, narzedzia: narzK },
      utworzono: manifest.utworzono, bezOryginalowTeczki: !!manifest.bezOryginalowTeczki, bajty: (manifest.razem && manifest.razem.bajty) || 0 };
  }

  /* ---------------- przywracanie ---------------- */
  function kluczZWartosci(v, kp) {
    const jeden = (p) => { if (p === '') return v; let x = v; for (const c of String(p).split('.')) { if (x == null) return undefined; x = x[c]; } return x; };
    return Array.isArray(kp) ? kp.map(jeden) : jeden(kp);
  }
  const POLA_CZASU = ['zmiana', 'zmieniono', 'kiedy', 'dodano', 'utw'];
  function znacznik(v) {
    if (!v || typeof v !== 'object') return null;
    for (const f of POLA_CZASU) { const x = v[f]; if (typeof x === 'number' && isFinite(x)) return x; if (x instanceof Date) return x.getTime(); }
    return null;
  }
  // „scal” w bazach: rekord z kopii wygrywa, gdy go nie ma albo jest nowszy (pole czasu); bez pól czasu zostaje to, co jest na iPadzie
  const kopiaWygrywa = (zKopii, obecny) => obecny === undefined || (znacznik(zKopii) != null && znacznik(obecny) != null && znacznik(zKopii) > znacznik(obecny));

  // Wersje baz, które znają narzędzia (otwierają je z tym numerem na sztywno). Kopia z wyższą wersją jest odrzucana,
  // a przywracanie nigdy nie podbija wersji bazy, która już jest na iPadzie.
  const WERSJE_BAZ = { 'pracownia-teczka': 1, 'pracownia-moodboard': 1, 'pracownia-kolekcja': 1, 'pracownia-portfolio': 1, 'pracownia-metki': 1, 'pracownia-rysunek': 1, 'pracownia-moje-wzory': 1, 'pracownia-looki': 1 };

  // Puste dokumenty, które narzędzie zakłada samym otwarciem („Moja kolekcja”, „Moodboard 1”, „Portfolio”).
  // Przy „scal” znikają, gdy kopia przynosi do tego magazynu własne rekordy (inaczej po scaleniu byłyby dwa).
  const pustyTekst = (x) => x == null || String(x).trim() === '';
  const pustyLook = (l) => !l || (pustyTekst(l.nazwa) && !l.szkic && !(l.ubrania || []).length && !(l.tkaniny || []).length && !l.etap && pustyTekst(l.termin) && pustyTekst(l.notatka));
  const PUSTE_REKORDY = {
    'pracownia-kolekcja/kolekcje': (k) => k && pustyTekst(k.temat) && pustyTekst(k.sezon) && pustyTekst(k.termin) && !(k.paleta || []).length && (k.looki || []).every(pustyLook),
    'pracownia-moodboard/tablice': (t) => t && !(t.el || []).length && !t.trendy,
    'pracownia-portfolio/portfolia': (p) => p && !(p.projekty || []).length && p.autor && ['imie', 'podtytul', 'omnie', 'umiejetnosci', 'kontakt'].every((f) => pustyTekst(p.autor[f]))
      && (p.strony || []).every((s) => pustyTekst(s.tytul) && pustyTekst(s.opis) && (s.sloty || []).every((x) => !x.obraz && pustyTekst(x.podpis))),
  };

  /* ---------------- scalanie localStorage: strategia dla każdego klucza ----------------
     lista       dokument z listą rekordów po id ({profile:[…]}, {modele:[…]}, {wpisy:[…]}): łączone po id, przy tym samym id
                 wygrywa nowszy według pola czasu rekordu; pusty rekord domyślny z iPada znika, gdy kopia przynosi własne
     postepy     punkty, liczniki i najdłuższa seria: większa wartość; dni, wpisy i odznaki: suma
     zbior       {klucz:1} albo [wartości]: suma
     tablica     lista bez id: suma po kluczu rekordu (najnowsze pierwsze, z limitem)
     gry         rekordy i najlepsze wyniki: lepszy; reszta z kopii
     ilustracja  zrobione lekcje: suma; reszta z kopii
     nowszy      cała wartość: nowsza według pola czasu
     ustawienie  ustawienia narzędzia: z kopii, chyba że na iPadzie są nowsze (pole czasu); wskazane listy w środku: suma
     urzadzenie  stan tego urządzenia (pobrane pliki Pakietu, raporty Diagnostyki, przeczytane Nowości, kolor Pracowni): nigdy z kopii
     (brak)      nieznany klucz: z kopii, gdy na iPadzie go nie ma albo jest pusty; inaczej zostaje z iPada i trafia na listę różnic */
  const tekstPusty = (s) => s == null || ['', 'null', '{}', '[]', '""', '0'].includes(String(s).trim());
  const parsuj = (s) => { try { return JSON.parse(s); } catch (e) { return undefined; } };
  const czyObiekt = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const zId = (x) => czyObiekt(x) && typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 64;
  const liczbaWartosc = (v) => (typeof v === 'number' && isFinite(v) ? v : (isFinite(+v) ? +v : 0));
  const pustyModelWyceny = (m) => {
    if (!m || (m.uwagi && String(m.uwagi).trim())) return false;
    const puste = (lista, pola) => (lista || []).every((x) => pola.every((f) => pustyTekst(x && x[f])));
    return puste(m.materialy, ['cena', 'zuz']) && puste(m.dodatki, ['il', 'cena']) && puste(m.robocizna, ['h']);
  };
  const STRATEGIE = [
    [/^pracownia-pomiary$/, { rodzaj: 'lista', pole: 'profile', czas: 'zmieniono', aktywny: 'aktywny', rekord: ['profil', 'profile', 'profili'],
      pusty: (p) => !czyObiekt(p.wartosci) || !Object.keys(p.wartosci).length }],
    [/^pracownia-wycena$/, { rodzaj: 'lista', pole: 'modele', czas: 'zmieniono', aktywny: 'aktywny', rekord: ['model', 'modele', 'modeli'], pusty: pustyModelWyceny }],
    [/^pracownia-kalendarz$/, { rodzaj: 'lista', pole: 'wpisy', czas: 'zmiana', rekord: ['wpis', 'wpisy', 'wpisów'] }],
    [/^pracownia-postepy$/, { rodzaj: 'postepy' }],
    [/^pracownia-plan30$/, { rodzaj: 'zbior', typ: 'obiekt' }],
    [/^pracownia-slownik-umiem$/, { rodzaj: 'zbior', typ: 'tablica' }],
    [/^pracownia-wyzwania$/, { rodzaj: 'tablica', klucz: (x) => x.data + '|' + x.seed + '|' + (x.dzienne ? 1 : 0), czas: 'kiedy', max: 400 }],
    [/^pracownia-kolory-palety$/, { rodzaj: 'tablica', klucz: (x) => (x.nazwa || '') + '|' + (Array.isArray(x.kolory) ? x.kolory.join(',') : '') }],
    [/^generator-sylwetki-ulubione-v1$/, { rodzaj: 'tablica', klucz: (x) => JSON.stringify(x), max: 12 }],
    [/^pracownia-gry$/, { rodzaj: 'gry' }],
    [/^pracownia-ilustracja-v1$/, { rodzaj: 'ilustracja' }],
    [/^pracownia-zuzycie$/, { rodzaj: 'nowszy' }],
    [/^pracownia-(pakiet|diagnostyka|nowosci|kolor|reka|rysik|projektor-kalibracja|looki-biezacy|ruch-scieg-dzien)$/, { rodzaj: 'urzadzenie' }],
    [/^rysunek-techniczny-v1$/, { rodzaj: 'ustawienie', listy: { projekty: 40 } }],
    [/^wzory-v2$/, { rodzaj: 'ustawienie', listy: { ulub: 24, palety: 12 } }],
    [/^(przeliczniki-|pracownia-teczka-widok$)/, { rodzaj: 'ustawienie', tekst: true }],
    [/^(nzp\.|generator-sylwetki-(v1|wymiary-v1)$|wzory$|pracownia-(start|formy|formy-fs|uklad|marka|skan-v1|kolory-stan|kalendarz-widok|wyzwanie-losowe|moodboard-(biezaca|ust)|kolekcja-(biezaca|ust|paleta-z-tablicy)|portfolio-(biezace|ust)|projektor-ust)$)/, { rodzaj: 'ustawienie' }],
  ];
  const strategia = (k) => { for (const [r, s] of STRATEGIE) if (r.test(k)) return s; return { rodzaj: 'nieznany' }; };
  // czy wartość z kopii ma kształt, którego oczekuje narzędzie (A3: uszkodzona albo obca wartość nie trafia do pamięci)
  function poprawnyKsztalt(k, tekst) {
    const s = strategia(k);
    if (s.tekst || s.rodzaj === 'nieznany') return typeof tekst === 'string';
    const v = parsuj(tekst);
    if (v === undefined) return false;
    switch (s.rodzaj) {
      case 'lista': return czyObiekt(v) && Array.isArray(v[s.pole]) && v[s.pole].every(zId);
      case 'postepy': case 'gry': case 'ilustracja': case 'nowszy': return czyObiekt(v);
      case 'zbior': return s.typ === 'tablica' ? Array.isArray(v) : czyObiekt(v);
      case 'tablica': return Array.isArray(v) && v.every(czyObiekt);
      default: return true;
    }
  }
  const czasWartosci = (tekst) => znacznik(parsuj(tekst));

  function scalListe(lok, kop, s) {
    const L = (Array.isArray(lok[s.pole]) ? lok[s.pole] : []).filter(zId), K = kop[s.pole].filter(zId);
    const idK = new Set(K.map((x) => x.id)), mapa = new Map(L.map((x) => [x.id, x]));
    const st = { zKopii: 0, zastapiono: 0, zostaje: 0, puste: 0 };
    for (const x of K) {
      const y = mapa.get(x.id);
      if (!y) { mapa.set(x.id, x); st.zKopii++; }
      else if (JSON.stringify(x) === JSON.stringify(y)) continue;
      else if (liczbaWartosc(x[s.czas]) > liczbaWartosc(y[s.czas])) { mapa.set(x.id, x); st.zastapiono++; }
      else st.zostaje++;
    }
    const usuniete = new Set();
    if (K.length && s.pusty) for (const x of L) if (!idK.has(x.id) && s.pusty(x)) { mapa.delete(x.id); usuniete.add(x.id); st.puste++; }
    st.tylkoIpad = L.filter((x) => !idK.has(x.id) && !usuniete.has(x.id)).length;
    const wynik = Object.assign({}, kop, lok, { [s.pole]: [...mapa.values()] });
    if (s.aktywny) {
      const jest = (id) => mapa.has(id);
      wynik[s.aktywny] = jest(lok[s.aktywny]) ? lok[s.aktywny] : jest(kop[s.aktywny]) ? kop[s.aktywny] : (wynik[s.pole][0] ? wynik[s.pole][0].id : null);
    }
    const n = (x) => x + ' ' + odm(x, s.rekord ? s.rekord[0] : 'wpis', s.rekord ? s.rekord[1] : 'wpisy', s.rekord ? s.rekord[2] : 'wpisów');
    const opis = [];
    if (st.zKopii) opis.push(n(st.zKopii) + ' z kopii');
    if (st.zastapiono) opis.push(n(st.zastapiono) + ' zastąpione nowszymi z kopii');
    if (st.zostaje) opis.push(n(st.zostaje) + ' zostaje w nowszej wersji z iPada');
    if (st.tylkoIpad) opis.push(n(st.tylkoIpad) + ' tylko z iPada zostaje');
    if (st.puste) opis.push(n(st.puste) + ' bez treści z iPada znika');
    return { wartosc: wynik, opis: opis.join(', '), zmiana: !!(st.zKopii || st.zastapiono || st.puste) };
  }
  function scalTablice(L, K, s) {
    const kl = (x) => { try { return s.klucz(x); } catch (e) { return JSON.stringify(x); } };
    const mapa = new Map(); let nowe = 0;
    for (const x of L) if (czyObiekt(x)) mapa.set(kl(x), x);
    for (const x of K) if (!mapa.has(kl(x))) { mapa.set(kl(x), x); nowe++; }
    let w = [...mapa.values()];
    if (s.czas) w.sort((a, b) => liczbaWartosc(b[s.czas]) - liczbaWartosc(a[s.czas]));
    if (s.max) w = w.slice(0, s.max);
    return { wartosc: w, nowe };
  }
  function scalPostepy(L, K) {
    const ob = (v) => (czyObiekt(v) ? v : {});
    const w = { v: 1, punkty: Math.max(liczbaWartosc(L.punkty), liczbaWartosc(K.punkty)), dni: {}, liczniki: {}, wpisy: [], odznaki: {}, zew: null,
      najdluzsza: Math.max(liczbaWartosc(L.najdluzsza), liczbaWartosc(K.najdluzsza)) };
    for (const src of [ob(L.dni), ob(K.dni)]) for (const d of Object.keys(src)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) w.dni[d] = Math.max(w.dni[d] || 0, liczbaWartosc(src[d]));
    for (const src of [ob(L.liczniki), ob(K.liczniki)]) for (const k of Object.keys(src)) w.liczniki[k] = Math.max(w.liczniki[k] || 0, liczbaWartosc(src[k]));
    for (const src of [ob(L.odznaki), ob(K.odznaki)]) for (const k of Object.keys(src)) { const t = liczbaWartosc(src[k]); if (t) w.odznaki[k] = w.odznaki[k] ? Math.min(w.odznaki[k], t) : t; }
    w.wpisy = scalTablice(Array.isArray(L.wpisy) ? L.wpisy : [], Array.isArray(K.wpisy) ? K.wpisy : [], { klucz: (x) => x.t + '|' + x.zrodlo, czas: 't', max: 300 }).wartosc;
    return w;
  }
  // decyzja dla jednego klucza: {wynik, wartosc?, opis}
  //   wynik: 'dodano' (nie było na iPadzie) | 'z-kopii' | 'scalono' | 'zostaje' (na iPadzie nowsze) | 'konflikt' | 'urzadzenie' | 'uszkodzony' | 'bez-zmian'
  function decyzjaKlucza(k, lokalny, zKopii, czasKopii, wezZKopii) {
    const s = strategia(k);
    if (s.rodzaj === 'urzadzenie') return { wynik: 'urzadzenie', opis: 'zostaje z iPada (dotyczy tylko tego urządzenia)' };
    if (!poprawnyKsztalt(k, zKopii)) return { wynik: 'uszkodzony', opis: 'w kopii jest w złym formacie, zostaje z iPada' };
    if (lokalny === zKopii) return { wynik: 'bez-zmian' };
    if (lokalny == null) return { wynik: 'dodano', wartosc: zKopii, opis: 'z kopii' };
    const L = s.tekst || s.rodzaj === 'nieznany' ? undefined : parsuj(lokalny), K = s.tekst || s.rodzaj === 'nieznany' ? undefined : parsuj(zKopii);
    const lokalnyZly = !s.tekst && s.rodzaj !== 'nieznany' && !poprawnyKsztalt(k, lokalny);
    if (lokalnyZly) return { wynik: 'z-kopii', wartosc: zKopii, opis: 'z kopii (na iPadzie był uszkodzony zapis)' };
    const jakoTekst = (v) => JSON.stringify(v);
    switch (s.rodzaj) {
      case 'lista': {
        const r = scalListe(L, K, s);
        return r.zmiana ? { wynik: 'scalono', wartosc: jakoTekst(r.wartosc), opis: r.opis } : { wynik: 'zostaje', opis: r.opis || 'zostaje z iPada' };
      }
      case 'postepy': {
        const w = scalPostepy(L, K);
        return { wynik: 'scalono', wartosc: jakoTekst(w), opis: 'punkty, dni, wpisy i odznaki z obu miejsc (przy punktach większa z dwóch wartości)' };
      }
      case 'zbior': {
        if (s.typ === 'tablica') { const a = Array.isArray(L) ? L : [], u = [...new Set([...a, ...K])]; return u.length > a.length ? { wynik: 'scalono', wartosc: jakoTekst(u), opis: 'z kopii i z iPada razem' } : { wynik: 'bez-zmian' }; }
        const a = czyObiekt(L) ? L : {}, u = Object.assign({}, a, K);
        return Object.keys(u).length > Object.keys(a).length ? { wynik: 'scalono', wartosc: jakoTekst(u), opis: 'z kopii i z iPada razem' } : { wynik: 'bez-zmian' };
      }
      case 'tablica': {
        const r = scalTablice(Array.isArray(L) ? L : [], K, s);
        return r.nowe ? { wynik: 'scalono', wartosc: jakoTekst(r.wartosc), opis: r.nowe + ' z kopii dopisane do tych z iPada' } : { wynik: 'bez-zmian' };
      }
      case 'gry': {
        const w = Object.assign({}, L, K), rek = Object.assign({}, czyObiekt(L.rekordy) ? L.rekordy : {}), naj = Object.assign({}, czyObiekt(L.najlepsze) ? L.najlepsze : {});
        if (czyObiekt(K.rekordy)) for (const g of Object.keys(K.rekordy)) { const x = K.rekordy[g]; if (czyObiekt(x) && (!czyObiekt(rek[g]) || liczbaWartosc(x.punkty) > liczbaWartosc(rek[g].punkty))) rek[g] = x; }
        if (czyObiekt(K.najlepsze)) for (const g of Object.keys(K.najlepsze)) naj[g] = Math.max(liczbaWartosc(naj[g]), liczbaWartosc(K.najlepsze[g]));
        w.rekordy = rek; w.najlepsze = naj;
        return { wynik: 'scalono', wartosc: jakoTekst(w), opis: 'lepsze rekordy z obu, ustawienia z kopii' };
      }
      case 'ilustracja': {
        const w = Object.assign({}, L, K); w.zrobione = Object.assign({}, czyObiekt(L.zrobione) ? L.zrobione : {}, czyObiekt(K.zrobione) ? K.zrobione : {});
        return { wynik: 'scalono', wartosc: jakoTekst(w), opis: 'zrobione lekcje z obu' };
      }
      case 'nowszy': {
        const tl = znacznik(L), tk = znacznik(K);
        if (tk != null && (tl == null || tk > tl)) return { wynik: 'z-kopii', wartosc: zKopii, opis: 'z kopii (nowsze)' };
        return { wynik: 'zostaje', opis: 'zostaje z iPada (nowsze)' };
      }
      case 'ustawienie': {
        const tl = s.tekst ? null : znacznik(L), tk = (s.tekst ? null : znacznik(K)) || czasKopii;
        if (tl != null && tk != null && tl > tk) return { wynik: 'zostaje', opis: 'zostaje z iPada (zmienione po zrobieniu kopii)' };
        if (s.listy && czyObiekt(L) && czyObiekt(K)) {
          const w = Object.assign({}, K);
          for (const f of Object.keys(s.listy)) if (Array.isArray(L[f]) || Array.isArray(K[f])) w[f] = scalTablice(Array.isArray(L[f]) ? L[f] : [], Array.isArray(K[f]) ? K[f] : [], { klucz: (x) => JSON.stringify(x), max: s.listy[f] }).wartosc;
          return { wynik: 'z-kopii', wartosc: jakoTekst(w), opis: 'ustawienia z kopii, zapisane pozycje z obu' };
        }
        return { wynik: 'z-kopii', wartosc: zKopii, opis: 'ustawienia z kopii' };
      }
      default: {
        if (tekstPusty(lokalny) || wezZKopii) return { wynik: 'z-kopii', wartosc: zKopii, opis: 'z kopii' };
        const tl = czasWartosci(lokalny), tk = czasWartosci(zKopii);
        if (tl != null && tk != null) return tk > tl ? { wynik: 'z-kopii', wartosc: zKopii, opis: 'z kopii (nowsze)' } : { wynik: 'zostaje', opis: 'zostaje z iPada (nowsze)' };
        return { wynik: 'konflikt', opis: 'różne wersje w kopii i na iPadzie, zostaje z iPada' };
      }
    }
  }
  // plan dla całego localStorage (ten sam rachunek w podglądzie i przy przywracaniu)
  function planLS(lsKopii, lsTeraz, czasKopii, wezZKopii) {
    const wez = new Set(wezZKopii || []), plan = [];
    for (const k of Object.keys(lsKopii).sort()) {
      const d = decyzjaKlucza(k, k in lsTeraz ? lsTeraz[k] : null, lsKopii[k], czasKopii, wez.has(k));
      plan.push(Object.assign({ klucz: k, narzedzie: narzedzieKlucza(k) }, d));
    }
    return plan;
  }
  const lsZKopii = (ls) => { const o = {}; for (const k of Object.keys(ls)) if (czyKluczAplikacji(k) && typeof ls[k] === 'string') o[k] = ls[k]; return o; };

  // plan dla baz: ile rekordów przyjdzie z kopii, ile zastąpi starsze, ile zostanie z iPada, ile pustych domyślnych zniknie.
  // Czyta z kopii tylko pliki .json (bez danych binarnych), z iPada klucze i pola czasu.
  async function planBaz(w) {
    const wynik = [];
    for (const b of w.manifest.bazy) {
      const d = await otworzIstniejaca(b.nazwa);
      try {
        for (const m of b.magazyny) {
          if (m.pominiety) continue;
          const f = (b.folder || folderBazy(b.nazwa)) + '/' + folderMagazynu(m.nazwa);
          let surowe = [];
          try { surowe = JSON.parse(dec.decode(await czytajWpis(w.plik, w.spis, f + '.json'))); } catch (e) { surowe = []; }
          if (!Array.isArray(surowe)) surowe = [];
          const st = { baza: b.nazwa, magazyn: m.nazwa, narzedzie: nazwaBazy(b.nazwa), zKopii: 0, zastapi: 0, zostaje: 0, puste: 0, tylkoIpad: 0 };
          const mamy = d && d.objectStoreNames.contains(m.nazwa);
          if (!mamy) { st.zKopii = surowe.length; wynik.push(st); continue; }
          const pusty = PUSTE_REKORDY[b.nazwa + '/' + m.nazwa];
          await new Promise((res) => {
            const t = d.transaction(m.nazwa, 'readonly'), s = t.objectStore(m.nazwa), kluczeKopii = new Set();
            const kp = s.keyPath, qk = s.getAllKeys();
            qk.onsuccess = () => {
              const lokalne = new Set(qk.result);
              for (const r of surowe) {
                const k = kp === null ? r.k : kluczZWartosci(r.v, kp);
                if (k === undefined || k === null || typeof k === 'object') { st.zKopii++; continue; }
                kluczeKopii.add(k);
                if (!lokalne.has(k)) { st.zKopii++; continue; }
                if (znacznik(r.v) == null) { st.zostaje++; continue; } // bez pola czasu zostaje rekord z iPada (np. ten sam obraz)
                const q = s.get(k); // tylko rekordy z polem czasu: małe dokumenty, nie oryginały plików
                q.onsuccess = () => { if (kopiaWygrywa(r.v, q.result)) st.zastapi++; else st.zostaje++; };
              }
              const tylko = qk.result.filter((k) => !kluczeKopii.has(k));
              if (!pusty || !surowe.length) { st.tylkoIpad = tylko.length; return; }
              for (const k of tylko) { const q = s.get(k); q.onsuccess = () => { if (pusty(q.result)) st.puste++; else st.tylkoIpad++; }; }
            };
            t.oncomplete = res; t.onerror = res; t.onabort = res;
          });
          wynik.push(st);
          await czekaj();
        }
      } finally { if (d) d.close(); }
    }
    return wynik;
  }

  // otwiera (albo zakłada) bazę do przywracania. Brakujące magazyny i indeksy zakłada w tej samej wersji, którą znają
  // narzędzia; nigdy nie podbija wersji ponad tę z kopii, bo narzędzia otwierają bazy z numerem wersji na sztywno.
  // Pusta baza bez magazynów (np. założona przez przypadkowe open() bez wersji) jest usuwana i zakładana od nowa.
  // Wersja: ta, w której baza już jest na iPadzie (bez podbijania), a dla nowej bazy ta, którą znają narzędzia.
  async function otworzDoPrzywrocenia(b) {
    const znana = WERSJE_BAZ[b.nazwa] || b.wersja;
    const ist = await otworzIstniejaca(b.nazwa);
    const wersja = ist ? ist.version : Math.min(b.wersja, znana);
    if (ist) ist.close();
    const x = await otworzDoPrzywroceniaRaz(b, wersja);
    if (x.d.objectStoreNames.length === 0 && b.magazyny.length) {
      x.d.close(); await usunBaze(b.nazwa);
      const y = await otworzDoPrzywroceniaRaz(b, Math.min(b.wersja, znana)); y.utworzona = true; return y;
    }
    return x;
  }
  function otworzDoPrzywroceniaRaz(b, wersja) {
    return new Promise((res, rej) => {
      let utworzona = false, r;
      try { r = indexedDB.open(b.nazwa, wersja); } catch (e) { return rej(e); }
      r.onupgradeneeded = (ev) => {
        const d = r.result, t = r.transaction; utworzona = ev.oldVersion === 0;
        for (const m of b.magazyny) {
          const s = d.objectStoreNames.contains(m.nazwa) ? t.objectStore(m.nazwa)
            : d.createObjectStore(m.nazwa, m.keyPath === null ? { autoIncrement: !!m.autoIncrement } : { keyPath: m.keyPath, autoIncrement: !!m.autoIncrement });
          for (const i of m.indeksy || []) if (!s.indexNames.contains(i.nazwa)) s.createIndex(i.nazwa, i.keyPath, { unique: !!i.unique, multiEntry: !!i.multiEntry });
        }
      };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res({ d, utworzona }); };
      r.onerror = (ev) => {
        if (r.error && r.error.name === 'VersionError') { // na iPadzie jest nowsza wersja bazy: otwórz ją taką, jaka jest
          if (ev && ev.preventDefault) ev.preventDefault();
          const r2 = indexedDB.open(b.nazwa);
          r2.onsuccess = () => { const d = r2.result; d.onversionchange = () => d.close(); res({ d, utworzona: false }); };
          r2.onerror = () => rej(r2.error);
          return;
        }
        rej(r.error);
      };
      r.onblocked = () => rej(blad('zablokowana', 'Inna karta z Pracownią trzyma bazę ' + nazwaBazy(b.nazwa) + '. Zamknij ją i spróbuj jeszcze raz.'));
    });
  }
  // zapis jednej bazy w JEDNEJ transakcji: albo wszystko, albo nic. Zwraca dane do cofnięcia.
  // dane: [{magazyn, rekordy:[{k?, v}], pominiety}]
  function zapiszBaze(d, nazwa, dane, tryb, poprawkaTeczki) {
    const magazyny = dane.map((x) => x.magazyn).filter((m) => d.objectStoreNames.contains(m));
    const statystyka = {};
    // magazyn z kopii, którego baza na iPadzie nie ma (nowsza wersja bazy bez niego): zgłoszony, nie zapisany
    for (const x of dane) if (!magazyny.includes(x.magazyn) && x.rekordy.length) statystyka[x.magazyn] = { brakMagazynu: true, pominieto: x.rekordy.length };
    if (!magazyny.length) return Promise.resolve({ cofnij: [], statystyka });
    return new Promise((res, rej) => {
      const t = d.transaction(magazyny, 'readwrite'), cofnij = [];
      let bladZapisu = null;
      const naBlad = (e) => { bladZapisu = bladZapisu || e || blad('zapis', 'Błąd zapisu.'); };
      t.oncomplete = () => (bladZapisu ? rej(bladZapisu) : res({ cofnij, statystyka }));
      t.onerror = (ev) => { naBlad(t.error || (ev && ev.target && ev.target.error)); };
      t.onabort = () => rej(bladZapisu || t.error || blad('przerwano', 'Przywracanie przerwane.'));
      // put/get potrafią rzucić od razu (DataError, DataCloneError): wtedy cała transakcja jest przerywana,
      // żeby nie zatwierdziła się w połowie
      const bezpiecznie = (fn) => { if (bladZapisu) return; try { fn(); } catch (e) { naBlad(e); try { t.abort(); } catch (_) {} } };
      const put = (s, r, poZapisie) => bezpiecznie(() => {
        const q = s.keyPath === null ? s.put(r.v, r.k) : s.put(r.v);
        q.onerror = () => naBlad(q.error);
        if (poZapisie) q.onsuccess = () => poZapisie(q.result);
      });
      bezpiecznie(() => {
        for (const x of dane) {
          if (!magazyny.includes(x.magazyn)) continue;
          const s = t.objectStore(x.magazyn), st = statystyka[x.magazyn] = { dodano: 0, zastapiono: 0, pominieto: 0 };
          if (x.pominiety) continue;
          if (tryb === 'zastap') {
            // stan sprzed (do cofnięcia) w tej samej transakcji, potem czyszczenie i zapis
            const qk = s.getAllKeys(), qv = s.getAll();
            qv.onsuccess = () => { cofnij.push({ magazyn: x.magazyn, caly: true, klucze: qk.result, wartosci: qv.result }); };
            s.clear();
            for (const r of x.rekordy) { put(s, r); st.dodano++; }
          } else {
            const stare = [];
            cofnij.push({ magazyn: x.magazyn, caly: false, stare });
            // puste dokumenty domyślne z iPada (np. „Moja kolekcja” założona samym otwarciem) znikają, gdy kopia przynosi własne
            const pusty = PUSTE_REKORDY[nazwa + '/' + x.magazyn];
            if (pusty && x.rekordy.length && s.keyPath !== null) {
              const wKopii = new Set(x.rekordy.map((r) => kluczZWartosci(r.v, s.keyPath)));
              bezpiecznie(() => {
                const qa = s.getAll();
                qa.onsuccess = () => {
                  for (const o of qa.result) {
                    const k = kluczZWartosci(o, s.keyPath);
                    if (!wKopii.has(k) && pusty(o)) bezpiecznie(() => { stare.push({ k, v: o }); s.delete(k); st.puste = (st.puste || 0) + 1; });
                  }
                };
              });
            }
            for (const r of x.rekordy) {
              const k = s.keyPath === null ? r.k : kluczZWartosci(r.v, s.keyPath);
              if (k === undefined) { put(s, r, (nowy) => stare.push({ k: nowy, v: undefined })); st.dodano++; continue; } // autoIncrement bez klucza
              bezpiecznie(() => {
                const q = s.get(k);
                q.onsuccess = () => {
                  const obecny = q.result;
                  if (kopiaWygrywa(r.v, obecny)) { stare.push({ k, v: obecny }); put(s, r); if (obecny === undefined) st.dodano++; else st.zastapiono++; }
                  else st.pominieto++;
                };
              });
            }
          }
        }
        // Teczka bez oryginałów: wpis z kopii, którego oryginału nie ma, zostaje jako sama miniatura (jak po „Zdejmij oryginał”).
        // Kolejność żądań w transakcji jest stała, więc te odczyty widzą już zapisane wpisy.
        if (poprawkaTeczki && magazyny.includes(TECZKA_WPISY) && magazyny.includes(TECZKA_ORYGINALY)) {
          const wp = t.objectStore(TECZKA_WPISY), pl = t.objectStore(TECZKA_ORYGINALY);
          const qk = pl.getAllKeys(); // same klucze: oryginały nie są wczytywane do pamięci
          qk.onsuccess = () => {
            const sa = new Set(qk.result), stare = [];
            cofnij.push({ magazyn: TECZKA_WPISY, caly: false, stare });
            for (const id of poprawkaTeczki) {
              if (sa.has(id)) continue;
              bezpiecznie(() => {
                const q = wp.get(id);
                q.onsuccess = () => { const w = q.result; if (w && w.oryginal) { stare.push({ k: id, v: w }); put(wp, { v: Object.assign({}, w, { oryginal: false, zdjetyOryginal: Date.now() }) }); } };
              });
            }
          };
        }
      });
    });
  }
  function cofnijBaze(d, cofnij) {
    const magazyny = [...new Set(cofnij.map((c) => c.magazyn))].filter((m) => d.objectStoreNames.contains(m));
    if (!magazyny.length) return Promise.resolve();
    return new Promise((res, rej) => {
      const t = d.transaction(magazyny, 'readwrite');
      // w odwrotnej kolejności: najpierw poprawka Teczki, potem zwykłe zapisy
      for (const c of cofnij.slice().reverse()) {
        const s = t.objectStore(c.magazyn);
        if (c.caly) { s.clear(); c.wartosci.forEach((v, i) => (s.keyPath === null ? s.put(v, c.klucze[i]) : s.put(v))); }
        else for (const x of c.stare.slice().reverse()) { if (x.v === undefined) s.delete(x.k); else if (s.keyPath === null) s.put(x.v, x.k); else s.put(x.v); }
      }
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  const usunBaze = (n) => new Promise((res) => { try { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch (e) { res(); } });

  // odczyt jednej bazy z kopii do pamięci (z kontrolą CRC), zanim cokolwiek zostanie zapisane
  async function przygotujBaze(w, b, postep) {
    const folder = b.folder || folderBazy(b.nazwa), dane = [];
    for (const m of b.magazyny) {
      if (m.pominiety) { dane.push({ magazyn: m.nazwa, rekordy: [], pominiety: true }); continue; }
      const f = folder + '/' + folderMagazynu(m.nazwa);
      let surowe;
      try { surowe = JSON.parse(dec.decode(await czytajWpis(w.plik, w.spis, f + '.json'))); } catch (e) { if (e.kod) throw e; throw blad('uszkodzona', 'Plik kopii jest uszkodzony (' + f + '.json). Wybierz inną kopię.'); }
      if (!Array.isArray(surowe) || surowe.length !== m.rekordy) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (' + f + '.json). Wybierz inną kopię.');
      const potrzebne = new Set(); for (const r of surowe) sciezki(r, []).forEach((p) => potrzebne.add(p));
      const pliki = new Map();
      for (const p of potrzebne) { pliki.set(p, (await czytajWpis(w.plik, w.spis, p)).buffer); postep(); }
      const rekordy = surowe.map((r) => { const o = { v: dekoduj(r.v, pliki) }; if ('k' in r) o.k = dekoduj(r.k, pliki); return o; });
      dane.push({ magazyn: m.nazwa, rekordy });
      await czekaj();
    }
    return dane;
  }

  let trwa = false;
  async function przywroc(w, opcje) {
    const o = opcje || {}, tryb = o.tryb === 'zastap' ? 'zastap' : 'scal', postepFn = o.postep || (() => {});
    if (!w || !w.manifest) throw blad('nie-kopia', 'Najpierw wybierz plik kopii.');
    if (trwa) throw blad('trwa', 'Przywracanie już trwa.');
    trwa = true;
    const zrobione = []; // [{nazwa, d, cofnij, utworzona}]
    let lsPrzed = null;
    const wszystkiePliki = Math.max(1, (w.manifest.razem && w.manifest.razem.pliki) || 0);
    let wczytane = 0;
    const krok = () => { wczytane++; postepFn(Math.min(0.9, wczytane / wszystkiePliki * 0.9)); };
    try {
      trwalosc(true).catch(() => {});
      const bazyKopii = w.manifest.bazy.slice();
      // „zastąp”: bazy Pracowni, których nie ma w kopii, też są czyszczone (z możliwością cofnięcia)
      if (tryb === 'zastap') {
        for (const n of await listaBaz()) if (!bazyKopii.some((b) => b.nazwa === n)) {
          const d = await otworzIstniejaca(n); if (!d) continue;
          const sch = schemat(d); d.close();
          bazyKopii.push({ nazwa: n, wersja: d.version, magazyny: sch.map((s) => Object.assign({}, s, { rekordy: 0, pliki: 0 })), tylkoCzyszczenie: true });
        }
      }
      const wynik = { tryb, bazy: {}, localStorage: {} };
      for (const b of bazyKopii) {
        const dane = b.tylkoCzyszczenie ? b.magazyny.map((m) => ({ magazyn: m.nazwa, rekordy: [] })) : await przygotujBaze(w, b, krok);
        const { d, utworzona } = await otworzDoPrzywrocenia(b);
        const wpis = { nazwa: b.nazwa, d, cofnij: [], utworzona };
        zrobione.push(wpis);
        let poprawka = null;
        if (b.nazwa === TECZKA && b.magazyny.some((m) => m.pominiety && m.nazwa === TECZKA_ORYGINALY)) {
          const x = dane.find((y) => y.magazyn === TECZKA_WPISY);
          poprawka = x ? x.rekordy.map((r) => r.v && r.v.id).filter((id) => id !== undefined) : [];
        }
        // tylko do testów: wymusza błąd zapisu w podanej bazie (rekord bez klucza), żeby sprawdzić cofanie
        if (o._awaria === b.nazwa && dane[0]) dane.push({ magazyn: dane[0].magazyn, rekordy: [{ v: { id: 'awaria', nr: 1, k: () => 0 }, k: 'awaria' }] });
        const z = await zapiszBaze(d, b.nazwa, dane, tryb, poprawka);
        wpis.cofnij = z.cofnij; wynik.bazy[b.nazwa] = z.statystyka;
      }
      // localStorage na końcu; zapamiętany stan pozwala cofnąć także jego
      lsPrzed = stanLS();
      const lsKopii = lsZKopii(w.ls);
      let dodano = 0, zastapiono = 0, pominieto = 0, usunieto = 0, scalono = 0;
      const zostaje = [], konflikty = [], uszkodzone = [];
      if (tryb === 'zastap') {
        // stan tego urządzenia (Pakiet, Diagnostyka, Nowości, kolor Pracowni) i wartości w złym formacie zostają z iPada
        const zostawic = (k) => strategia(k).rodzaj === 'urzadzenie' || ((k in lsKopii) && !poprawnyKsztalt(k, lsKopii[k]));
        for (const k of Object.keys(lsPrzed)) if (!(k in lsKopii) && !zostawic(k)) { localStorage.removeItem(k); usunieto++; }
        for (const k of Object.keys(lsKopii)) {
          if (zostawic(k)) { if (strategia(k).rodzaj !== 'urzadzenie') uszkodzone.push(k); pominieto++; continue; }
          if (k in lsPrzed) zastapiono++; else dodano++; localStorage.setItem(k, lsKopii[k]);
        }
      } else {
        const plan = planLS(lsKopii, lsPrzed, Date.parse(w.manifest.utworzono) || null, o.wezZKopii);
        for (const x of plan) {
          if (x.wartosc !== undefined) {
            localStorage.setItem(x.klucz, x.wartosc);
            if (x.wynik === 'dodano') dodano++; else if (x.wynik === 'scalono') scalono++; else zastapiono++;
          } else if (x.wynik !== 'bez-zmian') {
            pominieto++;
            (x.wynik === 'konflikt' ? konflikty : x.wynik === 'uszkodzony' ? uszkodzone : zostaje).push(x.klucz);
          }
        }
      }
      wynik.localStorage = { dodano, zastapiono, scalono, pominieto, usunieto, zostaje, konflikty, uszkodzone };
      // po udanym „zastąp” bez oryginałów: oryginały Teczki, do których nie prowadzi już żaden wpis, są sprzątane
      if (tryb === 'zastap' && w.manifest.bezOryginalowTeczki) await sprzatnijTeczke().catch(() => {});
      postepFn(1);
      try { if (window.BroadcastChannel) { const k = new BroadcastChannel(TECZKA); k.postMessage({ przywrocono: true }); k.close(); } } catch (e) {}
      return wynik;
    } catch (e) {
      // cofnięcie: localStorage, potem bazy w odwrotnej kolejności. Bazy założone przez przywracanie są usuwane.
      if (lsPrzed) {
        try { for (const k of kluczeLS()) if (!(k in lsPrzed)) localStorage.removeItem(k); for (const k of Object.keys(lsPrzed)) localStorage.setItem(k, lsPrzed[k]); } catch (_) {}
      }
      for (const z of zrobione.slice().reverse()) {
        try {
          if (z.utworzona) { z.d.close(); await usunBaze(z.nazwa); }
          else if (z.cofnij.length) await cofnijBaze(z.d, z.cofnij);
        } catch (e2) { try { console.warn('Kopia: nie udało się cofnąć ' + z.nazwa, e2); } catch (_) {} }
      }
      if (!e.kod) {
        const brakMiejsca = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
        throw Object.assign(blad(brakMiejsca ? 'miejsce' : 'zapis', brakMiejsca
          ? 'Za mało miejsca na iPadzie, nic nie zostało zmienione. Zwolnij miejsce albo wybierz „Scal”.'
          : 'Nie udało się przywrócić kopii, nic nie zostało zmienione. Spróbuj jeszcze raz.'), { przyczyna: e });
      }
      throw e;
    } finally {
      for (const z of zrobione) { try { z.d.close(); } catch (e) {} }
      trwa = false;
    }
  }
  async function sprzatnijTeczke() {
    const d = await otworzIstniejaca(TECZKA); if (!d) return;
    try {
      if (!d.objectStoreNames.contains(TECZKA_WPISY) || !d.objectStoreNames.contains(TECZKA_ORYGINALY)) return;
      await new Promise((res, rej) => {
        const t = d.transaction([TECZKA_WPISY, TECZKA_ORYGINALY], 'readwrite'), wp = t.objectStore(TECZKA_WPISY), pl = t.objectStore(TECZKA_ORYGINALY);
        const a = wp.getAllKeys();
        a.onsuccess = () => { const jest = new Set(a.result), b = pl.getAllKeys(); b.onsuccess = () => { for (const k of b.result) if (!jest.has(k)) pl.delete(k); }; };
        t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    } finally { d.close(); }
  }

  /* ---------------- ostatnia kopia, przypomnienie, miejsce ---------------- */
  function ostatnia() { try { const v = JSON.parse(localStorage.getItem(LS_OSTATNIA)); return v && v.kiedy ? v : null; } catch (e) { return null; } }
  const dniOd = (t) => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); };
  function kiedyTekst(t) { const n = dniOd(t); return n <= 0 ? 'dziś' : n === 1 ? 'wczoraj' : n + ' dni temu'; }
  function zmiany() { try { const n = parseInt(localStorage.getItem(LS_ZMIANY), 10); return n > 0 ? n : 0; } catch (e) { return 0; } }
  function przypomnienie(el, opcje) {
    if (!el) return false;
    const adres = (opcje && opcje.adres) || 'kopia.html';
    let tekst = null;
    const o = ostatnia();
    if (o) {
      const n = zmiany();
      if (dniOd(o.kiedy) > DNI_PRZYPOMNIENIA) tekst = 'Ostatnia kopia: ' + kiedyTekst(o.kiedy) + '. ';
      else if (n >= PROG_ZMIAN) tekst = 'Od ostatniej kopii wysłano ' + n + ' ' + odm(n, 'plik', 'pliki', 'plików') + '. ';
    } else {
      let pierwsze = 0;
      try { pierwsze = +localStorage.getItem(LS_PIERWSZE) || 0; if (!pierwsze) { pierwsze = Date.now(); localStorage.setItem(LS_PIERWSZE, String(pierwsze)); } } catch (e) {}
      if (pierwsze && dniOd(pierwsze) > DNI_PRZYPOMNIENIA && kluczeLS().some((k) => strategia(k).rodzaj !== 'urzadzenie')) tekst = 'Nie masz jeszcze kopii zapasowej. ';
    }
    el.textContent = '';
    if (!tekst) { el.hidden = true; return false; }
    el.append(tekst);
    const a = document.createElement('a'); a.href = adres; a.textContent = 'Zrób kopię';
    el.append(a);
    el.hidden = false;
    return true;
  }
  async function trwalosc(prosic) {
    const s = navigator.storage;
    if (!s || !s.persisted) return { wspierane: false, trwala: false };
    let trwala = false;
    try { trwala = await s.persisted(); if (!trwala && prosic && s.persist) trwala = await s.persist(); } catch (e) {}
    return { wspierane: true, trwala: !!trwala };
  }
  async function miejsce() {
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); return { zajete: e.usage || 0, przydzial: e.quota || 0 }; } } catch (e) {}
    return null;
  }
  // Ostrzeżenie na starcie, gdy Pracowni kończy się miejsce: zajęte co najmniej 80% przydziału albo wolne mniej niż 300 MB.
  // Nadpisuje zdanie z przypomnienie() (miejsce jest pilniejsze). Bez danych o miejscu nie rusza el.
  const PROG_MIEJSCA = 0.8, MIN_WOLNE = 300 * 1024 * 1024;
  async function przypomnienieMiejsca(el, opcje) {
    if (!el) return false;
    const m = await miejsce();
    if (!m || !(m.przydzial > 0)) return false;
    if (!(m.zajete / m.przydzial >= PROG_MIEJSCA || m.przydzial - m.zajete < MIN_WOLNE)) return false;
    const a = document.createElement('a'); a.href = (opcje && opcje.adres) || 'kopia.html'; a.textContent = 'Zrób kopię';
    el.textContent = '';
    el.append('Na iPadzie kończy się miejsce dla Pracowni. ', a, ' Potem usuń stare pliki w Teczce.');
    el.hidden = false;
    return true;
  }

  window.Kopia = {
    FORMAT, WERSJA, PROG_ZMIAN, przeglad, zrob, wyslij, wczytaj, przywroc, ostatnia, przypomnienie, przypomnienieMiejsca, trwalosc, miejsce, kiedyTekst,
    czyKluczAplikacji, narzedzieKlucza, nazwaBazy, opisMagazynu, odm, zapamietaj, planScalania, WERSJE_BAZ,
    _wew: { koduj, dekoduj, czytajSpis, crc32: (b) => crcKoniec(crc32(b)), listaBaz, decyzjaKlucza, strategia },
  };
})();
