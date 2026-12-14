/* =====================================================================
   Pracownia — figury 3D Przymierzalni (figury-3d.js)
   ---------------------------------------------------------------------
   Zwykły skrypt: <script src="figury-3d.js"></script> → window.Figury3D. Bez zależności.
   Gładkie figury jak manekin wystawowy (jajowata głowa bez rysów, dłoń jak łopatka z kciukiem, stopa jak klin),
   damska i męska, w pozie A (ręce 35° od tułowia). Dane: modele/figura-k.glb i modele/figura-m.glb (siatka rozmiaru
   odniesienia i cele morfingu: pozostałe rozmiary z tabel i przyrosty pojedynczych wymiarów) oraz figury-3d.json
   (wymiary, wysokości linii i stawy każdego celu). Jedna siatka na płeć, więc każdy rozmiar i „Twoje wymiary” to
   mieszanie wierzchołek po wierzchołku. Generator poza repozytorium (../pracownia-plany/redesign-dowody/meska/cialo/):
   przekroje z wymiarów, bryła w Sculcie, przeniesienie siatki na rozmiary. Opis: ARCHITEKTURA.md, 4.21a.

   API (ten sam format wyniku co Awatar.zbuduj, ARCHITEKTURA.md 4.21):
     const F = await Figury3D.wczytaj();                 // dane obu płci (glb przy pierwszym użyciu płci)
     const c = await F.zbuduj(wymiary, {plec, rozmiar}); // rozmiar z tabeli albo, bez niego, figura z wymiarów (morfing)
     c.pozycje, c.indeksy, c.indeksy16, c.normalne, c.linie, c.zmierzone, c.odchylenia, c.wagi, c.stawy, c.reka, c.plec
   ===================================================================== */
