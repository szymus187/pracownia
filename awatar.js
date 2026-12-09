/* =====================================================================
   Pracownia — awatar z wymiarów (awatar.js)
   ---------------------------------------------------------------------
   Zwykły skrypt (bez modułów i bez budowania): <script src="awatar.js"></script> → window.Awatar.
   Kobieca figura MakeHuman (zasoby CC0) dopasowana do wymiarów z Wymiarów, jak edytor awatara w CLO 3D.
   Dane: awatar.bin (siatka bazowa w pozie do przymierzania + kształty do mieszania), generator poza repozytorium
   (../pracownia-plany/manekin-3d/awatar_eksport.py). Opis formatu i liczb: ARCHITEKTURA.md, 4.21.

   API (wspólny format Przymierzalni: ../pracownia-plany/przymierzalnia-v1/INTERFEJSY.md, część 1):
     const A = await Awatar.wczytaj();      // raz na stronę; ten sam origin, plik w pamięci offline
     const c = A.zbuduj(wymiary);           // wymiary: { klucz: cm } jak PomiaryStore; brakujące nie są wymuszane
     c.pozycje   Float32Array x,y,z w cm (Y w górę, 0 = podłoga, przód postaci w +Z, środek przekroju talii w X=0, Z=0)
     c.indeksy   Uint32Array trójkątów; c.indeksy16 to samo jako Uint16Array (WebGL 1 bez rozszerzeń)
     c.normalne  Float32Array, jednostkowe
     c.linie     { biust, podbiust, talia, biodraGorne, biodra: {y, obwod, otoczka}, kolano: {y}, kostka: {y} }
               otoczka: Float32Array [x0, z0, x1, z1, …], wielokąt taśmy na wysokości y
               (podbiust tuż pod najniższym punktem piersi, gdy pierś opada poniżej swojej linii bazowej)
     c.zmierzone { chest, underbust, waist, hips, seat, height, waistToFloor, waistToSeat, waistToHips, waistToKnee }
                 zmierzone NA zbudowanej siatce: obwód = otoczka wypukła przekroju poziomego bez rąk (jak taśma;
                 w talii, biodrach górnych i biodrach także bez piersi)
     c.odchylenia { klucz: zmierzone − zadane } dla każdego podanego wymiaru, który awatar odwzorowuje
     c.pominiete  [klucze podane, których awatar nie odwzorowuje] (np. neck, biceps)
     c.wagi       { kształt: waga −1…1 } (+ i − to dwie strony jednej pary z MakeHuman)
     c.stawy      { 'kolano.L': [x,y,z], … } środki stawów (L = lewa strona postaci, X > 0)
     c.czasMs, c.iteracje
     A.baza       zmierzone figury bazowej (bez dopasowania);  A.KLUCZE  odwzorowywane wymiary
     A.reka       Uint8Array: 1 = wierzchołek ręki (bez niego mierzy taśma; ta sama numeracja co c.pozycje)
     Awatar.zWymiarowProfilu(profil?) → { klucz: cm } z profilu albo z aktywnego profilu PomiaryStore; null bez profilu

   Dopasowanie: Gauss–Newton z jakobianem liczonym wprost z kształtów (pozycje są liniowe w wagach), wagi w granicach
   suwaków MakeHuman (0…1 na stronę pary), słaby prior przy figurze bazowej, odchyłka ponad 1 cm kosztuje liniowo.
   Wymiar poza zasięgiem kształtów zostaje z odchyłką w c.odchylenia: awatar nie udaje, że pasuje.
   ===================================================================== */
