/* =====================================================================
   PSD z warstwami, zapisywany w przeglądarce (bez internetu).
   Ten sam układ pliku co sprawdzony zapis w Pythonie (szablony do Procreate):
   RGB 8 bit, warstwy pikselowe RGBA, kompresja RLE (PackBits) wszędzie,
   BEZ masek warstw (Procreate źle czytał pliki z maskami), nazwy warstw
   w Unicode (blok „luni”), obraz scalony na końcu.

   Użycie:
     const blob = PSD.zapisz({
       width: 2480, height: 3508,
       warstwy: [                                  // od dołu do góry
         { nazwa: 'Papier', kolor: '#ffffff' },      // jednolity kolor (bez płótna w pamięci)
         { nazwa: 'Siatka', canvas: cv, krycie: 150 },
         { nazwa: 'Sylwetka', imageData: d, krycie: 102, ukryta: false },
         { nazwa: 'Ubranie' }                        // pusta, przezroczysta warstwa
       ]
     });  // → Blob 'image/vnd.adobe.photoshop'
   Warstwa: canvas | imageData (albo „obraz”: canvas lub ImageData) | kolor | nic (pusta).
   krycie 0–255 (domyślnie 255), ukryta: true chowa warstwę (i nie trafia do obrazu scalonego),
   x, y: przesunięcie warstwy (domyślnie 0, 0).
   zablokowana: true dopisuje blok „lspf” (Photoshop: zablokuj wszystko). Procreate według swojej instrukcji zachowuje
     z PSD zablokowane warstwy, grupy i tryby mieszania (sprawdzone na iPadzie: do potwierdzenia).
   tryb: tryb mieszania warstwy: 'normalny' (domyślny), 'pomnoz' (cienie), 'ekran', 'nakladka', 'jasniejszy', 'ciemniejszy'.
   Grupa: { grupa: 'Ubranie', warstwy: [ … od dołu do góry … ], zamknieta?: true, ukryta?: true, krycie? }.
     W pliku: znacznik końca grupy („lsct” 3), warstwy grupy, nagłówek grupy („lsct” 1 albo 2, tryb „przepuść”).
     Grupy mogą się zagnieżdżać; w obrazie scalonym liczy się tylko ukrycie całej grupy.
   dpi (opcja pliku, domyślnie 300): zasób obrazu 0x03ED (ResolutionInfo), poziomo i pionowo, w pikselach na cal.
     Photoshop i psd-tools czytają go na pewno; Procreate: do sprawdzenia na iPadzie (dpi: 0 pomija zasób).
   ===================================================================== */
