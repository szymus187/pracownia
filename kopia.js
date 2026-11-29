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
//   przywroc(wczytana, {tryb:'scal'|'zastap', postep})
//                                  → Promise<{tryb, bazy, localStorage}>. Przy błędzie wszystko wraca do stanu sprzed
//                                    przywracania i leci Error (z .kod)
//   ostatnia()                     → {kiedy, rozmiar, nazwa, bezOryginalow} | null
//   przypomnienie(el)              → bool. Wpisuje w el „Ostatnia kopia: 9 dni temu — zrób kopię”, gdy kopia ma ponad 7 dni
//                                    (albo nie było jej, a Pracownia jest używana od ponad 7 dni). W innym razie el.hidden = true.
//   trwalosc(prosic)               → Promise<{wspierane, trwala}> navigator.storage.persisted()/persist()
//   miejsce()                      → Promise<{zajete, przydzial} | null> navigator.storage.estimate()
(function () {
  'use strict';
  const FORMAT = 'pracownia-kopia', WERSJA = 1;
  const LS_OSTATNIA = 'pracownia-kopia-ostatnia', LS_PIERWSZE = 'pracownia-kopia-pierwsze';
  const DNI_PRZYPOMNIENIA = 7;
  const TECZKA = 'pracownia-teczka', TECZKA_ORYGINALY = 'pliki', TECZKA_WPISY = 'wpisy';

  // Klucze localStorage tej aplikacji (stan z 28.11.2026, opis: pracownia-plany/kopia-integracja.md).
  // Nowe narzędzia piszą pod „pracownia-…”, wtedy kopia obejmie je sama.
  const PRZEDROSTKI = ['pracownia-', 'nzp.', 'przeliczniki-', 'generator-sylwetki-', 'rysunek-techniczny-', 'wzory-'];
  const KLUCZE_DOKLADNE = ['wzory'];
  const czyKluczAplikacji = (k) => !/^pracownia-kopia-/.test(k) && (KLUCZE_DOKLADNE.includes(k) || PRZEDROSTKI.some((p) => k.startsWith(p)));
  // Bazy tej aplikacji. indexedDB.databases() znajdzie też nowe „pracownia-…”; ta lista to zapas dla przeglądarek bez databases().
  const BAZY_ZNANE = ['pracownia-teczka', 'pracownia-moodboard', 'pracownia-kolekcja', 'pracownia-portfolio'];
  const czyBazaAplikacji = (n) => typeof n === 'string' && n.startsWith('pracownia-');

  /* ---------------- nazwy do wyświetlenia ---------------- */
  const NAZWY_BAZ = {
    'pracownia-teczka': ['Teczka', { wpisy: ['plik', 'pliki', 'plików'], pliki: ['oryginał', 'oryginały', 'oryginałów'] }],
    'pracownia-moodboard': ['Moodboard', { tablice: ['tablica', 'tablice', 'tablic'], obrazy: ['obraz', 'obrazy', 'obrazów'] }],
    'pracownia-kolekcja': ['Plan kolekcji', { kolekcje: ['kolekcja', 'kolekcje', 'kolekcji'], obrazy: ['szkic', 'szkice', 'szkiców'] }],
    'pracownia-portfolio': ['Portfolio', { portfolia: ['portfolio', 'portfolia', 'portfoliów'], obrazy: ['obraz', 'obrazy', 'obrazów'], miniatury: ['miniatura', 'miniatury', 'miniatur'] }],
  };
  const NAZWY_KLUCZY = [
    [/^pracownia-(formy|zuzycie)/, 'Formy'], [/^generator-sylwetki-/, 'Generator sylwetki'], [/^wzory/, 'Generator wzorów'],
    [/^pracownia-gry/, 'Gry'], [/^pracownia-ilustracja/, 'Ilustracja modowa'], [/^pracownia-kolekcja/, 'Plan kolekcji'],
    [/^pracownia-kolory/, 'Harmonie kolorów'], [/^pracownia-marka/, 'Metki i hangtagi'], [/^pracownia-moodboard/, 'Moodboard'],
    [/^nzp\./, 'Narzędzia projektantki'], [/^pracownia-plan30/, 'Plan na 30 dni'], [/^pracownia-pomiary/, 'Wymiary'],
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
    const zObiektu = (o) => { const r = {}; for (const k of Object.keys(o)) r[k] = dekoduj(o[k], pliki); return r; };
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
      if (!czyBazaAplikacji(b.nazwa) || !Array.isArray(b.magazyny) || !(b.wersja >= 1)) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (spis baz). Wybierz inną kopię.');
      for (const m of b.magazyny) {
        if (m.pominiety) continue;
        const f = (b.folder || folderBazy(b.nazwa)) + '/' + folderMagazynu(m.nazwa);
        if (!spis.has(f + '.json')) throw blad('uszkodzona', 'W kopii brakuje pliku ' + f + '.json. Wybierz inną kopię.');
        for (let i = 1; i <= (m.pliki || 0); i++) if (!spis.has(f + '/' + String(i).padStart(6, '0') + '.bin')) throw blad('uszkodzona', 'W kopii brakuje części danych (' + f + '). Wybierz inną kopię.');
      }
    }
    const ls = JSON.parse(dec.decode(await czytajWpis(plik, spis, 'localStorage.json')));
    if (!ls || typeof ls !== 'object' || Array.isArray(ls)) throw blad('uszkodzona', 'Plik kopii jest uszkodzony (localStorage.json). Wybierz inną kopię.');
    return { plik, spis, manifest, ls, podglad: await podglad(manifest, ls) };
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
  // „scal”: wpis z kopii wygrywa, gdy go nie ma albo jest nowszy (pole czasu); bez pól czasu zostaje to, co jest na iPadzie
  const kopiaWygrywa = (zKopii, obecny) => obecny === undefined || (znacznik(zKopii) != null && znacznik(obecny) != null && znacznik(zKopii) > znacznik(obecny));

  // otwiera (albo zakłada) bazę do przywracania. Brakujące magazyny i indeksy zakłada w tej samej wersji, którą znają
  // narzędzia; nigdy nie podbija wersji ponad tę z kopii, bo narzędzia otwierają bazy z numerem wersji na sztywno.
  // Pusta baza bez magazynów (np. założona przez przypadkowe open() bez wersji) jest usuwana i zakładana od nowa.
  async function otworzDoPrzywrocenia(b) {
    const x = await otworzDoPrzywroceniaRaz(b);
    if (x.d.objectStoreNames.length === 0 && b.magazyny.length) {
      x.d.close(); await usunBaze(b.nazwa);
      const y = await otworzDoPrzywroceniaRaz(b); y.utworzona = true; return y;
    }
    return x;
  }
  function otworzDoPrzywroceniaRaz(b) {
    return new Promise((res, rej) => {
      let utworzona = false, r;
      try { r = indexedDB.open(b.nazwa, b.wersja); } catch (e) { return rej(e); }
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
      const lsKopii = {}; for (const k of Object.keys(w.ls)) if (czyKluczAplikacji(k) && typeof w.ls[k] === 'string') lsKopii[k] = w.ls[k];
      let dodano = 0, zastapiono = 0, pominieto = 0, usunieto = 0;
      if (tryb === 'zastap') {
        for (const k of Object.keys(lsPrzed)) if (!(k in lsKopii)) { localStorage.removeItem(k); usunieto++; }
        for (const k of Object.keys(lsKopii)) { if (k in lsPrzed) zastapiono++; else dodano++; localStorage.setItem(k, lsKopii[k]); }
      } else {
        const czas = (s) => { try { return znacznik(JSON.parse(s)); } catch (e) { return null; } };
        for (const k of Object.keys(lsKopii)) {
          if (!(k in lsPrzed)) { localStorage.setItem(k, lsKopii[k]); dodano++; }
          else if (lsPrzed[k] !== lsKopii[k] && czas(lsKopii[k]) != null && czas(lsPrzed[k]) != null && czas(lsKopii[k]) > czas(lsPrzed[k])) { localStorage.setItem(k, lsKopii[k]); zastapiono++; }
          else pominieto++;
        }
      }
      wynik.localStorage = { dodano, zastapiono, pominieto, usunieto };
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
  function przypomnienie(el, opcje) {
    if (!el) return false;
    const adres = (opcje && opcje.adres) || 'kopia.html';
    let tekst = null;
    const o = ostatnia();
    if (o) { if (dniOd(o.kiedy) > DNI_PRZYPOMNIENIA) tekst = 'Ostatnia kopia: ' + kiedyTekst(o.kiedy) + ' — '; }
    else {
      let pierwsze = 0;
      try { pierwsze = +localStorage.getItem(LS_PIERWSZE) || 0; if (!pierwsze) { pierwsze = Date.now(); localStorage.setItem(LS_PIERWSZE, String(pierwsze)); } } catch (e) {}
      if (pierwsze && dniOd(pierwsze) > DNI_PRZYPOMNIENIA && kluczeLS().length) tekst = 'Nie masz jeszcze kopii zapasowej — ';
    }
    el.textContent = '';
    if (!tekst) { el.hidden = true; return false; }
    el.append(tekst);
    const a = document.createElement('a'); a.href = adres; a.textContent = 'zrób kopię';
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

  window.Kopia = {
    FORMAT, WERSJA, przeglad, zrob, wyslij, wczytaj, przywroc, ostatnia, przypomnienie, trwalosc, miejsce, kiedyTekst,
    czyKluczAplikacji, narzedzieKlucza, nazwaBazy, opisMagazynu, odm, zapamietaj,
    _wew: { koduj, dekoduj, czytajSpis, crc32: (b) => crcKoniec(crc32(b)), listaBaz },
  };
})();
