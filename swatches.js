/* =====================================================================
   Pracownia — zapis palet do aplikacji: Procreate (.swatches) i Affinity/Adobe (.ase; Procreate .ase NIE importuje, sprawdzone na iPadzie)
   Wspólny plik, czyste funkcje bez DOM (działa też w Node do testów).
   Użycie:
     <script src="swatches.js"></script>
     Swatches.swatchesBlob('Jesień', ['#E8B4BC', '#6D0F25'])   → Blob application/zip
     Swatches.aseBlob([{hex:'#E8B4BC', nazwa:'#E8B4BC pudrowy róż'}]) → Blob
     Niżej: crc32, zipStore, zipBlob (jedyna pisarka ZIP: Teczka, Kopia), hexNaHsb, swatchesJson, swatchesBajty, aseBajty.
     Czytanie ZIP (np. .procreate, .brushset): spis = await Swatches.zipSpis(blob) → Map(nazwa → wpis),
       bajty = await Swatches.zipWpis(blob, spis, nazwa) → Uint8Array (STORE albo deflate, CRC sprawdzane).
       Czyta tylko potrzebne kawałki pliku (Blob.slice), bez ZIP64.
   Format .swatches (sprawdzony importem w Procreate na iPadzie):
     zip z jednym plikiem Swatches.json =
     [{"name": "…", "swatches": [{hue, saturation, brightness, alpha:1, colorSpace:0} | null — dokładnie 30]}]
     HSB w zakresie 0–1. Nazwy kolorów format nie przewiduje.
   Zip: metoda STORE (bez kompresji), CRC-32 (wielomian 0xEDB88320), stała data DOS.
   ===================================================================== */