(function (g) {
  'use strict';
  const DANE = 'figury-3d.json';
  const SIG = {chest: 0.25, underbust: 0.4, waist: 0.25, hips: 0.4, seat: 0.25, height: 0.5};
  const OBWODY = ['chest', 'underbust', 'waist', 'hips', 'seat'];
  const LINIA = {chest: 'biust', underbust: 'podbiust', waist: 'talia', hips: 'biodraGorne', seat: 'biodra'};
  let obietnica = null;

  function wczytaj() {
    if (obietnica) return obietnica;
    obietnica = fetch(DANE).then(function (r) {
      if (!r.ok) throw new Error('Nie wczytano danych figur (' + r.status + ').');
      return r.json();
    }).then(function (J) { return zrodlo(J); });
    obietnica.catch(function () { obietnica = null; });
    return obietnica;
  }

  // ---------------------------------------------------------------- glb: POSITION, indeksy, _REKA, cele (BYTE znormalizowane)
  const TYPY = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array};
  const LICZBA = {SCALAR: 1, VEC3: 3};
  function glb(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) throw new Error('To nie jest plik glb.');
    let o = 12, js = null, bin = null;
    while (o + 8 <= buf.byteLength) {
      const dl = dv.getUint32(o, true), typ = dv.getUint32(o + 4, true);
      if (typ === 0x4E4F534A) js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, dl)));
      else if (typ === 0x004E4942) bin = o + 8;
      o += 8 + dl;
    }
    const akc = function (i) {
      const a = js.accessors[i], bv = js.bufferViews[a.bufferView], T = TYPY[a.componentType], n = a.count * LICZBA[a.type];
      const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
      return new T(buf.slice(off, off + n * T.BYTES_PER_ELEMENT));
    };
    const pr = js.meshes[0].primitives[0];
    return {P: akc(pr.attributes.POSITION), I: akc(pr.indices), R: akc(pr.attributes._REKA), C: pr.targets.map(function (t) { return akc(t.POSITION); })};
  }

  function zrodlo(J) {
    const plcie = {};
    function plec(p) {
      const opis = J[p];
      if (!opis) return Promise.reject(new Error('Brak figury ' + p + '.'));
      if (!plcie[p]) {
        plcie[p] = fetch(opis.plik).then(function (r) {
          if (!r.ok) throw new Error('Nie wczytano ' + opis.plik + ' (' + r.status + ').');
          return r.arrayBuffer();
        }).then(function (buf) { return model(opis, glb(buf)); });
        plcie[p].catch(function () { delete plcie[p]; });
      }
      return plcie[p];
    }
    return {
      dane: J, plcie: Object.keys(J).filter(function (k) { return J[k] && J[k].plik; }),
      rozmiary: function (p) { return Object.keys(J[p].tabela); },
      wczytajPlec: plec,
      zbuduj: function (wymiary, opcje) {
        const p = opcje && opcje.plec === 'm' ? 'm' : 'k';
        return plec(p).then(function (M) { return zbuduj(M, wymiary || {}, opcje || {}); });
      },
    };
  }

  // ---------------------------------------------------------------- model jednej płci
  function model(opis, G) {
    const nv = G.P.length / 3, cele = opis.cele.map(function (c, j) {
      const s = c.skala * 100 / 127, q = G.C[j], d = new Float32Array(nv * 3);   // cm
      for (let i = 0; i < d.length; i++) d[i] = q[i] * s;
      return Object.assign({}, c, {d: d});
    });
    const baza = new Float32Array(nv * 3); for (let i = 0; i < baza.length; i++) baza[i] = G.P[i] * 100;
    const I = Uint32Array.from(G.I);
    // krawędzie bez ręki (taśma)
    const zb = new Set(), kr = [];
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = I[t + e], b = I[t + (e + 1) % 3]; if (G.R[a] || G.R[b]) continue;
      const k = a < b ? a * 65536 + b : b * 65536 + a; if (zb.has(k)) continue; zb.add(k); kr.push(Math.min(a, b), Math.max(a, b));
    }
    return {opis: opis, nv: nv, baza: baza, I: I, I16: G.I, reka: G.R, cele: cele, krawedzie: Int32Array.from(kr)};
  }

  function liczba(v) {
    if (typeof v === 'string') v = parseFloat(v.replace(',', '.').replace(/\s/g, ''));
    return typeof v === 'number' && isFinite(v) && v > 0 ? v : null;
  }
  // przekrój Y = y: otoczka wypukła punktów przecięcia krawędzi (jak taśma); {obwod, x, z, h}
  function otoczka(M, V, y) {
    const kr = M.krawedzie, px = [], pz = [];
    for (let i = 0; i < kr.length; i += 2) {
      const a = kr[i] * 3, b = kr[i + 1] * 3, ya = V[a + 1] - y, yb = V[b + 1] - y;
      if ((ya > 0) === (yb > 0)) continue;
      const t = ya / (ya - yb); px.push(V[a] + t * (V[b] - V[a])); pz.push(V[a + 2] + t * (V[b + 2] - V[a + 2]));
    }
    const n = px.length; if (n < 3) return {obwod: 0, x: px, z: pz, h: []};
    const id = []; for (let i = 0; i < n; i++) id.push(i);
    id.sort(function (i, j) { return px[i] - px[j] || pz[i] - pz[j]; });
    const cr = function (o, a, b) { return (px[a] - px[o]) * (pz[b] - pz[o]) - (pz[a] - pz[o]) * (px[b] - px[o]); };
    const lo = [], hi = [];
    for (let k = 0; k < n; k++) { const q = id[k]; while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let k = n - 1; k >= 0; k--) { const q = id[k]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    lo.pop(); hi.pop(); const h = lo.concat(hi); let s = 0;
    for (let k = 0; k < h.length; k++) { const a = h[k], b = h[(k + 1) % h.length]; s += Math.hypot(px[b] - px[a], pz[b] - pz[a]); }
    return {obwod: s, x: px, z: pz, h: h};
  }
  function mieszaj(M, w) {
    const V = Float32Array.from(M.baza);
    M.cele.forEach(function (c, j) { const a = w[j]; if (!a) return; const d = c.d; for (let i = 0; i < V.length; i++) V[i] += a * d[i]; });
    return V;
  }
  function liniowo(M, w, pole) {   // wartości z JSON (baza + Σ w · przyrost celu): linie, stawy, wymiary
    const b = M.opis.baza[pole], o = {};
    Object.keys(b).forEach(function (k) {
      if (Array.isArray(b[k])) { o[k] = b[k].slice(); M.cele.forEach(function (c, j) { if (w[j] && c[pole][k]) for (let i = 0; i < 3; i++) o[k][i] += w[j] * c[pole][k][i]; }); }
      else { o[k] = b[k]; M.cele.forEach(function (c, j) { if (w[j] && c[pole][k] != null) o[k] += w[j] * c[pole][k]; }); }
    });
    return o;
  }
  function zmierz(M, V, Y) {
    const m = {}, ot = {};
    OBWODY.forEach(function (k) { const n = LINIA[k]; if (Y[n] == null) return; ot[n] = otoczka(M, V, Y[n]); m[k] = ot[n].obwod; });
    let ymin = Infinity, ymax = -Infinity; for (let i = 1; i < V.length; i += 3) { if (V[i] < ymin) ymin = V[i]; if (V[i] > ymax) ymax = V[i]; }
    m.height = ymax - ymin;
    return {m: m, ot: ot, ymin: ymin};
  }

  // wagi celów dla rozmiaru z tabeli (rozmiar odniesienia: same zera)
  function wagiRozmiaru(M, r) { return M.cele.map(function (c) { return c.rodzaj === 'rozmiar' && c.id === String(r) ? 1 : 0; }); }
  // „Twoje wymiary”: najpierw najbliższe rozmiary (położenie na skali rozmiarów z obwodów), potem przyrosty pojedynczych
  // wymiarów domykają różnicę; dwa kroki z pomiarem taśmą na siatce
  function wagiZWymiarow(M, zad) {
    const tab = M.opis.tabela, ref = M.opis.odniesienie, rozm = Object.keys(tab).sort(function (a, b) { return tab[a].chest - tab[b].chest; });
    const klucze = ['chest', 'waist', 'seat', 'hips'].filter(function (k) { return zad[k] != null && tab[rozm[0]][k] != null; });
    const wartosc = function (s, k) {   // s: położenie na skali rozmiarów (0 … n−1, z ekstrapolacją o jeden krok)
      const i = Math.max(0, Math.min(rozm.length - 2, Math.floor(s))), f = s - i;
      return tab[rozm[i]][k] + f * (tab[rozm[i + 1]][k] - tab[rozm[i]][k]);
    };
    let s = rozm.indexOf(ref), best = Infinity;
    if (klucze.length) for (let q = -1; q <= rozm.length; q += 0.01) {
      let e = 0; klucze.forEach(function (k) { e += Math.pow((wartosc(q, k) - zad[k]) / SIG[k], 2); });
      if (e < best) { best = e; s = q; }
    }
    const w = M.cele.map(function () { return 0; });
    const i = Math.max(0, Math.min(rozm.length - 2, Math.floor(s))), f = s - i;
    const dodaj = function (r, a) { const j = M.cele.findIndex(function (c) { return c.rodzaj === 'rozmiar' && c.id === r; }); if (j >= 0) w[j] += a; };
    dodaj(rozm[i], 1 - f); dodaj(rozm[i + 1], f);
    return {w: w, s: s, rozmiary: [rozm[i], rozm[i + 1]], f: f};
  }

  function zbuduj(M, wymiary, opcje) {
    const t0 = (g.performance || Date).now();
    const zad = {}, pominiete = [];
    Object.keys(wymiary).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      const v = liczba(wymiary[k]); if (v === null) return;
      if (k in SIG) zad[k] = v; else pominiete.push(k);
    });
    if (!zad.height && zad.waistToFloor == null) { /* wzrost z tabeli */ }
    let w, opisMieszania = null;
    if (opcje.rozmiar != null && M.opis.tabela[opcje.rozmiar]) {
      w = wagiRozmiaru(M, opcje.rozmiar);
      // gotowy rozmiar: obwody z tabeli; inny wzrost (np. petite) przez cel wzrostu
      const T = M.opis.tabela[opcje.rozmiar];
      Object.keys(zad).forEach(function (k) { if (k !== 'height') delete zad[k]; });
      OBWODY.forEach(function (k) { if (T[k] != null) zad[k] = T[k]; });
      if (!zad.height) zad.height = T.height;
    } else {
      if (!zad.height && liczba(wymiary.waistToFloor)) {   // bez wzrostu: z wysokości talii w proporcji figury odniesienia
        const b = M.opis.baza; zad.height = b.m.height * liczba(wymiary.waistToFloor) / b.linie.talia;
      }
      const r = wagiZWymiarow(M, zad); w = r.w; opisMieszania = r;
    }
    // domknięcie przyrostami pojedynczych wymiarów (cele „wymiar” są prawie niezależne: przekątna)
    const kroki = M.cele.map(function (c, j) { return c.rodzaj === 'wymiar' ? j : -1; }).filter(function (j) { return j >= 0; });
    let V = null, Y = null, P = null;
    for (let it = 0; it < 3; it++) {
      V = mieszaj(M, w); Y = liniowo(M, w, 'linie'); P = zmierz(M, V, Y);
      let zmiana = 0;
      kroki.forEach(function (j) {
        const c = M.cele[j], k = c.id; if (zad[k] == null) return;
        const dm = c.m[k] || c.krok, r = zad[k] - (k === 'height' ? P.m.height : P.m[k]);
        const nw = Math.max(-3, Math.min(3, w[j] + r / dm)); zmiana = Math.max(zmiana, Math.abs(nw - w[j])); w[j] = nw;
      });
      if (zmiana < 0.005) break;
    }
    V = mieszaj(M, w); Y = liniowo(M, w, 'linie'); P = zmierz(M, V, Y);
    return wynik(M, V, Y, P, w, zad, pominiete, opcje, opisMieszania, (g.performance || Date).now() - t0);
  }

  function wynik(M, V, Y, P, w, zad, pominiete, opcje, opisMieszania, ms) {
    // podłoga na Y = 0, środek pola przekroju talii w X = 0, Z = 0 (jak Awatar)
    const ot = P.ot.talia; let pole = 0, sx = 0, sz = 0;
    if (ot && ot.h.length > 2) {
      const h = ot.h, n = h.length;
      for (let k = 0; k < n; k++) { const p = h[k], q = h[(k + 1) % n], cr = ot.x[p] * ot.z[q] - ot.x[q] * ot.z[p]; pole += cr; sx += (ot.x[p] + ot.x[q]) * cr; sz += (ot.z[p] + ot.z[q]) * cr; }
      if (Math.abs(pole) > 1e-9) { sx /= 3 * pole; sz /= 3 * pole; } else { sx = 0; sz = 0; }
    }
    const sy = P.ymin;
    for (let i = 0; i < V.length; i += 3) { V[i] -= sx; V[i + 1] -= sy; V[i + 2] -= sz; }
    const nor = new Float32Array(V.length), I = M.I;
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t] * 3, j = I[t + 1] * 3, k = I[t + 2] * 3;
      const ax = V[j] - V[i], ay = V[j + 1] - V[i + 1], az = V[j + 2] - V[i + 2], bx = V[k] - V[i], by = V[k + 1] - V[i + 1], bz = V[k + 2] - V[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      nor[i] += nx; nor[i + 1] += ny; nor[i + 2] += nz; nor[j] += nx; nor[j + 1] += ny; nor[j + 2] += nz; nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz;
    }
    for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    const r2 = function (v) { return Math.round(v * 100) / 100; };
    const linie = {};
    Object.keys(LINIA).forEach(function (k) {
      const n = LINIA[k], o = P.ot[n]; if (!o) return;
      const ok = new Float32Array(o.h.length * 2);
      o.h.forEach(function (p, i) { ok[2 * i] = o.x[p] - sx; ok[2 * i + 1] = o.z[p] - sz; });
      linie[n] = {y: r2(Y[n] - sy), obwod: r2(o.obwod), otoczka: ok};
    });
    linie.kolano = {y: r2(Y.kolano - sy)}; linie.kostka = {y: r2(Y.kostka - sy)};
    const St = liniowo(M, w, 'stawy'), stawy = {};
    Object.keys(St).forEach(function (k) { stawy[k] = [r2(St[k][0] - sx), r2(St[k][1] - sy), r2(St[k][2] - sz)]; });
    const m = {};
    Object.keys(P.m).forEach(function (k) { m[k] = r2(P.m[k]); });
    m.waistToFloor = linie.talia.y; m.waistToSeat = r2(linie.talia.y - linie.biodra.y); m.waistToHips = r2(linie.talia.y - linie.biodraGorne.y);
    m.waistToKnee = r2(linie.talia.y - linie.kolano.y);
    const odch = {}; Object.keys(zad).forEach(function (k) { if (m[k] != null) odch[k] = r2(m[k] - zad[k]); });
    const wagi = {}; M.cele.forEach(function (c, j) { if (w[j]) wagi[c.rodzaj === 'rozmiar' ? 'rozmiar ' + c.id : c.id] = Math.round(w[j] * 1000) / 1000; });
    return {
      plec: M.opis.plec, rozmiar: opcje.rozmiar != null ? String(opcje.rozmiar) : null, mieszanie: opisMieszania,
      pozycje: V, indeksy: Uint32Array.from(M.I), indeksy16: Uint16Array.from(M.I16), normalne: nor, reka: M.reka,
      linie: linie, zmierzone: m, odchylenia: odch, pominiete: pominiete, wagi: wagi, stawy: stawy, czasMs: Math.round(ms * 10) / 10,
    };
  }

  g.Figury3D = {wczytaj: wczytaj, DANE: DANE};
})(typeof window !== 'undefined' ? window : globalThis);
