/* =====================================================================
   Pracownia — zapis palet do aplikacji: Procreate (.swatches) i Affinity/Adobe (.ase; Procreate .ase NIE importuje, sprawdzone na iPadzie)
   Wspólny plik, czyste funkcje bez DOM (działa też w Node do testów).
   Użycie:
     <script src="swatches.js"></script>
     Swatches.swatchesBlob('Jesień', ['#E8B4BC', '#6D0F25'])   → Blob application/zip
     Swatches.aseBlob([{hex:'#E8B4BC', nazwa:'#E8B4BC pudrowy róż'}]) → Blob
     Niżej: crc32, zipStore, hexNaHsb, swatchesJson, swatchesBajty, aseBajty.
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

  /* ---------- ZIP, metoda STORE ----------
     pliki: [{nazwa:'Swatches.json', dane:Uint8Array}] → Uint8Array (cały plik .zip) */
  const DOS_CZAS = (12 << 11);                          // 12:00:00 — stała, plik jest powtarzalny
  const DOS_DATA = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01
  function zipStore(pliki) {
    const lokalne = [], centralne = []; let off = 0;
    for (const p of pliki) {
      const n = enc.encode(p.nazwa), dane = p.dane, crc = crc32(dane), len = dane.length;
      const utf8 = /[^\x20-\x7e]/.test(p.nazwa) ? 0x0800 : 0;   // flaga UTF-8 tylko gdy nazwa nie jest ASCII
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);  // PK\3\4
      lh.setUint16(4, 20, true);          // wersja potrzebna do rozpakowania
      lh.setUint16(6, utf8, true);        // flagi
      lh.setUint16(8, 0, true);           // metoda 0 = STORE
      lh.setUint16(10, DOS_CZAS, true); lh.setUint16(12, DOS_DATA, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true);
      lh.setUint16(26, n.length, true); lh.setUint16(28, 0, true);
      lokalne.push(new Uint8Array(lh.buffer), n, dane);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);  // PK\1\2
      ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, utf8, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, DOS_CZAS, true); ch.setUint16(14, DOS_DATA, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, len, true); ch.setUint32(24, len, true);
      ch.setUint16(28, n.length, true); // dalej: extra 0, komentarz 0, dysk 0, atrybuty wewn. 0, zewn. 0
      ch.setUint32(42, off, true);
      centralne.push(new Uint8Array(ch.buffer), n);
      off += 30 + n.length + len;
    }
    const cd = zlacz(centralne);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);   // PK\5\6
    e.setUint16(8, pliki.length, true); e.setUint16(10, pliki.length, true);
    e.setUint32(12, cd.length, true); e.setUint32(16, off, true);
    return zlacz([...lokalne, cd, new Uint8Array(e.buffer)]);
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
  // („Paleta ma 34 kolory, Procreate przyjmie pierwsze 30. Wszystkie są w palecie do Affinity.”) albo '' gdy mieści się w 30.
  // Strony dopisują go do toastu po wysyłce (toast przed arkuszem udostępniania by zniknął).
  function liczbaKolorow(hexy) { return (hexy || []).filter(h => hexNaRgb(h)).length; }
  function odmiana(n) { return n === 1 ? 'kolor' : (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) ? 'kolory' : 'kolorów'; }
  function uwagaLimitu(hexy) {
    const n = liczbaKolorow(hexy);
    return n > SLOTY ? 'Paleta ma ' + n + ' ' + odmiana(n) + ', Procreate przyjmie pierwsze ' + SLOTY + '. Wszystkie są w palecie do Affinity.' : '';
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

  g.Swatches = { SLOTY, uwagaLimitu, crc32, zipStore, hexNaRgb, hexNaHsb, swatchesJson, swatchesBajty, swatchesBlob, aseBajty, aseBlob };
})(typeof window !== 'undefined' ? window : globalThis);
