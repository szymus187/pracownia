/* Modele 3D z plików .glb (glTF 2.0 binarny) dla Przymierzalni: manekin krawiecki i podest.
   Zwykły skrypt, bez zależności: window.Modele3D. Czyta tylko to, czego potrzebuje WebGL 1 strony:
   siatki z POSITION, NORMAL i indeksami, przesunięcie węzła (translation) i kolor materiału (baseColorFactor).
   Bez tekstur, obrotów i skali węzłów (pliki z modele/ ich nie mają). Jednostki jak w glTF: metry, oś Y w górę. */
(function () {
  'use strict';
  const TYPY = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array};
  const LICZBA = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
  const obietnice = new Map();

  // kolor materiału w glTF jest liniowy, a shadery strony liczą w sRGB
  const doSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

  function rozbierz(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67 || dv.getUint32(4, true) !== 2) throw new Error('To nie jest plik glb 2.0.');
    let o = 12, js = null, bin = null;
    while (o + 8 <= buf.byteLength) {
      const dl = dv.getUint32(o, true), typ = dv.getUint32(o + 4, true);
      if (typ === 0x4E4F534A) js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, dl)));
      else if (typ === 0x004E4942) bin = new Uint8Array(buf, o + 8, dl);
      o += 8 + dl;
    }
    if (!js || !bin) throw new Error('W pliku glb brakuje danych.');
    return {js, bin};
  }

  function akcesor(js, bin, i) {
    const a = js.accessors[i], bv = js.bufferViews[a.bufferView], T = TYPY[a.componentType], n = a.count * LICZBA[a.type];
    if (!T || (bv.byteStride && bv.byteStride !== T.BYTES_PER_ELEMENT * LICZBA[a.type])) throw new Error('Nieobsługiwany układ danych w glb.');
    const off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
    // kopia: wyrównanie i niezależność od bufora pliku
    return new T(bin.buffer.slice(off, off + n * T.BYTES_PER_ELEMENT));
  }

  // glb → {czesci: [{nazwa, material, kolor: [r, g, b] (sRGB 0–1), pozycje (m), normalne, indeksy}], min, max}
  function zBufora(buf) {
    const {js, bin} = rozbierz(buf);
    const czesci = [], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    const wezel = (ni, dx, dy, dz) => {
      const w = js.nodes[ni], t = w.translation || [0, 0, 0];
      const x = dx + t[0], y = dy + t[1], z = dz + t[2];
      if (w.mesh != null) for (const pr of js.meshes[w.mesh].primitives) {
        if (pr.mode != null && pr.mode !== 4) continue;
        const p = akcesor(js, bin, pr.attributes.POSITION);
        for (let i = 0; i < p.length; i += 3) {
          p[i] += x; p[i + 1] += y; p[i + 2] += z;
          for (let k = 0; k < 3; k++) { if (p[i + k] < min[k]) min[k] = p[i + k]; if (p[i + k] > max[k]) max[k] = p[i + k]; }
        }
        const n = pr.attributes.NORMAL != null ? akcesor(js, bin, pr.attributes.NORMAL) : null;
        let ind = pr.indices != null ? akcesor(js, bin, pr.indices) : Uint32Array.from({length: p.length / 3}, (_, i) => i);
        if (ind instanceof Uint8Array) ind = Uint16Array.from(ind);
        const m = pr.material != null ? js.materials[pr.material] : null, c = (m && m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorFactor) || [0.8, 0.8, 0.8, 1];
        czesci.push({nazwa: w.name || '', material: (m && m.name) || '', kolor: [doSrgb(c[0]), doSrgb(c[1]), doSrgb(c[2])], pozycje: p, normalne: n, indeksy: ind});
      }
      for (const d of w.children || []) wezel(d, x, y, z);
    };
    for (const ni of js.scenes[js.scene || 0].nodes) wezel(ni, 0, 0, 0);
    return {czesci, min, max};
  }

  // raz na stronę na adres; błąd czyści obietnicę, więc następna próba czyta od nowa
  function wczytaj(adres) {
    if (!obietnice.has(adres)) {
      const p = fetch(adres).then((r) => { if (!r.ok) throw new Error('Nie wczytano ' + adres + ' (' + r.status + ').'); return r.arrayBuffer(); }).then(zBufora);
      p.catch(() => obietnice.delete(adres));
      obietnice.set(adres, p);
    }
    return obietnice.get(adres);
  }

  // przesunięcie całego modelu (np. podest pod podłogę): nowe tablice pozycji
  function przesun(model, dx, dy, dz) {
    return {min: [model.min[0] + dx, model.min[1] + dy, model.min[2] + dz], max: [model.max[0] + dx, model.max[1] + dy, model.max[2] + dz],
      czesci: model.czesci.map((c) => { const p = new Float32Array(c.pozycje); for (let i = 0; i < p.length; i += 3) { p[i] += dx; p[i + 1] += dy; p[i + 2] += dz; } return Object.assign({}, c, {pozycje: p}); })};
  }

  // części razem jako jedna siatka w cm (format awatara dla Tkanina.cialo: pozycje, indeksy, normalne)
  function scalCm(czesci) {
    let nv = 0, ni = 0; for (const c of czesci) { nv += c.pozycje.length / 3; ni += c.indeksy.length; }
    const pozycje = new Float32Array(3 * nv), normalne = new Float32Array(3 * nv), indeksy = new Uint32Array(ni);
    let ov = 0, oi = 0, mamN = true;
    for (const c of czesci) {
      for (let i = 0; i < c.pozycje.length; i++) pozycje[3 * ov + i] = c.pozycje[i] * 100;
      if (c.normalne) normalne.set(c.normalne, 3 * ov); else mamN = false;
      for (let i = 0; i < c.indeksy.length; i++) indeksy[oi + i] = c.indeksy[i] + ov;
      ov += c.pozycje.length / 3; oi += c.indeksy.length;
    }
    return {pozycje, indeksy, normalne: mamN ? normalne : null};
  }

  window.Modele3D = {wczytaj, zBufora, przesun, scalCm, doSrgb};
})();
