/* pedzel.js: pędzel .brush do Procreate, który maluje wzorem jak tkaniną (tekstura przypięta do płótna, bez szwów).

   Pedzel.zbuduj({ nazwa, zrodlo, sw, sh })  → Promise<Blob>  (.brush = ZIP STORE)
     zrodlo: obraz albo canvas z jednym raportem wzoru (ciemne miejsca = farba, jasne albo przezroczyste = pusto), sw × sh w pikselach
   Pedzel.zbudujBajty(...)  → Promise<Uint8Array>  to samo, jako bajty (testy)
   Pedzel.archiwum(nazwa, skala)  → Uint8Array  Brush.archive z szablonu: zmienia tylko nazwę i textureScale
   Pedzel.uklad(sw, sh)  → { a, b, szer, wys, p }  jak raport układa się w ziarnie (kwadrat z a × b powtórzeń)
   Pedzel.bplist = { czytaj, pisz }  czytnik i zapis binarnego plistu (dict, array, UID, int, real, bool, string, data, null)
   Pedzel.png(w, h, kanaly, dane) → Promise<Uint8Array>  PNG szary (1 kanał) albo szary z alfą (2), 8 bitów (też stemple.js)

   Przepis jest 1:1 z działającego zestawu tkanin (patrz pedzel-szablon.js). Ziarno: szary PNG tylko z bieli (farba) i czerni (pusto), bez pośrednich tonów, żeby zakładka dwóch pociągnięć nie ciemniała; tony pośrednie wzoru (3 i więcej tonów) to ukośne paski z bieli i czerni.
   Zależy od swatches.js (CRC-32 i ZIP STORE) i pedzel-szablon.js. Bez komentarzy i ścieżek w pliku. */