(function (g) {
  'use strict';
  const PLIK = 'awatar.bin';
  // dokładność, z jaką dopasowanie traktuje każdy wymiar (cm): mniejsza = ważniejszy
  const SIG = {chest: 0.25, underbust: 0.4, waist: 0.25, hips: 0.4, seat: 0.25, height: 0.25, waistToFloor: 0.25, waistToSeat: 0.4, waistToKnee: 0.4};
  const KLUCZE = Object.keys(SIG).concat(['waistToHips']);
  const HUBER = 1.0;      // cm: odchyłki większe kosztują liniowo
  const ITERACJE = 15;
  const LINIE = ['biust', 'podbiust', 'talia', 'biodra'];
  const ZAPAS_DOL = 12, ZAPAS_GORA = 8;   // cm: pas siatki bazowej pod linią bioder i nad linią biustu, w którym szukam przekrojów
  let obietnica = null;

  function wczytaj(adres) {
    if (!adres && obietnica) return obietnica;
    const p = fetch(adres || PLIK).then(function (r) {
      if (!r.ok) throw new Error('Nie udało się wczytać danych awatara (' + r.status + ').');
      return r.arrayBuffer();
    }).then(rozpakuj);
    if (adres) return p;
    obietnica = p.catch(function (e) { obietnica = null; throw e; });
    return obietnica;
  }

  function rozpakuj(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 8 || String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'AWT1')
      throw new Error('awatar.bin: nieznany format pliku.');
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, dv.getUint32(4, true))));
    const S = meta.sekcje, nv = meta.wierzcholki, nt = meta.trojkaty, ns = meta.stawy.length, nk = meta.ksztalty.length;
    const baza = new Float32Array(buf, S.pozycje[0], nv * 3);
    const stawy0 = new Float32Array(buf, S.stawy[0], ns * 3);
    const ind16 = new Uint16Array(buf, S.indeksy[0], nt * 3);
    const flagi = new Uint8Array(buf, S.flagi[0], nv);
    let suma = 0; meta.ksztalty.forEach(function (k) { suma += k.n; });
    const dq = new Int16Array(buf, S.ksztalty_delty[0], suma * 3), wi = new Uint16Array(buf, S.ksztalty_wierzcholki[0], suma);
    const sd = new Float32Array(buf, S.ksztalty_stawy[0], nk * ns * 3);
    // kształty rozwinięte do pełnych tablic (szybki dostęp do dowolnego wierzchołka w jakobianie)
    const D = [], DS = [];
    let o = 0;
    meta.ksztalty.forEach(function (k, j) {
      const d = new Float32Array(nv * 3), s = k.skala;
      for (let i = 0; i < k.n; i++, o++) { const v = wi[o] * 3; d[v] = dq[o * 3] * s; d[v + 1] = dq[o * 3 + 1] * s; d[v + 2] = dq[o * 3 + 2] * s; }
      D.push(d); DS.push(sd.subarray(j * ns * 3, (j + 1) * ns * 3));
    });
    // krawędzie tułowia i nóg (obie końcówki poza ręką) do przekrojów
    const B = meta.flagi, zbior = new Set(), kr = [];
    for (let t = 0; t < nt * 3; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = ind16[t + e], b = ind16[t + (e + 1) % 3];
        if ((flagi[a] & B.reka) || (flagi[b] & B.reka)) continue;
        const k = a < b ? a * 65536 + b : b * 65536 + a;
        if (!zbior.has(k)) { zbior.add(k); kr.push(a < b ? a : b, a < b ? b : a); }
      }
    }
    const krawedzie = Int32Array.from(kr);
    // talia, biodra górne i biodra: bez wierzchołków piersi (taśma idzie pod piersią, gdy ta opada tak nisko)
    const bp = []; for (let i = 0; i < kr.length; i += 2) if (!(flagi[kr[i]] & B.piers) && !(flagi[kr[i + 1]] & B.piers)) bp.push(kr[i], kr[i + 1]);
    const krawedzieBezPiersi = Int32Array.from(bp);
    const lista = function (bit) { const l = []; for (let i = 0; i < nv; i++) if (flagi[i] & bit) l.push(i); return Int32Array.from(l); };
    const pier = {}; LINIE.forEach(function (n) { pier[n] = lista(B[n]); });
    const gora = lista(B.gora), podeszwy = lista(B.podeszwa), piers = lista(B.piers);
    // pary kształtów: strona + i − (nigdy obie naraz)
    const pary = [], idPary = {};
    meta.ksztalty.forEach(function (k, j) {
      if (!(k.id in idPary)) { idPary[k.id] = pary.length; pary.push({id: k.id, plus: -1, minus: -1}); }
      pary[idPary[k.id]][k.strona === '+' ? 'plus' : 'minus'] = j;
    });
    // średnie przesunięcie pierścieni linii w każdym kształcie (pochodna wysokości linii)
    const dLinii = {};
    LINIE.forEach(function (n) {
      const r = pier[n]; dLinii[n] = D.map(function (d) { let s = 0; for (let i = 0; i < r.length; i++) s += d[r[i] * 3 + 1]; return s / r.length; });
    });
    const st = function (n) { return meta.stawy.indexOf(n); };
    const M = {
      meta: meta, nv: nv, nt: nt, ns: ns, nk: nk, baza: baza, stawy0: stawy0, ind16: ind16, D: D, DS: DS, krawedzie: krawedzie, krawedzieBezPiersi: krawedzieBezPiersi,
      pier: pier, gora: gora, podeszwy: podeszwy, piers: piers, podPiersia: meta.linie.podbiust.podPiersia, pary: pary, dLinii: dLinii, tau: meta.ksztalty.map(function (k) { return k.tau; }),
      przes: {}, kolano: [st('kolano.L'), st('kolano.R')], kostka: [st('kostka.L'), st('kostka.R')], ulamek: meta.biodraGorneUlamek,
    };
    LINIE.forEach(function (n) { M.przes[n] = meta.linie[n].przesuniecie; });
    M.czesc = wycinek(M, flagi);
    const zero = new Float64Array(nk);
    const A = {
      meta: meta, KLUCZE: KLUCZE.slice(), reka: Uint8Array.from(flagi, function (f) { return f & B.reka ? 1 : 0; }),
      zbuduj: function (wymiary) { return zbuduj(M, wymiary); },
    };
    A.baza = zaokr(pomiar(M, mieszaj(M, zero), mieszajStawy(M, zero), null, false).m);
    return A;
  }

  // Wycinek do dopasowania: tylko pas tułowia, w którym leżą linie (z zapasem), i wierzchołki punktów orientacyjnych.
  // Dopasowanie liczy na nim (ok. 2,5 raza mniej pracy); wynik końcowy zawsze mierzy pełna siatka.
  function wycinek(M, flagi) {
    const L = M.meta.linie, od = L.biodra.y - ZAPAS_DOL, d0 = L.biust.y + ZAPAS_GORA;
    const nowy = new Int32Array(M.nv).fill(-1), stare = [];
    const wPasie = function (i) { const y = M.baza[i * 3 + 1]; return y >= od && y <= d0 && !(flagi[i] & M.meta.flagi.reka); };
    for (let i = 0; i < M.nv; i++) {
      if (wPasie(i) || M.meta.flagi && (flagi[i] & (M.meta.flagi.gora | M.meta.flagi.podeszwa | M.meta.flagi.piers | M.meta.flagi.talia | M.meta.flagi.biodra | M.meta.flagi.biust | M.meta.flagi.podbiust))) {
        nowy[i] = stare.length; stare.push(i);
      }
    }
    const n = stare.length, baza = new Float32Array(n * 3);
    stare.forEach(function (s, i) { baza[i * 3] = M.baza[s * 3]; baza[i * 3 + 1] = M.baza[s * 3 + 1]; baza[i * 3 + 2] = M.baza[s * 3 + 2]; });
    const D = M.D.map(function (d) {
      const c = new Float32Array(n * 3);
      stare.forEach(function (s, i) { c[i * 3] = d[s * 3]; c[i * 3 + 1] = d[s * 3 + 1]; c[i * 3 + 2] = d[s * 3 + 2]; });
      return c;
    });
    const pas = function (lista) {
      const kr = [];
      for (let i = 0; i < lista.length; i += 2) { const a = lista[i], b = lista[i + 1]; if (wPasie(a) && wPasie(b)) kr.push(nowy[a], nowy[b]); }
      return Int32Array.from(kr);
    };
    const mapuj = function (l) { return Int32Array.from(l, function (i) { return nowy[i]; }); };
    const pier = {}; LINIE.forEach(function (k) { pier[k] = mapuj(M.pier[k]); });
    return Object.assign({}, M, {nv: n, baza: baza, D: D, krawedzie: pas(M.krawedzie), krawedzieBezPiersi: pas(M.krawedzieBezPiersi), pier: pier,
      gora: mapuj(M.gora), podeszwy: mapuj(M.podeszwy), piers: mapuj(M.piers), czesc: null});
  }

  // ---------------------------------------------------------------- mieszanie kształtów
  function mieszaj(M, a, cel) {
    const V = cel || new Float32Array(M.nv * 3);
    V.set(M.baza);
    for (let k = 0; k < M.nk; k++) {
      const w = a[k]; if (!w) continue;
      const d = M.D[k];
      for (let i = 0; i < V.length; i++) V[i] += w * d[i];
    }
    return V;
  }
  function mieszajStawy(M, a) {
    const S = Float64Array.from(M.stawy0);
    for (let k = 0; k < M.nk; k++) { const w = a[k]; if (!w) continue; const d = M.DS[k]; for (let i = 0; i < S.length; i++) S[i] += w * d[i]; }
    return S;
  }

  // ---------------------------------------------------------------- pomiary taśmą
  // przekrój płaszczyzną Y = y: punkty (x, z) z krawędzi, otoczka wypukła (łańcuch monotoniczny), obwód.
  function otoczka(M, V, y, krawedzie) {
    const kr = krawedzie || M.krawedzie, px = [], pz = [], ea = [], eb = [], et = [];
    for (let i = 0; i < kr.length; i += 2) {
      const a = kr[i], b = kr[i + 1], ya = V[a * 3 + 1] - y, yb = V[b * 3 + 1] - y;
      if ((ya > 0) === (yb > 0)) continue;
      const t = ya / (ya - yb);
      px.push(V[a * 3] + (V[b * 3] - V[a * 3]) * t); pz.push(V[a * 3 + 2] + (V[b * 3 + 2] - V[a * 3 + 2]) * t);
      ea.push(a); eb.push(b); et.push(t);
    }
    const n = px.length;
    if (n < 3) return {obwod: 0, h: []};
    const id = new Array(n); for (let i = 0; i < n; i++) id[i] = i;
    id.sort(function (i, j) { return px[i] - px[j] || pz[i] - pz[j]; });
    const cr = function (o, a, b) { return (px[a] - px[o]) * (pz[b] - pz[o]) - (pz[a] - pz[o]) * (px[b] - px[o]); };
    const lo = [], hi = [];
    for (let k = 0; k < n; k++) { const q = id[k]; while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let k = n - 1; k >= 0; k--) { const q = id[k]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    lo.pop(); hi.pop();
    const h = lo.concat(hi), m = h.length;
    let obw = 0; const ux = new Float64Array(m), uz = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      const p = h[i], q = h[(i + 1) % m], dx = px[q] - px[p], dz = pz[q] - pz[p], l = Math.hypot(dx, dz);
      obw += l; if (l > 1e-9) { ux[i] = dx / l; uz[i] = dz / l; }
    }
    // dla jakobianu: każdy punkt otoczki z krawędzią, parametrem t i gradientem obwodu (u_{i−1} − u_i)
    const H = [];
    for (let i = 0; i < m; i++) {
      const p = h[i], j = (i + m - 1) % m;
      H.push({a: ea[p], b: eb[p], t: et[p], gx: ux[j] - ux[i], gz: uz[j] - uz[i]});
    }
    return {obwod: obw, h: H, x: px, z: pz, ids: h};
  }
  // pochodna obwodu po wadze kształtu k przy linii przesuwającej się o dh (cm na jednostkę wagi)
  function dObwod(V, d, ot, dh) {
    let s = 0;
    for (let i = 0; i < ot.h.length; i++) {
      const p = ot.h[i], a = p.a * 3, b = p.b * 3, t = p.t;
      const dya = d[a + 1], dyb = d[b + 1], yy = V[b + 1] - V[a + 1];
      const dt = (dh - dya - t * (dyb - dya)) / yy;
      const dx = d[a] + t * (d[b] - d[a]) + (V[b] - V[a]) * dt;
      const dz = d[a + 2] + t * (d[b + 2] - d[a + 2]) + (V[b + 2] - V[a + 2]) * dt;
      s += p.gx * dx + p.gz * dz;
    }
    return s;
  }
  function srednia(V, l, os) { let s = 0; for (let i = 0; i < l.length; i++) s += V[l[i] * 3 + os]; return s / l.length; }

  // pomiar: m (wymiary w cm), y (wysokości linii nad podłogą), ot (otoczki), opcjonalnie jakobian dla zmiennych zm
  function pomiar(M, V, S, wth, zJakobianem, zm) {
    let iP = M.podeszwy[0], iG = M.gora[0];
    for (let i = 0; i < M.podeszwy.length; i++) if (V[M.podeszwy[i] * 3 + 1] < V[iP * 3 + 1]) iP = M.podeszwy[i];
    for (let i = 0; i < M.gora.length; i++) if (V[M.gora[i] * 3 + 1] > V[iG * 3 + 1]) iG = M.gora[i];
    const pod = V[iP * 3 + 1], gor = V[iG * 3 + 1];
    const Y = {};
    LINIE.forEach(function (n) { Y[n] = srednia(V, M.pier[n], 1) + M.przes[n]; });
    // podbiust tuż pod biustem: gdy pierś opada poniżej pierścienia, linia schodzi pod jej najniższy punkt
    let iPi = M.piers[0];
    for (let i = 0; i < M.piers.length; i++) if (V[M.piers[i] * 3 + 1] < V[iPi * 3 + 1]) iPi = M.piers[i];
    const podPiersia = V[iPi * 3 + 1] - M.podPiersia < Y.podbiust;
    if (podPiersia) Y.podbiust = V[iPi * 3 + 1] - M.podPiersia;
    const ug = wth ? 0 : M.ulamek;
    Y.biodraGorne = wth ? Y.talia - wth : Y.talia - ug * (Y.talia - Y.biodra);
    const kol = (S[M.kolano[0] * 3 + 1] + S[M.kolano[1] * 3 + 1]) / 2, kos = (S[M.kostka[0] * 3 + 1] + S[M.kostka[1] * 3 + 1]) / 2;
    const kt = M.krawedzieBezPiersi;
    const OT = {biust: otoczka(M, V, Y.biust), podbiust: otoczka(M, V, Y.podbiust), talia: otoczka(M, V, Y.talia, kt),
      biodraGorne: otoczka(M, V, Y.biodraGorne, kt), biodra: otoczka(M, V, Y.biodra, kt)};
    const m = {chest: OT.biust.obwod, underbust: OT.podbiust.obwod, waist: OT.talia.obwod, hips: OT.biodraGorne.obwod, seat: OT.biodra.obwod,
      height: gor - pod, waistToFloor: Y.talia - pod, waistToSeat: Y.talia - Y.biodra, waistToHips: Y.talia - Y.biodraGorne, waistToKnee: Y.talia - kol};
    const wynik = {m: m, Y: Y, pod: pod, kol: kol, kos: kos, OT: OT};
    if (zJakobianem) {
      const J = {};
      KLUCZE.forEach(function (k) { J[k] = new Float64Array(zm.length); });
      zm.forEach(function (k, j) {
        const d = M.D[k], ds = M.DS[k];
        const dt = M.dLinii.talia[k], dsd = M.dLinii.biodra[k];
        const dbg = wth ? dt : dt - ug * (dt - dsd);
        const dpod = d[iP * 3 + 1], dgor = d[iG * 3 + 1], dkol = (ds[M.kolano[0] * 3 + 1] + ds[M.kolano[1] * 3 + 1]) / 2;
        J.chest[j] = dObwod(V, d, OT.biust, M.dLinii.biust[k]);
        J.underbust[j] = dObwod(V, d, OT.podbiust, podPiersia ? d[iPi * 3 + 1] : M.dLinii.podbiust[k]);
        J.waist[j] = dObwod(V, d, OT.talia, dt);
        J.hips[j] = dObwod(V, d, OT.biodraGorne, dbg);
        J.seat[j] = dObwod(V, d, OT.biodra, dsd);
        J.height[j] = dgor - dpod; J.waistToFloor[j] = dt - dpod; J.waistToSeat[j] = dt - dsd;
        J.waistToHips[j] = dt - dbg; J.waistToKnee[j] = dt - dkol;
      });
      wynik.J = J;
    }
    return wynik;
  }

  // ---------------------------------------------------------------- dopasowanie
  function liczba(v) {
    if (typeof v === 'string') v = parseFloat(v.replace(',', '.').replace(/\s/g, ''));
    return typeof v === 'number' && isFinite(v) && v > 0 ? v : null;
  }
  // rozwiązanie Q_ff x_f = r (Cholesky; Q dodatnio określona dzięki priorowi)
  function cholesky(Q, n, f, r) {
    const m = f.length, L = new Float64Array(m * m), y = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j <= i; j++) {
        let s = Q[f[i] * n + f[j]];
        for (let k = 0; k < j; k++) s -= L[i * m + k] * L[j * m + k];
        L[i * m + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * m + j];
      }
    }
    for (let i = 0; i < m; i++) { let s = r[i]; for (let k = 0; k < i; k++) s -= L[i * m + k] * y[k]; y[i] = s / L[i * m + i]; }
    for (let i = m - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < m; k++) s -= L[k * m + i] * y[k]; y[i] = s / L[i * m + i]; }
    return y;
  }
  // min ½xᵀQx − cᵀx przy lo ≤ x ≤ hi (lo ≤ 0 ≤ hi): metoda zbioru aktywnego, start z x = 0
  function qp(Q, c, n, lo, hi) {
    const x = new Float64Array(n), stala = new Int8Array(n);   // 0 wolna, −1 na lo, +1 na hi
    for (let it = 0; it < 4 * n + 10; it++) {
      const f = []; for (let j = 0; j < n; j++) if (!stala[j]) f.push(j);
      const r = f.map(function (j) { let s = c[j]; for (let i = 0; i < n; i++) if (stala[i]) s -= Q[j * n + i] * x[i]; return s; });
      const xf = f.length ? cholesky(Q, n, f, r) : [];
      // krok w stronę rozwiązania aż do pierwszej granicy
      let al = 1, kto = -1, gdzie = 0;
      f.forEach(function (j, i) {
        const d = xf[i] - x[j];
        if (d < 0 && x[j] + d < lo[j]) { const t = (lo[j] - x[j]) / d; if (t < al) { al = t; kto = j; gdzie = -1; } }
        if (d > 0 && x[j] + d > hi[j]) { const t = (hi[j] - x[j]) / d; if (t < al) { al = t; kto = j; gdzie = 1; } }
      });
      f.forEach(function (j, i) { x[j] += al * (xf[i] - x[j]); });
      if (kto >= 0) { x[kto] = gdzie < 0 ? lo[kto] : hi[kto]; stala[kto] = gdzie; continue; }
      // optimum na zbiorze wolnym: zwolnij zmienną, której gradient ciągnie od granicy
      let naj = -1, gmax = 1e-10;
      for (let j = 0; j < n; j++) {
        if (!stala[j]) continue;
        let gr = -c[j]; for (let i = 0; i < n; i++) gr += Q[j * n + i] * x[i];
        const sila = stala[j] < 0 ? -gr : gr;
        if (sila > gmax) { gmax = sila; naj = j; }
      }
      if (naj < 0) break;
      stala[naj] = 0;
    }
    return x;
  }

  function zbuduj(Mp, wymiary) {
    const M = Mp.czesc;
    const t0 = (g.performance || Date).now();
    const zad = {}, pominiete = [];
    Object.keys(wymiary || {}).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      const v = liczba(wymiary[k]); if (v === null) return;
      if (KLUCZE.indexOf(k) >= 0) zad[k] = v; else pominiete.push(k);
    });
    const wth = zad.waistToHips || null;
    const cele = Object.keys(SIG).filter(function (k) { return k in zad; });
    const nm = cele.length, sig = cele.map(function (k) { return SIG[k]; }), dl = cele.map(function (k) { return HUBER / SIG[k]; });
    const a = new Float64Array(M.nk);
    let V = mieszaj(M, a), S = mieszajStawy(M, a);
    const koszt = function (a, P) {
      let c = 0;
      for (let i = 0; i < nm; i++) { const r = Math.abs((P.m[cele[i]] - zad[cele[i]]) / sig[i]); c += r <= dl[i] ? r * r : 2 * dl[i] * r - dl[i] * dl[i]; }
      for (let k = 0; k < M.nk; k++) c += (a[k] / M.tau[k]) * (a[k] / M.tau[k]);
      return c;
    };
    let zm = [];
    let P = pomiar(M, V, S, wth, false), c = koszt(a, P), it = 0;
    const Vn = new Float32Array(M.nv * 3);
    for (; it < ITERACJE && nm > 0; it++) {
      // kandydaci: strona aktywna pary albo obie strony pary stojącej w zerze
      const kand = [];
      M.pary.forEach(function (p) {
        if (p.plus >= 0 && a[p.plus] > 0) kand.push(p.plus);
        else if (p.minus >= 0 && a[p.minus] > 0) kand.push(p.minus);
        else { if (p.plus >= 0) kand.push(p.plus); if (p.minus >= 0) kand.push(p.minus); }
      });
      const nc = kand.length;
      P = pomiar(M, V, S, wth, true, kand);
      // model kwadratowy (IRLS dla kosztu Hubera): Q = JᵀWJ/σ² + prior, cc = −½ gradient
      const Qc = new Float64Array(nc * nc), ccc = new Float64Array(nc);
      for (let i = 0; i < nm; i++) {
        const k = cele[i], r = (P.m[k] - zad[k]) / sig[i], w = Math.abs(r) <= dl[i] ? 1 : dl[i] / Math.abs(r), Jk = P.J[k];
        for (let p = 0; p < nc; p++) {
          const jp = Jk[p] / sig[i];
          ccc[p] -= w * jp * r;
          for (let q = 0; q < nc; q++) Qc[p * nc + q] += w * jp * Jk[q] / sig[i];
        }
      }
      for (let p = 0; p < nc; p++) { const t2 = 1 / (M.tau[kand[p]] * M.tau[kand[p]]); Qc[p * nc + p] += t2; ccc[p] -= a[kand[p]] * t2; }
      // para w zerze rusza tylko w jedną stronę: tę, w którą koszt spada najszybciej (żadna, gdy obie go podnoszą)
      const wyb = [];
      M.pary.forEach(function (p) {
        const ip = kand.indexOf(p.plus), im = kand.indexOf(p.minus);
        if (ip >= 0 && im >= 0) {
          const sp = ccc[ip] / Math.sqrt(Qc[ip * nc + ip]), sm = ccc[im] / Math.sqrt(Qc[im * nc + im]);
          if (sp > 0 || sm > 0) wyb.push(sp >= sm ? ip : im);
        } else if (ip >= 0) { if (a[p.plus] > 0 || ccc[ip] > 0) wyb.push(ip); }
        else if (im >= 0) { if (a[p.minus] > 0 || ccc[im] > 0) wyb.push(im); }
      });
      zm = wyb.map(function (p) { return kand[p]; });
      const n = wyb.length;
      if (!n) break;
      const Q = new Float64Array(n * n), cc = new Float64Array(n), lo = new Float64Array(n), hi = new Float64Array(n);
      for (let p = 0; p < n; p++) {
        cc[p] = ccc[wyb[p]]; lo[p] = -a[zm[p]]; hi[p] = 1 - a[zm[p]];
        for (let q = 0; q < n; q++) Q[p * n + q] = Qc[wyb[p] * nc + wyb[q]];
      }
      const d = qp(Q, cc, n, lo, hi);
      const an = Float64Array.from(a);
      for (let p = 0; p < n; p++) an[zm[p]] = Math.min(1, Math.max(0, a[zm[p]] + d[p]));
      // przeszukiwanie wzdłuż kroku: koszt musi zmaleć
      let krok = 1, ak = null, Pk = null, ck = Infinity, Vk = null, Sk = null;
      for (;;) {
        ak = new Float64Array(M.nk);
        for (let k = 0; k < M.nk; k++) ak[k] = a[k] + krok * (an[k] - a[k]);
        Vk = mieszaj(M, ak, Vn); Sk = mieszajStawy(M, ak); Pk = pomiar(M, Vk, Sk, wth, false); ck = koszt(ak, Pk);
        if (ck < c || krok < 0.06) break;
        krok *= 0.5;
      }
      if (ck >= c) break;
      let zmiana = 0; for (let k = 0; k < M.nk; k++) zmiana = Math.max(zmiana, Math.abs(ak[k] - a[k]));
      a.set(ak); V = Float32Array.from(Vk); S = Sk; P = Pk; const spadek = c - ck; c = ck;
      if (zmiana < 2e-3 || spadek < 1e-4) { it++; break; }
    }
    // wynik z pełnej siatki: wymiary zmierzone na tym, co dostaje strona
    const Vp = mieszaj(Mp, a), Sp = mieszajStawy(Mp, a), Pp = pomiar(Mp, Vp, Sp, wth, false);
    return wynik(Mp, Vp, Sp, Pp, a, zad, pominiete, it, (g.performance || Date).now() - t0, P.m);
  }

  function zaokr(o) { const w = {}; Object.keys(o).forEach(function (k) { w[k] = Math.round(o[k] * 100) / 100; }); return w; }

  function wynik(M, V, S, P, a, zad, pominiete, it, ms, mWycinka) {
    // podłoga na Y = 0, środek przekroju talii (środek pola otoczki taśmy) w X = 0, Z = 0
    const ot = P.OT.talia, n = ot.ids.length;
    let pole = 0, sx = 0, sz = 0;
    for (let k = 0; k < n; k++) {
      const p = ot.ids[k], q = ot.ids[(k + 1) % n], cr = ot.x[p] * ot.z[q] - ot.x[q] * ot.z[p];
      pole += cr; sx += (ot.x[p] + ot.x[q]) * cr; sz += (ot.z[p] + ot.z[q]) * cr;
    }
    if (Math.abs(pole) > 1e-9) { sx /= 3 * pole; sz /= 3 * pole; } else { sx = srednia(V, M.pier.talia, 0); sz = srednia(V, M.pier.talia, 2); }
    const sy = P.pod;
    const poz = new Float32Array(M.nv * 3);
    for (let i = 0; i < M.nv; i++) { poz[i * 3] = V[i * 3] - sx; poz[i * 3 + 1] = V[i * 3 + 1] - sy; poz[i * 3 + 2] = V[i * 3 + 2] - sz; }
    const ind = M.ind16, nor = new Float32Array(M.nv * 3);
    for (let t = 0; t < ind.length; t += 3) {
      const i = ind[t] * 3, j = ind[t + 1] * 3, k = ind[t + 2] * 3;
      const ax = poz[j] - poz[i], ay = poz[j + 1] - poz[i + 1], az = poz[j + 2] - poz[i + 2];
      const bx = poz[k] - poz[i], by = poz[k + 1] - poz[i + 1], bz = poz[k + 2] - poz[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      nor[i] += nx; nor[i + 1] += ny; nor[i + 2] += nz; nor[j] += nx; nor[j + 1] += ny; nor[j + 2] += nz; nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz;
    }
    for (let i = 0; i < nor.length; i += 3) {
      const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
    }
    const m = zaokr(P.m), odch = {};
    Object.keys(zad).forEach(function (k) { odch[k] = Math.round((P.m[k] - zad[k]) * 100) / 100; });
    const r2 = function (v) { return Math.round(v * 100) / 100; };
    // linia: wysokość, obwód i wielokąt taśmy (otoczka przekroju, [x0, z0, x1, z1, …] w układzie wyniku)
    const linia = function (n, ot) {
      const o = new Float32Array(ot.ids ? ot.ids.length * 2 : 0);
      for (let i = 0; i < o.length / 2; i++) { o[i * 2] = ot.x[ot.ids[i]] - sx; o[i * 2 + 1] = ot.z[ot.ids[i]] - sz; }
      return {y: r2(P.Y[n] - sy), obwod: r2(ot.obwod), otoczka: o};
    };
    const wagi = {};
    M.pary.forEach(function (p) {
      const w = (p.plus >= 0 ? a[p.plus] : 0) - (p.minus >= 0 ? a[p.minus] : 0);
      wagi[p.id] = Math.round(w * 1000) / 1000;
    });
    const stawy = {};
    M.meta.stawy.forEach(function (n, i) { stawy[n] = [r2(S[i * 3] - sx), r2(S[i * 3 + 1] - sy), r2(S[i * 3 + 2] - sz)]; });
    return {
      pozycje: poz, indeksy: Uint32Array.from(ind), indeksy16: Uint16Array.from(ind), normalne: nor,
      linie: {biust: linia('biust', P.OT.biust), podbiust: linia('podbiust', P.OT.podbiust), talia: linia('talia', P.OT.talia),
        biodraGorne: linia('biodraGorne', P.OT.biodraGorne), biodra: linia('biodra', P.OT.biodra), kolano: {y: r2(P.kol - sy)}, kostka: {y: r2(P.kos - sy)}},
      zmierzone: m, odchylenia: odch, pominiete: pominiete, wagi: wagi, stawy: stawy, iteracje: it, czasMs: Math.round(ms * 10) / 10,
      _wycinek: mWycinka,   // do testów: te same wymiary policzone na wycinku w ostatnim kroku dopasowania
    };
  }

  function zWymiarowProfilu(profil) {
    let p = profil;
    if (!p) { const S = g.PomiaryStore; p = S && S.getActiveProfile ? S.getActiveProfile() : null; }
    if (!p || !p.wartosci) return null;
    const w = {};
    Object.keys(p.wartosci).forEach(function (k) { const v = liczba(p.wartosci[k]); if (v !== null) w[k] = v; });
    return w;
  }

  g.Awatar = {wczytaj: wczytaj, zWymiarowProfilu: zWymiarowProfilu, PLIK: PLIK};
})(typeof window !== 'undefined' ? window : globalThis);