(function (g) {
  'use strict';

  // PackBits jednego wiersza kanału: src[start + i*krok], i = 0..n-1 → out od pozycji o. Zwraca nową pozycję.
  function packbits(src, start, krok, n, out, o) {
    let i = 0;
    while (i < n) {
      // długość serii takich samych bajtów od i
      const v = src[start + i * krok];
      let r = 1;
      while (i + r < n && r < 128 && src[start + (i + r) * krok] === v) r++;
      if (r >= 3) {
        out[o++] = (257 - r) & 0xFF; out[o++] = v; i += r;
        continue;
      }
      // literał: zbieraj, dopóki nie zacznie się seria co najmniej 3 takich samych
      const p = o++; let L = 0;
      while (i < n && L < 128) {
        const a = src[start + i * krok];
        if (i + 2 < n && src[start + (i + 1) * krok] === a && src[start + (i + 2) * krok] === a) break;
        out[o++] = a; L++; i++;
      }
      if (L === 0) { o--; continue; }   // zaraz seria, cofnij nagłówek
      out[p] = L - 1;
    }
    return o;
  }

  // Kanał z danych RGBA (przeplot co 4) albo jednolity. Zwraca { liczniki: Uint8Array(2*h), dane: Uint8Array }.
  function kanal(rgba, przesun, w, h) {
    const liczniki = new Uint8Array(2 * h);
    const maks = w + Math.ceil(w / 128) + 2;
    let bufor = new Uint8Array(Math.min(h * maks, 64 * 1024 * 1024)), o = 0;
    for (let y = 0; y < h; y++) {
      if (o + maks > bufor.length) { const nb = new Uint8Array(Math.max(bufor.length * 2, o + maks * (h - y))); nb.set(bufor.subarray(0, o)); bufor = nb; }
      const o0 = o;
      o = packbits(rgba, (y * w) * 4 + przesun, 4, w, bufor, o);
      const d = o - o0; liczniki[2 * y] = d >> 8; liczniki[2 * y + 1] = d & 0xFF;
    }
    return { liczniki, dane: bufor.slice(0, o) };
  }
  // Jednolita wartość: jeden wiersz powtórzony h razy.
  function kanalStaly(v, w, h) {
    const wiersz = new Uint8Array(w + Math.ceil(w / 128) + 2);
    const jeden = new Uint8Array(w).fill(v);
    const d = packbits(jeden, 0, 1, w, wiersz, 0);
    const liczniki = new Uint8Array(2 * h), dane = new Uint8Array(d * h);
    for (let y = 0; y < h; y++) { liczniki[2 * y] = d >> 8; liczniki[2 * y + 1] = d & 0xFF; dane.set(wiersz.subarray(0, d), y * d); }
    return { liczniki, dane };
  }

  // prosty zapis big-endian do listy kawałków
  function Pisarz() { this.cz = []; this.dl = 0; }
  Pisarz.prototype.bajty = function (u8) { this.cz.push(u8); this.dl += u8.length; return this; };
  Pisarz.prototype.u8 = function (v) { return this.bajty(Uint8Array.of(v & 0xFF)); };
  Pisarz.prototype.u16 = function (v) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v); return this.bajty(b); };
  Pisarz.prototype.i16 = function (v) { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v); return this.bajty(b); };
  Pisarz.prototype.u32 = function (v) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); return this.bajty(b); };
  Pisarz.prototype.i32 = function (v) { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v | 0); return this.bajty(b); };
  Pisarz.prototype.ascii = function (s) { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xFF; return this.bajty(b); };
  Pisarz.prototype.zera = function (n) { return n > 0 ? this.bajty(new Uint8Array(n)) : this; };

  // nazwa Pascal (Latin-1, znaki spoza → „?”), dopełniona do wielokrotności 4
  function pascal(nazwa) {
    const s = Array.from(nazwa).map(c => { const k = c.codePointAt(0); return k < 256 ? k : 63; }).slice(0, 255);
    const dl = 1 + s.length, pad = (4 - dl % 4) % 4, b = new Uint8Array(dl + pad);
    b[0] = s.length; b.set(s, 1); return b;
  }
  // blok „luni”: nazwa w UTF-16 BE
  function luni(nazwa) {
    const n = nazwa.length, dl = 4 + 2 * n, pad = (4 - dl % 4) % 4;
    const b = new Uint8Array(12 + dl + pad), v = new DataView(b.buffer);
    b.set([56, 66, 73, 77, 108, 117, 110, 105], 0);   // 8BIM luni
    v.setUint32(8, dl + pad); v.setUint32(12, n);
    for (let i = 0; i < n; i++) v.setUint16(16 + 2 * i, nazwa.charCodeAt(i));
    return b;
  }
  // blok „lspf” (protected settings): 0x80000000 = zablokuj wszystko
  function lspf() {
    const b = new Uint8Array(16), v = new DataView(b.buffer);
    b.set([56, 66, 73, 77, 108, 115, 112, 102], 0);   // 8BIM lspf
    v.setUint32(8, 4); v.setUint32(12, 0x80000000);
    return b;
  }
  // zasoby obrazu: jeden blok 8BIM 0x03ED (ResolutionInfo, 16 bajtów): Fixed 16.16 px/cal, jednostka 1 = cal
  function zasobyObrazu(dpi) {
    if (!(dpi > 0)) return new Uint8Array(0);
    const b = new Uint8Array(28), v = new DataView(b.buffer);
    b.set([56, 66, 73, 77], 0);                        // 8BIM
    v.setUint16(4, 0x03ED); v.setUint16(6, 0);         // id, nazwa Pascal pusta (2 bajty z dopełnieniem)
    v.setUint32(8, 16);
    const fx = Math.round(dpi * 65536);
    v.setUint32(12, fx); v.setUint16(16, 1); v.setUint16(18, 1);   // hRes, jednostka: px/cal, szerokość: cal
    v.setUint32(20, fx); v.setUint16(24, 1); v.setUint16(26, 1);   // vRes, jednostka, wysokość
    return b;
  }
  function hexNaRgb(k) {
    let s = String(k || '#ffffff').trim().replace(/^#/, '');
    if (s.length === 3) s = s.split('').map(c => c + c).join('');
    const n = parseInt(s.slice(0, 6), 16) || 0;
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function daneObrazu(L, w, h) {
    const zr = L.imageData || L.canvas || L.obraz;
    if (!zr) return null;
    if (zr.data && zr.width) return zr;                       // ImageData
    const c = zr.getContext ? zr : null;
    if (c) return c.getContext('2d').getImageData(0, 0, Math.min(w, c.width), Math.min(h, c.height));
    throw new Error('PSD: warstwa „' + L.nazwa + '” musi mieć canvas albo ImageData.');
  }

  const TRYBY = { normalny: 'norm', pomnoz: 'mul ', ekran: 'scrn', nakladka: 'over', jasniejszy: 'lite', ciemniejszy: 'dark' };
  // blok „lsct”: typ sekcji (1 otwarta grupa, 2 zamknięta, 3 znacznik końca); nagłówek grupy z trybem „pass” (przepuść)
  function lsct(typ) {
    const naglowek = typ === 1 || typ === 2, b = new Uint8Array(naglowek ? 24 : 16), v = new DataView(b.buffer);
    b.set([56, 66, 73, 77, 108, 115, 99, 116], 0);   // 8BIM lsct
    v.setUint32(8, naglowek ? 12 : 4); v.setUint32(12, typ);
    if (naglowek) b.set([56, 66, 73, 77, 112, 97, 115, 115], 16);   // 8BIM pass
    return b;
  }
  // drzewo warstw (z grupami) → płaska lista rekordów od dołu do góry, z ukryciem dziedziczonym po grupie
  function splaszcz(lista, ukrytaWyzej, out) {
    for (const L of lista) {
      if (L && Array.isArray(L.warstwy) && L.grupa != null) {
        const ukr = ukrytaWyzej || !!L.ukryta;
        out.push({ sekcja: 3, nazwa: '</Layer group>' });
        splaszcz(L.warstwy, ukr, out);
        out.push({ sekcja: L.zamknieta ? 2 : 1, nazwa: String(L.grupa), ukryta: !!L.ukryta, krycie: L.krycie, zablokowana: L.zablokowana });
      } else out.push(Object.assign({}, L, { _ukrytaGrupa: ukrytaWyzej }));
    }
    return out;
  }

  function zapisz(o) {
    const W = o.width | 0, H = o.height | 0, warstwy = splaszcz(o.warstwy || [], false, []);
    if (!(W > 0 && H > 0 && W <= 30000 && H <= 30000)) throw new Error('PSD: zły rozmiar płótna.');
    // obraz scalony rysuję na płótnie: białe tło, potem widoczne warstwy z kryciem
    const sc = document.createElement('canvas'); sc.width = W; sc.height = H;
    const sx = sc.getContext('2d'); sx.fillStyle = '#ffffff'; sx.fillRect(0, 0, W, H);
    let tymczasowe = null;

    const rekordy = new Pisarz(), kanaly = new Pisarz();
    for (const L of warstwy) {
      const nazwa = String(L.nazwa == null ? 'Warstwa' : L.nazwa);
      if (L.sekcja) {   // nagłówek albo koniec grupy: rekord bez pikseli, 4 puste kanały (bez kompresji)
        const krycieG = L.krycie == null ? 255 : Math.max(0, Math.min(255, Math.round(L.krycie)));
        rekordy.i32(0).i32(0).i32(0).i32(0).u16(4);
        [-1, 0, 1, 2].forEach((cid) => rekordy.i16(cid).u32(2));
        const pn = pascal(nazwa), lu = luni(nazwa), ls = lsct(L.sekcja), lk = L.zablokowana ? lspf() : new Uint8Array(0);
        rekordy.ascii(L.sekcja === 3 ? '8BIMnorm' : '8BIMpass').u8(krycieG).u8(0).u8(8 | (L.ukryta ? 2 : 0)).u8(0)
          .u32(4 + 4 + pn.length + lu.length + ls.length + lk.length).u32(0).u32(0).bajty(pn).bajty(lu).bajty(ls).bajty(lk);
        for (let k = 0; k < 4; k++) kanaly.u16(0);
        continue;
      }
      const krycie = L.krycie == null ? 255 : Math.max(0, Math.min(255, Math.round(L.krycie)));
      const ukryta = !!L.ukryta, x0 = L.x | 0, y0 = L.y | 0, wScalonym = !ukryta && !L._ukrytaGrupa;
      const tryb = TRYBY[L.tryb] || 'norm';
      let ch, lw, lh;
      const id = daneObrazu(L, W, H);
      if (id) {
        lw = id.width; lh = id.height;
        ch = [3, 0, 1, 2].map(p => kanal(id.data, p, lw, lh));
        if (wScalonym && krycie) {
          sx.globalAlpha = krycie / 255;
          sx.globalCompositeOperation = { 'mul ': 'multiply', scrn: 'screen', over: 'overlay', lite: 'lighten', dark: 'darken' }[tryb] || 'source-over';
          const zr = L.canvas || (L.obraz && L.obraz.getContext ? L.obraz : null);
          if (zr) sx.drawImage(zr, 0, 0, lw, lh, x0, y0, lw, lh);
          else {
            if (!tymczasowe || tymczasowe.width !== lw || tymczasowe.height !== lh) { tymczasowe = document.createElement('canvas'); tymczasowe.width = lw; tymczasowe.height = lh; }
            tymczasowe.getContext('2d').putImageData(id, 0, 0);
            sx.drawImage(tymczasowe, x0, y0);
          }
          sx.globalAlpha = 1; sx.globalCompositeOperation = 'source-over';
        }
      } else {
        lw = L.width || W; lh = L.height || H;
        if (L.kolor) {
          const [r, gg, b] = hexNaRgb(L.kolor);
          ch = [kanalStaly(255, lw, lh), kanalStaly(r, lw, lh), kanalStaly(gg, lw, lh), kanalStaly(b, lw, lh)];
          if (wScalonym && krycie) { sx.globalAlpha = krycie / 255; sx.fillStyle = 'rgb(' + r + ',' + gg + ',' + b + ')'; sx.fillRect(x0, y0, lw, lh); sx.globalAlpha = 1; }
        } else {
          const z = kanalStaly(0, lw, lh);
          ch = [z, z, z, z];
        }
      }
      // rekord warstwy
      rekordy.i32(y0).i32(x0).i32(y0 + lh).i32(x0 + lw).u16(4);
      [-1, 0, 1, 2].forEach((cid, k) => rekordy.i16(cid).u32(2 + ch[k].liczniki.length + ch[k].dane.length));
      const pn = pascal(nazwa), lu = luni(nazwa), lk = L.zablokowana ? lspf() : new Uint8Array(0);
      rekordy.ascii('8BIM' + tryb).u8(krycie).u8(0).u8(8 | (ukryta ? 2 : 0)).u8(0)
        .u32(4 + 4 + pn.length + lu.length + lk.length)
        .u32(0)          // dane maski: brak
        .u32(0)          // zakresy mieszania: brak
        .bajty(pn).bajty(lu).bajty(lk);
      for (const c of ch) kanaly.u16(1).bajty(c.liczniki).bajty(c.dane);
    }
    if (tymczasowe) tymczasowe.width = tymczasowe.height = 0;

    // sekcja warstw
    let infoDl = 2 + rekordy.dl + kanaly.dl;
    const pad = infoDl % 2;
    infoDl += pad;
    const lmiDl = 4 + infoDl + 4;

    // obraz scalony (RGB)
    const sd = sx.getImageData(0, 0, W, H);
    sc.width = sc.height = 0;
    const m = [0, 1, 2].map(p => kanal(sd.data, p, W, H));

    const p = new Pisarz();
    p.ascii('8BPS').u16(1).zera(6).u16(3).u32(H).u32(W).u16(8).u16(3);
    p.u32(0);                       // dane trybu koloru
    const zo = zasobyObrazu(o.dpi == null ? 300 : +o.dpi);
    p.u32(zo.length).bajty(zo);     // zasoby obrazu: ResolutionInfo (dpi)
    p.u32(lmiDl);
    p.u32(infoDl).i16(warstwy.length);
    p.cz.push(...rekordy.cz, ...kanaly.cz);
    if (pad) p.u8(0);
    p.u32(0);                       // globalna maska: brak
    p.u16(1);
    for (const c of m) p.bajty(c.liczniki);
    for (const c of m) p.bajty(c.dane);
    return new Blob(p.cz, { type: 'image/vnd.adobe.photoshop' });
  }

  g.PSD = { zapisz, _packbits: packbits };
})(window);