(function (g) {
  'use strict';

  const SQRT2 = Math.SQRT2;
  const DOMYSLNY_BOK = 200;   // dłuższy bok jednego raportu na płótnie, w pikselach płótna
  const MAKS_P = 0.6;         // piksele płótna na piksel ziarna (textureScale ≤ ok. 0,85)
  const GRANICA = 1024;       // rozmiar ziarna jak w szablonie

  /* ---------- binarny plist (bplist00) ----------
     Model: { obj: [ {t:'null'|'bool'|'int'|'real'|'str'|'data'|'uid'|'arr'|'dict', ...} ], top, refN }
     Obiekty zostają w tej samej kolejności i z tą samą szerokością liczb, więc niezmieniony plik zapisuje się bajt w bajt. */
  function czytaj(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (b.length < 40 || String.fromCharCode.apply(null, b.subarray(0, 8)) !== 'bplist00') throw new Error('To nie jest bplist00');
    const kon = b.length - 32, offN = b[kon + 6], refN = b[kon + 7];
    const ile = Number(dv.getBigUint64(kon + 8)), top = Number(dv.getBigUint64(kon + 16)), tab = Number(dv.getBigUint64(kon + 24));
    const bez = (p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p + i]; return v; };
    const obj = [];
    for (let i = 0; i < ile; i++) {
      let p = bez(tab + i * offN, offN);
      const m = b[p++], hi = m >> 4, lo = m & 15;
      const licznik = () => {   // rozmiar w młodszej połówce markera albo w dodatkowej liczbie
        if (lo !== 15) return lo;
        const n = 1 << (b[p++] & 15), v = bez(p, n); p += n; return v;
      };
      if (m === 0x00) obj.push({ t: 'null' });
      else if (m === 0x08 || m === 0x09) obj.push({ t: 'bool', v: m === 0x09 });
      else if (hi === 1) {
        const n = 1 << lo;
        if (n === 8) obj.push({ t: 'int', v: Number(dv.getBigInt64(p)), n });
        else if (n < 8) obj.push({ t: 'int', v: bez(p, n), n });
        else throw new Error('Za duża liczba całkowita');
      } else if (hi === 2) {
        const n = 1 << lo;
        obj.push({ t: 'real', v: n === 4 ? dv.getFloat32(p) : dv.getFloat64(p), n });
      } else if (hi === 4) { const n = licznik(); obj.push({ t: 'data', v: b.slice(p, p + n) }); }
      else if (hi === 5) { const n = licznik(); obj.push({ t: 'str', v: String.fromCharCode.apply(null, b.subarray(p, p + n)), u: false }); }
      else if (hi === 6) {
        const n = licznik(); let s = '';
        for (let k = 0; k < n; k++) s += String.fromCharCode((b[p + 2 * k] << 8) | b[p + 2 * k + 1]);
        obj.push({ t: 'str', v: s, u: true });
      } else if (hi === 8) obj.push({ t: 'uid', v: bez(p, lo + 1), n: lo + 1 });
      else if (hi === 0xA) { const n = licznik(), r = []; for (let k = 0; k < n; k++) r.push(bez(p + k * refN, refN)); obj.push({ t: 'arr', r }); }
      else if (hi === 0xD) {
        const n = licznik(), k = [], r = [];
        for (let j = 0; j < n; j++) { k.push(bez(p + j * refN, refN)); r.push(bez(p + (n + j) * refN, refN)); }
        obj.push({ t: 'dict', k, r });
      } else throw new Error('Nieobsługiwany typ bplist: 0x' + m.toString(16));
    }
    return { obj, top, refN };
  }

  function pisz(model) {
    const obj = model.obj, ile = obj.length, refN = ile < 256 ? 1 : 2, kawalki = [];
    let dl = 8; kawalki.push(Uint8Array.from([0x62, 0x70, 0x6c, 0x69, 0x73, 0x74, 0x30, 0x30]));
    const offs = [];
    const liczba = (v, n) => { const a = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { a[i] = v % 256; v = Math.floor(v / 256); } return a; };
    const rozmiar = (marker, n) => {   // marker + licznik, jak w plistlib
      if (n < 15) return [marker | n];
      if (n < 256) return [marker | 15, 0x10, n];
      if (n < 65536) return [marker | 15, 0x11, n >> 8, n & 255];
      return [marker | 15, 0x12, ...liczba(n, 4)];
    };
    for (const o of obj) {
      let a;
      if (o.t === 'null') a = Uint8Array.of(0x00);
      else if (o.t === 'bool') a = Uint8Array.of(o.v ? 0x09 : 0x08);
      else if (o.t === 'int') {
        a = new Uint8Array(1 + o.n); a[0] = 0x10 | Math.log2(o.n);
        if (o.n === 8) new DataView(a.buffer).setBigInt64(1, BigInt(o.v)); else a.set(liczba(o.v, o.n), 1);
      } else if (o.t === 'real') {
        a = new Uint8Array(1 + o.n); a[0] = 0x20 | Math.log2(o.n);
        const dv = new DataView(a.buffer); if (o.n === 4) dv.setFloat32(1, o.v); else dv.setFloat64(1, o.v);
      } else if (o.t === 'data') { const h = rozmiar(0x40, o.v.length); a = new Uint8Array(h.length + o.v.length); a.set(h); a.set(o.v, h.length); }
      else if (o.t === 'str') {
        const h = rozmiar(o.u ? 0x60 : 0x50, o.v.length), d = new Uint8Array(h.length + o.v.length * (o.u ? 2 : 1));
        d.set(h);
        for (let k = 0; k < o.v.length; k++) {
          const c = o.v.charCodeAt(k);
          if (o.u) { d[h.length + 2 * k] = c >> 8; d[h.length + 2 * k + 1] = c & 255; } else d[h.length + k] = c;
        }
        a = d;
      } else if (o.t === 'uid') { a = new Uint8Array(1 + o.n); a[0] = 0x80 | (o.n - 1); a.set(liczba(o.v, o.n), 1); }
      else if (o.t === 'arr') {
        const h = rozmiar(0xA0, o.r.length); a = new Uint8Array(h.length + o.r.length * refN); a.set(h);
        o.r.forEach((r, k) => a.set(liczba(r, refN), h.length + k * refN));
      } else if (o.t === 'dict') {
        const n = o.k.length, h = rozmiar(0xD0, n); a = new Uint8Array(h.length + 2 * n * refN); a.set(h);
        o.k.forEach((r, k) => a.set(liczba(r, refN), h.length + k * refN));
        o.r.forEach((r, k) => a.set(liczba(r, refN), h.length + (n + k) * refN));
      } else throw new Error('Nieznany obiekt ' + o.t);
      offs.push(dl); kawalki.push(a); dl += a.length;
    }
    const offN = dl < 256 ? 1 : dl < 65536 ? 2 : dl < 4294967296 ? 4 : 8, tab = dl;
    const t = new Uint8Array(ile * offN);
    offs.forEach((o, i) => t.set(liczba(o, offN), i * offN));
    kawalki.push(t);
    const kon = new Uint8Array(32), dv = new DataView(kon.buffer);
    kon[6] = offN; kon[7] = refN; dv.setBigUint64(8, BigInt(ile)); dv.setBigUint64(16, BigInt(model.top)); dv.setBigUint64(24, BigInt(tab));
    kawalki.push(kon);
    const wynik = new Uint8Array(dl + t.length + 32); let p = 0;
    kawalki.forEach(k => { wynik.set(k, p); p += k.length; });
    return wynik;
  }

  const zB64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const Szablon = () => { if (!g.PedzelSzablon) throw new Error('Brak pedzel-szablon.js'); return g.PedzelSzablon; };

  /* Brush.archive = szablon z podmienioną nazwą pędzla i textureScale */
  function archiwum(nazwa, skala) {
    const S = Szablon(), m = czytaj(zB64(S.archiwum)), O = m.obj;
    const klucz = (d, k) => { for (let i = 0; i < d.k.length; i++) if (O[d.k[i]].t === 'str' && O[d.k[i]].v === k) return i; throw new Error('Brak klucza ' + k); };
    const korzen = O[m.top], tablica = O[korzen.r[klucz(korzen, '$objects')]];
    const gora = O[korzen.r[klucz(korzen, '$top')]];
    const uidKorzenia = O[gora.r[klucz(gora, 'root')]].v;
    const root = O[tablica.r[uidKorzenia]];
    const odwolania = idx => { let n = 0; O.forEach(o => { if (o.t === 'arr') o.r.forEach(r => { if (r === idx) n++; }); else if (o.t === 'dict') { o.k.forEach(r => { if (r === idx) n++; }); o.r.forEach(r => { if (r === idx) n++; }); } }); return n; };
    // wartość zmieniamy w miejscu, gdy nikt inny jej nie używa (plist zlewa równe wartości), inaczej dopisujemy nowy obiekt
    const podmien = (nowy, idx, ustaw) => { if (odwolania(idx) === 1) O[idx] = nowy; else { O.push(nowy); ustaw(O.length - 1); } };
    const nz = klucz(root, 'name'), uidNazwy = O[root.r[nz]].v, iNazwy = tablica.r[uidNazwy];
    if (O[iNazwy].t !== 'str' || O[iNazwy].v !== S.nazwa) throw new Error('Szablon: nazwa pędzla nie tam, gdzie trzeba');
    podmien({ t: 'str', v: nazwa, u: /[^\x00-\x7f]/.test(nazwa) }, iNazwy, i => { tablica.r[uidNazwy] = i; });
    const ts = klucz(root, 'textureScale'), iTs = root.r[ts];
    if (O[iTs].t !== 'real') throw new Error('Szablon: textureScale nie jest liczbą');
    podmien({ t: 'real', v: skala, n: O[iTs].n }, iTs, i => { root.r[ts] = i; });
    return pisz(m);
  }

  /* ---------- PNG: szary (typ 0) i szary z alfą (typ 4), 8 bitów ---------- */
  const adler = b => { let a = 1, c = 0; for (let i = 0; i < b.length; i++) { a = (a + b[i]) % 65521; c = (c + a) % 65521; } return ((c << 16) | a) >>> 0; };
  function zlibBezKompresji(raw) {
    const bloki = Math.max(1, Math.ceil(raw.length / 65535)), wyj = new Uint8Array(2 + raw.length + bloki * 5 + 4);
    wyj[0] = 0x78; wyj[1] = 0x01; let p = 2;
    for (let i = 0; i < bloki; i++) {
      const od = i * 65535, n = Math.min(65535, raw.length - od);
      wyj[p++] = i === bloki - 1 ? 1 : 0; wyj[p++] = n & 255; wyj[p++] = n >> 8; wyj[p++] = ~n & 255; wyj[p++] = (~n >> 8) & 255;
      wyj.set(raw.subarray(od, od + n), p); p += n;
    }
    new DataView(wyj.buffer).setUint32(p, adler(raw));
    return wyj;
  }
  async function zlib(raw) {
    if (typeof CompressionStream === 'function' && !Pedzel.bezKompresji) {
      try {
        const cs = new CompressionStream('deflate'), w = cs.writable.getWriter();
        w.write(raw).catch(() => {}); w.close().catch(() => {});
        return new Uint8Array(await new Response(cs.readable).arrayBuffer());
      } catch (e) { /* bez kompresji poniżej */ }
    }
    return zlibBezKompresji(raw);
  }
  async function png(w, h, kanaly, dane) {
    const wiersz = w * kanaly, raw = new Uint8Array((wiersz + 1) * h);
    for (let y = 0; y < h; y++) raw.set(dane.subarray(y * wiersz, (y + 1) * wiersz), y * (wiersz + 1) + 1);
    const z = await zlib(raw), crc = g.Swatches.crc32;
    const kawalek = (typ, dane2) => {
      const a = new Uint8Array(12 + dane2.length), dv = new DataView(a.buffer);
      dv.setUint32(0, dane2.length);
      for (let i = 0; i < 4; i++) a[4 + i] = typ.charCodeAt(i);
      a.set(dane2, 8); dv.setUint32(8 + dane2.length, crc(a.subarray(4, 8 + dane2.length)));
      return a;
    };
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
    dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = kanaly === 2 ? 4 : 0;
    const czesci = [Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), kawalek('IHDR', ihdr), kawalek('IDAT', z), kawalek('IEND', new Uint8Array(0))];
    const wyj = new Uint8Array(czesci.reduce((s, c) => s + c.length, 0)); let p = 0;
    czesci.forEach(c => { wyj.set(c, p); p += c.length; });
    return wyj;
  }

  /* ---------- ziarno ---------- */
  // Raport (sw × sh) powtórzony a × b razy w kwadracie: aw ≈ bh. Bez dobrego stosunku zostaje jedno powtórzenie w prostokącie.
  function uklad(sw, sh, bok) {
    const cel = bok || DOMYSLNY_BOK, nwd = (x, y) => y ? nwd(y, x % y) : x;
    let a = 1, b = 1, kwadrat = false;
    for (let i = 1; i <= 8 && !kwadrat; i++) {
      const j = Math.round(i * sw / sh);
      if (j >= 1 && j <= 8 && Math.abs(i * sw - j * sh) <= 0.01 * Math.max(i * sw, j * sh)) { a = i; b = j; kwadrat = true; }
    }
    let szer, wys, kom;   // kom: komórka (jeden raport) w pikselach ziarna
    if (kwadrat) {
      const L = a * b / nwd(a, b), G = Math.floor(GRANICA / L) * L;
      szer = wys = G; kom = [G / a, G / b];
    } else if (sw >= sh) { szer = GRANICA; wys = Math.max(1, Math.round(GRANICA * sh / sw)); kom = [szer, wys]; }
    else { wys = GRANICA; szer = Math.max(1, Math.round(GRANICA * sw / sh)); kom = [szer, wys]; }
    const p = Math.min(MAKS_P, cel / Math.max(kom[0], kom[1]));   // piksele płótna na piksel ziarna
    return { a, b, szer, wys, kom, p };
  }

  function tekstura(szer, p) { return Math.round(p * SQRT2 * 1e5) / 1e5; }   // jak w szablonie: tile_px * sqrt2 / grain_w, tile_px = p * grain_w

  function plotno(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function skladZiarno(zrodlo, sw, sh, u) {
    const c = plotno(u.szer, u.wys), x = c.getContext('2d');
    if (!x) throw new Error('Brak canvas');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);   // przezroczystość = jasne = bez farby
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    for (let i = 0; i < u.a; i++) for (let j = 0; j < u.b; j++) x.drawImage(zrodlo, 0, 0, sw, sh, i * u.kom[0], j * u.kom[1], u.kom[0], u.kom[1]);
    return c;
  }
  // Ziarno binarne (tylko 0 i 255). Reguła: ciemne miejsca podglądu = farba (255), jasne i przezroczyste = pusto.
  // Dwa tony: próg z metody Otsu. Trzy i więcej tonów (np. vichy): ton pośredni to regularne ukośne paski z czystej bieli i czerni,
  // o gęstości równej ciemności tonu (najciemniejszy 100%, najjaśniejszy 0%), jak nitki w tkaninie. Okres pasków dzieli rozmiar ziarna,
  // żeby wzór nadal łączył się bez szwów, i po skalowaniu przez Procreate ma ok. 12 pikseli płótna.
  // Cienkie kreski mają wygładzone krawędzie, które po skalowaniu dają szare piksele i sumują się na zakładce pociągnięć, więc kreski są grube.
  // Wzór o małej różnicy jasności tonów skrajnych (poniżej 90 poziomów, np. blade stokrotki) zostaje binarny.
  const PASKI_PLOTNO = 16, ROZNICA_TONOW = 90;
  function tonyWzoru(L, h) {   // jasności dominujących tonów (od ciemnego), szczyty histogramu ≥ 1,5% pikseli, bliższe niż 20 łączone
    const n = L.length, wyj = [];
    for (let i = 0; i < 256; i++) {
      if (h[i] < 0.015 * n) continue;
      let max = true; for (let j = Math.max(0, i - 8); j <= Math.min(255, i + 8); j++) if (h[j] > h[i]) { max = false; break; }
      if (!max) continue;
      if (wyj.length && i - wyj[wyj.length - 1] < 20) { if (h[i] > h[wyj[wyj.length - 1]]) wyj[wyj.length - 1] = i; } else wyj.push(i);
    }
    return wyj;
  }
  function okresPaskow(u) {   // dzielnik obu boków ziarna najbliższy PASKI_PLOTNO / p, co najmniej 8 pikseli płótna; 0 = brak
    const nwd = (x, y) => y ? nwd(y, x % y) : x, g = nwd(u.szer, u.wys), cel = PASKI_PLOTNO / u.p;
    let naj = 0;
    for (let d = 1; d <= g; d++) if (g % d === 0 && d * u.p >= 8 && d * u.p <= 3 * PASKI_PLOTNO && (!naj || Math.abs(d - cel) < Math.abs(naj - cel))) naj = d;
    return naj;
  }
  function binarne(d, u) {
    const n = u.szer * u.wys, L = new Uint8Array(n), h = new Array(256).fill(0);
    for (let i = 0, k = 0; i < n; i++, k += 4) { L[i] = Math.round(0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]); h[L[i]]++; }
    const tony = tonyWzoru(L, h), okres = tony.length >= 3 && tony[tony.length - 1] - tony[0] >= ROZNICA_TONOW ? okresPaskow(u) : 0, o = new Uint8Array(n);
    if (okres) {
      const gest = tony.map(t => (tony[tony.length - 1] - t) / (tony[tony.length - 1] - tony[0]));   // 1 = najciemniejszy
      for (let y = 0, i = 0; y < u.wys; y++) for (let x = 0; x < u.szer; x++, i++) {
        let k = 0, best = 999; tony.forEach((t, j) => { const r = Math.abs(L[i] - t); if (r < best) { best = r; k = j; } });
        o[i] = gest[k] > ((x + y) % okres) / okres ? 255 : 0;
      }
      return o;
    }
    let mn = 0, mx = 255; while (mn < 255 && !h[mn]) mn++; while (mx > 0 && !h[mx]) mx--;
    let prog = 128;
    if (mx - mn >= 16) {
      let suma = 0; for (let t = 0; t < 256; t++) suma += t * h[t];
      let w0 = 0, s0 = 0, naj = -1;
      for (let t = 0; t < 255; t++) {
        w0 += h[t]; s0 += t * h[t];
        const w1 = n - w0; if (!w0 || !w1) continue;
        const m0 = s0 / w0, m1 = (suma - s0) / w1, v = w0 * w1 * (m0 - m1) * (m0 - m1);
        if (v > naj) { naj = v; prog = t; }
      }
      prog += 1;   // L <= t należy do ciemnej grupy
    }
    for (let i = 0; i < n; i++) o[i] = L[i] < prog ? 255 : 0;
    return o;
  }

  // miniatura: pas pociągnięcia wzorem (czerń z alfą), 654 × 200 jak w szablonie
  async function miniatura(ziarno, u) {
    const W = 654, H = 200, D = 120;
    const maska = plotno(W, H), mx = maska.getContext('2d');
    mx.strokeStyle = '#fff'; mx.lineWidth = D; mx.lineCap = 'round'; mx.beginPath(); mx.moveTo(40 + D / 2, 90); mx.lineTo(W - 40 - D / 2, 90); mx.stroke();
    const cov = plotno(W, H), cx = cov.getContext('2d'), tw = u.szer * u.p, th = u.wys * u.p;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.imageSmoothingQuality = 'high';
    for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) cx.drawImage(ziarno, x, y, tw, th);
    const m = mx.getImageData(0, 0, W, H).data, v = cx.getImageData(0, 0, W, H).data, la = new Uint8Array(W * H * 2);
    for (let i = 0; i < W * H; i++) la[2 * i + 1] = Math.round(m[4 * i + 3] * v[4 * i] / 255);
    maska.width = maska.height = cov.width = cov.height = 0;
    return png(W, H, 2, la);
  }

  /* ---------- plik .brush ---------- */
  async function zbudujBajty(o) {
    const sw = o.sw || o.zrodlo.naturalWidth || o.zrodlo.width, sh = o.sh || o.zrodlo.naturalHeight || o.zrodlo.height;
    const u = uklad(sw, sh, o.bok), c = skladZiarno(o.zrodlo, sw, sh, u);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const ziarno = await png(c.width, c.height, 1, binarne(d, u));
    const mini = await miniatura(c, u);
    c.width = c.height = 0;
    const S = Szablon();
    return g.Swatches.zipStore([   // kolejność jak w pędzlach z zestawu tkanin
      { nazwa: 'Grain.png', dane: ziarno },
      { nazwa: 'Brush.archive', dane: archiwum(o.nazwa, tekstura(u.szer, u.p)) },
      { nazwa: 'Shape.png', dane: zB64(S.ksztalt) },
      { nazwa: 'QuickLook/Thumbnail.png', dane: mini },
    ]);
  }
  async function zbuduj(o) { return new Blob([await zbudujBajty(o)], { type: 'application/octet-stream' }); }

  const Pedzel = { zbuduj, zbudujBajty, archiwum, uklad, tekstura, bplist: { czytaj, pisz }, png, bezKompresji: false };
  g.Pedzel = Pedzel;
})(window);
