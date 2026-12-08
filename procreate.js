/* =====================================================================
   Pracownia: czytanie plików .procreate (tylko odczyt, bez zapisu).
   Korzysta ze swatches.js (ZIP) i pedzel.js (binarny plist); dociąga je sam przy pierwszym pliku .procreate,
   więc strona ładuje tylko <script src="procreate.js"></script>. Bez pliku .procreate zamien() nic nie wczytuje.
   Użycie:
     Procreate.jest(plik)                  → true dla nazwy *.procreate
     await Procreate.czytaj(plik)          → {szer, wys, kafel, orientacja, odbicieX, odbicieY, nazwa, kompozyt, warstwy:[{uuid, nazwa, ukryta, krycie}]}
     await Procreate.obraz(plik, {maks})   → {canvas, zrodlo: 'kompozyt'|'miniatura', przeksztalcenie}
     await Procreate.naPng(plik)           → File PNG (do 4096 px na dłuższym boku); plik.zrodloProcreate jak wyżej
     await Procreate.zamien(pliki, {uwaga}) → tablica File: .procreate zamienione na PNG, reszta bez zmian;
                                             uwaga(tekst) dostaje opis plików, z których wzięto tylko podgląd albo nic
   Format (wg otwartych czytników Silica/Silicate i Prospect, MIT):
     ZIP; Document.archive = NSKeyedArchiver (bplist) z kluczami size „{w, h}”, tileSize, composite (warstwa
     z UUID), unwrappedLayers, orientation 1–4, flippedHorizontally/Vertically, name;
     kafle warstwy: „UUID/kolumna~wiersz.chunk” (LZO1X) albo „.lz4” (ramka LZ4 Apple: bv41/bv4-/bv4$),
     RGBA z alfą przemnożoną, kafle przy prawej i dolnej krawędzi przycięte do rozmiaru płótna;
     QuickLook/Thumbnail.png to spłaszczony podgląd zrobiony przez Procreate.
   Kierunek wierszy kafli i obrót płótna nie są pewne bez pliku z iPada, więc obraz złożony z kafli jest
   porównywany z miniaturą Procreate w 8 ułożeniach (4 obroty × odbicie) i bierze się najlepiej pasujące.
   Gdy nic nie pasuje albo kafli brak, wynikiem jest sama miniatura (zrodlo 'miniatura').
   ===================================================================== */