(function (g) {
  'use strict';

  const SLOTY = 30;           // tyle pól ma paleta w Procreate
  const enc = new TextEncoder();

  /* ---------- CRC-32 ---------- */
  const CRC_T = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  const zlacz = czesci => {
    const n = czesci.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let p = 0;
    czesci.forEach(x => { o.set(x, p); p += x.length; }); return o;
  };

  /* ---------- ZIP, metoda STORE: jedyna pisarka ZIP w Pracowni ----------
     Bez kompresji, bez komentarzy, bez pól extra i bez ścieżek spoza podanych nazw.
     zipStore(pliki) → Uint8Array: małe pliki w pamięci (.swatches, .brush, .brushset), stała data, plik powtarzalny.
     zipBlob(pliki, opcje) → Promise<Blob>: duże archiwa (Teczka, Kopia); części zostają Blobami, więc oryginały
       nie są kopiowane do jednej wielkiej tablicy. */
  const DOS_CZAS = (12 << 11);                          // 12:00:00 — stała, plik jest powtarzalny
  const DOS_DATA = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01
  const FLAGA_UTF8 = 0x0800;
  const LIMIT_ZIP = 0xFFFFFFF0;                         // ZIP bez ZIP64: przesunięcia 32-bitowe
  // data DOS z czasu lokalnego (ms); lata przed 1980 dostają 1980
  function dosCzas(t) {
    const d = new Date(t);
    return { czas: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  const flagaNazwy = (nazwa, utf8) => (utf8 === 'zawsze' || /[^\x20-\x7e]/.test(nazwa)) ? FLAGA_UTF8 : 0;
  // nagłówek lokalny (30 B) i wpis spisu (46 B) jednego pliku STORE
  function naglowki(n, crc, len, off, czas, data, flagi) {
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);  // PK\3\4
    lh.setUint16(4, 20, true);          // wersja potrzebna do rozpakowania
    lh.setUint16(6, flagi, true);       // flagi (tylko UTF-8)
    lh.setUint16(8, 0, true);           // metoda 0 = STORE
    lh.setUint16(10, czas, true); lh.setUint16(12, data, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true);
    lh.setUint16(26, n.length, true); lh.setUint16(28, 0, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);  // PK\1\2
    ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, flagi, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, czas, true); ch.setUint16(14, data, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, len, true); ch.setUint32(24, len, true);
    ch.setUint16(28, n.length, true); // dalej: extra 0, komentarz 0, dysk 0, atrybuty wewn. 0, zewn. 0
    ch.setUint32(42, off, true);
    return [new Uint8Array(lh.buffer), new Uint8Array(ch.buffer)];
  }
  function koniecSpisu(ile, rozmiarCD, offsetCD) {
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);   // PK\5\6, bez komentarza
    e.setUint16(8, ile, true); e.setUint16(10, ile, true);
    e.setUint32(12, rozmiarCD, true); e.setUint32(16, offsetCD, true);
    return new Uint8Array(e.buffer);
  }

  // pliki: [{nazwa:'Swatches.json', dane:Uint8Array}] → Uint8Array (cały plik .zip); flaga UTF-8 tylko gdy nazwa nie jest ASCII
  function zipStore(pliki) {
    const lokalne = [], centralne = []; let off = 0;
    for (const p of pliki) {
      const n = enc.encode(p.nazwa), dane = p.dane, len = dane.length;
      const [lh, ch] = naglowki(n, crc32(dane), len, off, DOS_CZAS, DOS_DATA, flagaNazwy(p.nazwa));
      lokalne.push(lh, n, dane);
      centralne.push(ch, n);
      off += 30 + n.length + len;
    }
    const cd = zlacz(centralne);
    return zlacz([...lokalne, cd, koniecSpisu(pliki.length, cd.length, off)]);
  }

  /* pliki: [{nazwa, dane: Uint8Array|Blob, crc?, rozmiar?, kiedy?}] → Promise<Blob application/zip>
     crc podany (już policzony): plik nie jest czytany drugi raz. Bez crc: Blob jest czytany, CRC liczone,
       potem krótka przerwa (setTimeout 0), żeby strona nie zamarła.
     opcje: {kiedy: ms dla wszystkich plików (inaczej p.kiedy, a bez obu stała data), utf8: 'zawsze' (flaga UTF-8
       przy każdej nazwie, jak Teczka i Kopia od początku) albo domyślnie tylko przy nazwach spoza ASCII,
       postep(0–1) po każdym pliku}.
     Ponad 4 GB albo ponad 65535 plików: błąd z kod 'za-duza' i powod 'rozmiar' | 'pliki'. */
  async function zipBlob(pliki, opcje) {
    const o = opcje || {}, czesci = [], centralne = []; let off = 0;
    for (let i = 0; i < pliki.length; i++) {
      const p = pliki[i], n = enc.encode(p.nazwa);
      let crc = p.crc, len = p.rozmiar;
      if (crc === undefined) {
        const u = p.dane instanceof Uint8Array ? p.dane : new Uint8Array(await p.dane.arrayBuffer());
        crc = crc32(u); len = u.length;
        await new Promise((r) => setTimeout(r, 0));
      }
      if (len === undefined) len = p.dane instanceof Uint8Array ? p.dane.length : p.dane.size;
      const kiedy = o.kiedy !== undefined ? o.kiedy : p.kiedy;
      const { czas, data } = kiedy !== undefined ? dosCzas(kiedy) : { czas: DOS_CZAS, data: DOS_DATA };
      const [lh, ch] = naglowki(n, crc, len, off, czas, data, flagaNazwy(p.nazwa, o.utf8));
      czesci.push(lh, n, p.dane);
      centralne.push(ch, n);
      off += 30 + n.length + len;
      if (off > LIMIT_ZIP) throw Object.assign(new Error('ZIP ma ponad 4 GB.'), { kod: 'za-duza', powod: 'rozmiar' });
      if (o.postep) o.postep((i + 1) / pliki.length);
    }
    if (pliki.length > 0xFFFF) throw Object.assign(new Error('Za dużo plików w jednym ZIP.'), { kod: 'za-duza', powod: 'pliki' });
    const rozmiarCD = centralne.reduce((a, x) => a + x.length, 0);
    return new Blob([...czesci, ...centralne, koniecSpisu(pliki.length, rozmiarCD, off)], { type: 'application/zip' });
  }

  /* ---------- kolor ---------- */
  function hexNaRgb(hex) {
    let h = String(hex).trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  // HEX → HSB (0–1): brightness = max, saturation = (max-min)/max, hue jak w HSL / 360
  function hexNaHsb(hex) {
    const c = hexNaRgb(hex); if (!c) return null;
    const [r, gr, b] = c, mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), d = mx - mn;
    let h = 0;
    if (d) {
      if (mx === r) h = ((gr - b) / d) % 6; else if (mx === gr) h = (b - r) / d + 2; else h = (r - gr) / d + 4;
      h /= 6; if (h < 0) h += 1;
    }
    return { hue: h, saturation: mx ? d / mx : 0, brightness: mx };
  }

  /* ---------- Procreate .swatches ---------- */
  // Procreate przyjmuje 30 kolorów w palecie. Ucięcie nie może być ciche: uwagaLimitu daje tekst toastu
  // („Paleta ma 34 kolory, Procreate przyjmie pierwsze 30. Wszystkie są w palecie Affinity.”) albo '' gdy mieści się w 30.
  // Strony dopisują go do toastu po wysyłce (toast przed arkuszem udostępniania by zniknął).
  function liczbaKolorow(hexy) { return (hexy || []).filter(h => hexNaRgb(h)).length; }
  function odmiana(n) { return n === 1 ? 'kolor' : (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) ? 'kolory' : 'kolorów'; }
  function uwagaLimitu(hexy) {
    const n = liczbaKolorow(hexy);
    return n > SLOTY ? 'Paleta ma ' + n + ' ' + odmiana(n) + ', Procreate przyjmie pierwsze ' + SLOTY + '. Wszystkie są w palecie Affinity.' : '';
  }
  function swatchesJson(nazwa, hexy) {
    const sw = hexy.map(hexNaHsb).filter(Boolean).slice(0, SLOTY)
      .map(c => ({ hue: c.hue, saturation: c.saturation, brightness: c.brightness, alpha: 1, colorSpace: 0 }));
    while (sw.length < SLOTY) sw.push(null);
    return JSON.stringify([{ name: String(nazwa || 'Paleta'), swatches: sw }]);
  }
  const swatchesBajty = (nazwa, hexy) => zipStore([{ nazwa: 'Swatches.json', dane: enc.encode(swatchesJson(nazwa, hexy)) }]);
  const swatchesBlob = (nazwa, hexy) => new Blob([swatchesBajty(nazwa, hexy)], { type: 'application/zip' });

  /* ---------- Adobe Swatch Exchange .ase (big-endian) ----------
     kolory: [{hex, nazwa}] — nazwa trafia do próbki (np. „#E8B4BC pudrowy róż”) */
  function aseBajty(kolory) {
    const czesci = [];
    const napis = s => { // uint16 liczba znaków + 1, UTF-16BE, zero końcowe
      const v = new DataView(new ArrayBuffer(2 + (s.length + 1) * 2));
      v.setUint16(0, s.length + 1);
      for (let i = 0; i < s.length; i++) v.setUint16(2 + i * 2, s.charCodeAt(i));
      return new Uint8Array(v.buffer);
    };
    let bloki = 0;
    kolory.forEach(k => {
      const rgb = hexNaRgb(k.hex); if (!rgb) return;
      const f = new DataView(new ArrayBuffer(18));
      f.setUint8(0, 0x52); f.setUint8(1, 0x47); f.setUint8(2, 0x42); f.setUint8(3, 0x20); // "RGB "
      f.setFloat32(4, rgb[0]); f.setFloat32(8, rgb[1]); f.setFloat32(12, rgb[2]);
      f.setUint16(16, 2);                                     // 2 = kolor zwykły (normal)
      const tresc = zlacz([napis(String(k.nazwa || k.hex)), new Uint8Array(f.buffer)]);
      const h = new DataView(new ArrayBuffer(6)); h.setUint16(0, 0x0001); h.setUint32(2, tresc.length);
      czesci.push(new Uint8Array(h.buffer), tresc); bloki++;
    });
    const nag = new DataView(new ArrayBuffer(12));
    nag.setUint32(0, 0x41534546);  // "ASEF"
    nag.setUint16(4, 1); nag.setUint16(6, 0); nag.setUint32(8, bloki);
    return zlacz([new Uint8Array(nag.buffer), ...czesci]);
  }
  const aseBlob = kolory => new Blob([aseBajty(kolory)], { type: 'application/octet-stream' });

  /* ---------- czytanie ZIP ----------
     Błędy mają pole kod: 'nie-zip' (to nie ZIP), 'uszkodzony' (ucięty, zły CRC, nieznana metoda). */
  const blad = (kod, tekst) => Object.assign(new Error(tekst), { kod });
  const bajtyZ = async (plik, od, ile) => new Uint8Array(await plik.slice(od, od + ile).arrayBuffer());
  async function zipSpis(plik) {
    if (plik.size < 22) throw blad('nie-zip', 'To nie jest plik ZIP.');
    const od = Math.max(0, plik.size - 22 - 65535), ogon = await bajtyZ(plik, od, plik.size - od);
    let p = -1;
    for (let i = ogon.length - 22; i >= 0; i--) if (ogon[i] === 0x50 && ogon[i + 1] === 0x4b && ogon[i + 2] === 5 && ogon[i + 3] === 6) { p = i; break; }
    if (p < 0) throw blad('nie-zip', 'To nie jest plik ZIP albo plik jest ucięty.');
    const e = new DataView(ogon.buffer, ogon.byteOffset + p, 22);
    const ile = e.getUint16(10, true), rozmiarCD = e.getUint32(12, true), offsetCD = e.getUint32(16, true);
    if (offsetCD + rozmiarCD > plik.size) throw blad('uszkodzony', 'Plik jest ucięty.');
    const cd = await bajtyZ(plik, offsetCD, rozmiarCD), v = new DataView(cd.buffer, cd.byteOffset, cd.length), dec = new TextDecoder();
    const spis = new Map();
    let q = 0;
    for (let i = 0; i < ile; i++) {
      if (q + 46 > cd.length || v.getUint32(q, true) !== 0x02014b50) throw blad('uszkodzony', 'Spis plików w ZIP jest uszkodzony.');
      const ln = v.getUint16(q + 28, true), le = v.getUint16(q + 30, true), lk = v.getUint16(q + 32, true);
      spis.set(dec.decode(cd.subarray(q + 46, q + 46 + ln)), {
        metoda: v.getUint16(q + 10, true), crc: v.getUint32(q + 16, true), spakowany: v.getUint32(q + 20, true),
        rozmiar: v.getUint32(q + 24, true), offset: v.getUint32(q + 42, true) });
      q += 46 + ln + le + lk;
    }
    return spis;
  }
  async function zipWpis(plik, spis, nazwa) {
    const w = spis.get(nazwa);
    if (!w) throw blad('uszkodzony', 'W pliku brakuje ' + nazwa + '.');
    const lh = await bajtyZ(plik, w.offset, 30), v = new DataView(lh.buffer);
    if (lh.length < 30 || v.getUint32(0, true) !== 0x04034b50) throw blad('uszkodzony', 'Plik ZIP jest uszkodzony.');
    const start = w.offset + 30 + v.getUint16(26, true) + v.getUint16(28, true);
    let dane = await bajtyZ(plik, start, w.spakowany);
    if (dane.length !== w.spakowany) throw blad('uszkodzony', 'Plik jest ucięty.');
    if (w.metoda === 8) {
      if (typeof DecompressionStream === 'undefined') throw blad('uszkodzony', 'Ta przeglądarka nie rozpakuje tego pliku. Zaktualizuj iPadOS.');
      const s = new Blob([dane]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      dane = new Uint8Array(await new Response(s).arrayBuffer());
    } else if (w.metoda !== 0) throw blad('uszkodzony', 'Plik jest spakowany nieznaną metodą (' + w.metoda + ').');
    if (dane.length !== w.rozmiar || crc32(dane) !== w.crc) throw blad('uszkodzony', 'Plik jest uszkodzony (' + nazwa + ').');
    return dane;
  }

  g.Swatches = { zipSpis, zipWpis, SLOTY, uwagaLimitu, crc32, zipStore, zipBlob, dosCzas, hexNaRgb, hexNaHsb, swatchesJson, swatchesBajty, swatchesBlob, aseBajty, aseBlob };
})(typeof window !== 'undefined' ? window : globalThis);