(function (g) {
  'use strict';

  /* ---------- LZO1X (dekompresja, jak lzo1x_decompress_safe) ---------- */
  function lzo(src, dlugosc) {
    const dst = new Uint8Array(dlugosc), zle = (t) => { throw new Error('LZO: ' + t); };
    let ip = 0, op = 0, t = 0, stan = 0, nast = 0, m = 0;
    const dlugi = (baza) => {            // długość rozszerzona zerami: każde 0 to 255, potem bajt
      let zera = 0;
      while (src[ip] === 0) { zera++; ip++; if (ip >= src.length) zle('ucięte dane'); }
      return baza + zera * 255 + src[ip++];
    };
    const literaly = (n) => {
      if (ip + n > src.length) zle('ucięte literały');
      if (op + n > dlugosc) zle('za długi wynik');
      dst.set(src.subarray(ip, ip + n), op); ip += n; op += n;
    };
    const kopiuj = (pos, n) => {
      if (pos < 0) zle('odwołanie przed początek');
      if (op + n > dlugosc) zle('za długi wynik');
      for (let i = 0; i < n; i++) dst[op++] = dst[pos++];
    };
    if (src[0] > 17) {
      t = src[ip++] - 17;
      if (t < 4) { stan = t; literaly(t); }
      else { literaly(t); stan = 4; }
    }
    for (;;) {
      if (ip >= src.length) zle('brak znacznika końca');
      t = src[ip++];
      if (t < 16) {
        if (stan === 0) {               // ciąg literałów
          if (t === 0) t = dlugi(15);
          literaly(t + 3); stan = 4; continue;
        }
        nast = t & 3;
        if (stan !== 4) {               // dopasowanie 2 bajty, blisko
          m = op - 1 - (t >> 2) - (src[ip++] << 2);
          kopiuj(m, 2);
        } else {                        // dopasowanie 3 bajty, odległość 2049–3072
          m = op - 1 - 0x800 - (t >> 2) - (src[ip++] << 2);
          kopiuj(m, 3);
        }
      } else if (t >= 64) {             // M2
        nast = t & 3;
        m = op - 1 - ((t >> 2) & 7) - (src[ip++] << 3);
        kopiuj(m, (t >> 5) + 1);
      } else if (t >= 32) {             // M3
        let n = t & 31;
        n = n === 0 ? dlugi(31) + 2 : n + 2;
        const le = src[ip] | (src[ip + 1] << 8); ip += 2;
        nast = le & 3;
        m = op - 1 - (le >> 2);
        kopiuj(m, n);
      } else {                          // M4 (16–31), także znacznik końca
        let n = t & 7;
        n = n === 0 ? dlugi(7) + 2 : n + 2;
        const le = src[ip] | (src[ip + 1] << 8); ip += 2;
        nast = le & 3;
        m = op - ((t & 8) << 11) - (le >> 2);
        if (m === op) break;            // koniec strumienia
        kopiuj(m - 0x4000, n);
      }
      stan = nast;
      if (nast) literaly(nast);
    }
    if (op !== dlugosc) zle('wynik ma ' + op + ' B zamiast ' + dlugosc);
    return dst;
  }

  /* ---------- LZ4: blok i ramka Apple (bv41 skompresowany, bv4- surowy, bv4$ koniec) ---------- */
  function lz4Blok(src, dst, op, koniecDst) {
    let ip = 0;
    while (ip < src.length) {
      const znak = src[ip++];
      let n = znak >> 4;
      if (n === 15) { let b; do { b = src[ip++]; n += b; } while (b === 255 && ip < src.length); }
      if (ip + n > src.length || op + n > koniecDst) throw new Error('LZ4: za długie literały');
      dst.set(src.subarray(ip, ip + n), op); ip += n; op += n;
      if (ip >= src.length) break;
      const odl = src[ip] | (src[ip + 1] << 8); ip += 2;
      let d = znak & 15;
      if (d === 15) { let b; do { b = src[ip++]; d += b; } while (b === 255 && ip < src.length); }
      d += 4;
      let pos = op - odl;
      if (odl === 0 || pos < 0 || op + d > koniecDst) throw new Error('LZ4: złe dopasowanie');
      for (let i = 0; i < d; i++) dst[op++] = dst[pos++];
    }
    return op;
  }
  function lz4Apple(src, dlugosc) {
    const dst = new Uint8Array(dlugosc), u32 = (p) => (src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24)) >>> 0;
    let ip = 0, op = 0;
    while (ip + 4 <= src.length) {
      if (src[ip] !== 0x62 || src[ip + 1] !== 0x76 || src[ip + 2] !== 0x34) throw new Error('LZ4: nieznany nagłówek bloku');
      const typ = src[ip + 3];
      if (typ === 0x24) { ip += 4; break; }                       // bv4$
      if (typ === 0x31) {                                         // bv41: rozmiar po, rozmiar skompresowany
        const po = u32(ip + 4), sk = u32(ip + 8); ip += 12;
        const k = lz4Blok(src.subarray(ip, ip + sk), dst, op, op + po);
        if (k !== op + po) throw new Error('LZ4: blok ma zły rozmiar');
        op = k; ip += sk;
      } else if (typ === 0x2d) {                                  // bv4-: rozmiar, dane bez kompresji
        const n = u32(ip + 4); ip += 8;
        if (op + n > dlugosc) throw new Error('LZ4: za długi wynik');
        dst.set(src.subarray(ip, ip + n), op); op += n; ip += n;
      } else throw new Error('LZ4: nieznany typ bloku');
    }
    if (op !== dlugosc) throw new Error('LZ4: wynik ma ' + op + ' B zamiast ' + dlugosc);
    return dst;
  }

  /* ---------- NSKeyedArchiver na zwykłe obiekty ---------- */
  function rozwinArchiwum(bajty) {
    const m = Pedzel.bplist.czytaj(bajty), O = m.obj;
    const klucze = (d) => d.k.map((i) => O[i].v);
    const wpis = (d, k) => { const i = klucze(d).indexOf(k); return i < 0 ? undefined : d.r[i]; };
    const top = O[m.top], obiekty = O[wpis(top, '$objects')], korzen = O[wpis(top, '$top')];
    if (!obiekty || obiekty.t !== 'arr' || !korzen) throw new Error('To nie jest archiwum NSKeyedArchiver');
    const zrobione = new Map();
    const wartosc = (o, glebia) => {    // o: obiekt z tablicy plistu
      if (glebia > 40) return null;
      if (o.t === 'uid') return obiekt(o.v, glebia + 1);
      if (o.t === 'str' && o.v === '$null') return null;
      if (o.t === 'dict' || o.t === 'arr') return surowy(o, glebia);
      return o.v === undefined ? null : o.v;
    };
    const surowy = (o, glebia) => {
      if (o.t === 'arr') return o.r.map((i) => wartosc(O[i], glebia + 1));
      const w = {};
      klucze(o).forEach((k, j) => { w[k] = wartosc(O[o.r[j]], glebia + 1); });
      return w;
    };
    function obiekt(uid, glebia) {
      if (zrobione.has(uid)) return zrobione.get(uid);
      const o = O[obiekty.r[uid]];
      if (!o) return null;
      if (o.t !== 'dict') { const v = wartosc(o, glebia); zrobione.set(uid, v); return v; }
      const w = {}; zrobione.set(uid, w);
      klucze(o).forEach((k, j) => { if (k !== '$class') w[k] = wartosc(O[o.r[j]], glebia + 1); });
      const klasa = wpis(o, '$class');
      const kl = klasa !== undefined ? wartosc(O[klasa], glebia + 1) : null;
      w.$klasa = kl && kl.$classname || '';
      if (Array.isArray(w['NS.objects']) && !w['NS.keys']) { const a = w['NS.objects']; zrobione.set(uid, a); return a; }
      if (typeof w['NS.string'] === 'string') { zrobione.set(uid, w['NS.string']); return w['NS.string']; }
      return w;
    }
    const k = korzen.t === 'dict' ? wpis(korzen, 'root') : undefined;
    return obiekt(k !== undefined ? O[k].v : 0, 0);
  }

  const rozmiar = (s) => {
    const m = /^\{\s*([\d.]+)\s*,\s*([\d.]+)\s*\}$/.exec(String(s || ''));
    return m ? [Math.round(+m[1]), Math.round(+m[2])] : null;
  };
  const tekst = (v) => typeof v === 'string' ? v : '';

  /* ---------- odczyt dokumentu ---------- */
  const jest = (plik) => /\.procreate$/i.test((plik && plik.name) || '');
  const bladPliku = (tekst, kod) => Object.assign(new Error(tekst), { kod });
  const skrypt = (src) => new Promise((ok, zle) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => zle(bladPliku('Nie udało się wczytać czytnika Procreate. Otwórz Pracownię raz przy włączonym internecie.', 'brak-skryptu'));
    document.head.appendChild(s);
  });
  async function zaleznosci() {
    if (!g.Swatches || !g.Swatches.zipSpis) await skrypt('swatches.js');
    if (!g.Pedzel || !g.Pedzel.bplist) await skrypt('pedzel.js');
  }
  async function otworz(plik) {
    await zaleznosci();
    let spis;
    try { spis = await Swatches.zipSpis(plik); }
    catch (e) { throw bladPliku('Ten plik nie wygląda na plik Procreate. W Procreate: Galeria, Wybierz, Udostępnij, Procreate.', 'nie-procreate'); }
    if (!spis.has('Document.archive') && !spis.has('QuickLook/Thumbnail.png')) throw bladPliku('W tym pliku nie ma rysunku Procreate.', 'nie-procreate');
    return spis;
  }
  function dokument(arch) {
    const r = rozwinArchiwum(arch);
    if (!r || typeof r !== 'object') throw new Error('Puste archiwum dokumentu');
    const wym = rozmiar(r.size), kafel = +r.tileSize || 256;
    if (!wym || wym[0] < 1 || wym[1] < 1) throw new Error('Brak rozmiaru płótna');
    const warstwy = [];
    const zbierz = (lista) => (Array.isArray(lista) ? lista : []).forEach((w) => {
      if (!w || typeof w !== 'object') return;
      if (Array.isArray(w.children)) return zbierz(w.children);
      if (typeof w.UUID === 'string') warstwy.push({ uuid: w.UUID, nazwa: tekst(w.name), ukryta: !!w.hidden, krycie: typeof w.opacity === 'number' ? w.opacity : 1 });
    });
    zbierz(r.unwrappedLayers);
    return {
      szer: wym[0], wys: wym[1], kafel, nazwa: tekst(r.name),
      orientacja: +r.orientation || 1, odbicieX: !!r.flippedHorizontally, odbicieY: !!r.flippedVertically,
      kompozyt: r.composite && typeof r.composite.UUID === 'string' ? r.composite.UUID : '', warstwy,
    };
  }
  async function czytaj(plik) {
    const spis = await otworz(plik);
    return dokument(await Swatches.zipWpis(plik, spis, 'Document.archive'));
  }

  /* ---------- składanie warstwy z kafli ---------- */
  const PIKSELI = 8e6;
  const odpocznij = () => new Promise((ok) => setTimeout(ok, 0));
  const plotno = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const zwolnij = (c) => { if (c) { c.width = 0; c.height = 0; } };
  async function warstwa(plik, spis, dok, uuid, maks) {
    const { szer: W, wys: H, kafel: T } = dok, kol = Math.ceil(W / T), wie = Math.ceil(H / T);
    const s = Math.min(1, maks / Math.max(W, H), Math.sqrt(PIKSELI / (W * H)));
    const cel = plotno(Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s))), cx = cel.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    const kaf = plotno(T, T), kx = kaf.getContext('2d');
    const re = new RegExp('^' + uuid.replace(/[^\w-]/g, '') + '/(\\d+)~(\\d+)\\.(chunk|lz4)$');
    let ile = 0;
    for (const [nazwa] of spis) {
      const m = re.exec(nazwa);
      if (!m) continue;
      const c = +m[1], w = +m[2];
      if (c >= kol || w >= wie) continue;
      const tw = c === kol - 1 ? W - c * T : T, th = w === wie - 1 ? H - w * T : T;
      const sur = await Swatches.zipWpis(plik, spis, nazwa);
      const px = m[3] === 'lz4' ? lz4Apple(sur, tw * th * 4) : lzo(sur, tw * th * 4);
      for (let i = 0; i < px.length; i += 4) {          // alfa przemnożona → zwykła
        const a = px[i + 3];
        if (a && a < 255) { px[i] = Math.min(255, Math.round(px[i] * 255 / a)); px[i + 1] = Math.min(255, Math.round(px[i + 1] * 255 / a)); px[i + 2] = Math.min(255, Math.round(px[i + 2] * 255 / a)); }
      }
      kx.clearRect(0, 0, T, T);
      kx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), tw, th), 0, 0);
      const x0 = Math.round(c * T * s), y0 = Math.round(w * T * s), x1 = Math.round((c * T + tw) * s), y1 = Math.round((w * T + th) * s);
      cx.drawImage(kaf, 0, 0, tw, th, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      if (++ile % 12 === 0) await odpocznij();
    }
    zwolnij(kaf);
    if (!ile) { zwolnij(cel); return null; }
    return cel;
  }

  /* ---------- ułożenie: 4 obroty × odbicie w pionie, sprawdzane z miniaturą ---------- */
  // k: obrót o k × 90° w prawo, po odbiciu w pionie (gdy pion); kolejność: najbardziej prawdopodobne najpierw
  function ulozenia(dok) {
    const startK = { 1: 0, 2: 2, 3: 1, 4: 3 }[dok.orientacja] || 0, l = [];
    for (const pion of [true, false]) for (let d = 0; d < 4; d++) l.push({ pion, k: (startK + d) % 4 });
    return l;
  }
  function narysuj(zr, u, w, h, tlo) {
    const c = plotno(w, h), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    if (tlo) { x.fillStyle = tlo; x.fillRect(0, 0, w, h); }
    x.translate(w / 2, h / 2);
    x.rotate(u.k * Math.PI / 2);
    if (u.pion) x.scale(1, -1);
    const obr = u.k % 2 === 1, dw = obr ? h : w, dh = obr ? w : h;
    x.drawImage(zr, -dw / 2, -dh / 2, dw, dh);
    return c;
  }
  const szare = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) o[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return o;
  };
  function dopasuj(sklad, mini, dok) {
    const lista = ulozenia(dok);
    if (!mini) return { u: lista[0], roznica: null };
    const mw = Math.min(160, mini.width), mh = Math.max(1, Math.round(mini.height * mw / mini.width));
    const wz = plotno(mw, mh), wx = wz.getContext('2d');
    wx.fillStyle = '#fff'; wx.fillRect(0, 0, mw, mh); wx.imageSmoothingQuality = 'high'; wx.drawImage(mini, 0, 0, mw, mh);
    const a = szare(wz); zwolnij(wz);
    const proporcja = mini.width / mini.height;
    let naj = null;
    for (const u of lista) {
      const sw = u.k % 2 ? sklad.height : sklad.width, sh = u.k % 2 ? sklad.width : sklad.height;
      if (Math.abs(sw / sh / proporcja - 1) > 0.06) continue;
      const c = narysuj(sklad, u, mw, mh, '#fff'), b = szare(c); zwolnij(c);
      let r = 0; for (let i = 0; i < a.length; i++) r += Math.abs(a[i] - b[i]);
      r /= a.length;
      if (!naj || r < naj.roznica - 0.5) naj = { u, roznica: r };
    }
    return naj;
  }

  const ZGODNOSC = 16;     // średnia różnica jasności (0–255) z miniaturą, do której złożenie uznajemy za poprawne
  async function obraz(plik, opcje) {
    const maks = (opcje && opcje.maks) || 4096, spis = await otworz(plik);
    let mini = null;
    if (spis.has('QuickLook/Thumbnail.png')) {
      try { mini = await createImageBitmap(new Blob([await Swatches.zipWpis(plik, spis, 'QuickLook/Thumbnail.png')], { type: 'image/png' })); }
      catch (e) { mini = null; }
    }
    let powod = '';
    try {
      const dok = dokument(await Swatches.zipWpis(plik, spis, 'Document.archive'));
      if (!dok.kompozyt) throw new Error('brak warstwy spłaszczonej');
      const sklad = await warstwa(plik, spis, dok, dok.kompozyt, maks);
      if (!sklad) throw new Error('brak kafli spłaszczonego obrazu');
      const d = dopasuj(sklad, mini, dok);
      if (d && (d.roznica === null || d.roznica <= ZGODNOSC)) {
        const obr = d.u.k % 2 === 1, w = obr ? sklad.height : sklad.width, h = obr ? sklad.width : sklad.height;
        const wynik = narysuj(sklad, d.u, w, h, null);
        zwolnij(sklad);
        if (mini && mini.close) mini.close();
        return { canvas: wynik, zrodlo: 'kompozyt', przeksztalcenie: d.u, roznica: d.roznica };
      }
      zwolnij(sklad);
      powod = 'złożony obraz nie zgadza się z podglądem (' + (d ? d.roznica.toFixed(1) : 'inne proporcje') + ')';
    } catch (e) { powod = e.message || String(e); }
    if (!mini) throw bladPliku('Nie udało się odczytać pliku Procreate (' + powod + '). W Procreate: Czynności, Udostępnij, PNG, i dodaj PNG.', 'nieczytelny');
    const c = plotno(mini.width, mini.height); c.getContext('2d').drawImage(mini, 0, 0);
    if (mini.close) mini.close();
    return { canvas: c, zrodlo: 'miniatura', powod };
  }

  async function naPng(plik, opcje) {
    const o = await obraz(plik, opcje);
    const blob = await new Promise((ok) => o.canvas.toBlob(ok, 'image/png'));
    zwolnij(o.canvas);
    if (!blob) throw bladPliku('Rysunek z Procreate jest za duży dla przeglądarki. W Procreate: Czynności, Udostępnij, PNG.', 'za-duzy');
    const nazwa = String(plik.name || 'Procreate').replace(/\.procreate$/i, '') + '.png';
    const f = new File([blob], nazwa, { type: 'image/png', lastModified: plik.lastModified || Date.now() });
    f.zrodloProcreate = o.zrodlo;
    return f;
  }

  async function zamien(pliki, opcje) {
    const uwaga = (opcje && opcje.uwaga) || (() => {}), wynik = [], podglad = [], bledy = [];
    for (const f of Array.from(pliki || [])) {
      if (!jest(f)) { wynik.push(f); continue; }
      try {
        const png = await naPng(f, opcje);
        if (png.zrodloProcreate === 'miniatura') podglad.push(f.name);
        wynik.push(png);
      } catch (e) { bledy.push(e.message || String(e)); }
    }
    if (podglad.length) uwaga((podglad.length === 1 ? 'Z pliku ' + podglad[0] + ' wzięto' : 'Z plików ' + podglad.join(', ') + ' wzięto') + ' podgląd Procreate, mniejszy niż rysunek. Pełny rozmiar: w Procreate Czynności, Udostępnij, PNG.');
    if (bledy.length) uwaga(bledy[0]);
    return wynik;
  }

  g.Procreate = { jest, czytaj, obraz, naPng, zamien, lzo, lz4Apple, rozwinArchiwum };
})(window);
