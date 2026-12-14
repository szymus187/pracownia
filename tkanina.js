/* =====================================================================
   Pracownia: silnik Przymierzalni 3D (window.Tkanina, w Node też self.Tkanina).
   Tkanina z części wykroju („Wykrój 3D v1”) uszyta na awatarze: siatka trójkątów w obrysie każdej części,
   ułożenie części wokół ciała (przód, tył, boki), szycie (szwy zbliżają się do zera, potem stałe połączenie),
   przypięcie pasa do linii ciała, fizyka PBD/XPBD z kolizjami z prostymi bryłami ciała (plastry otoczek), mapy dopasowania.
   Liczy na rzadkiej siatce w Web Workerze (tkanina-worker.js, część 13) do spoczynku, strona rysuje siatkę podzieloną
   (część 11) i dostaje wynik przez Szwalnię (część 12). Bez DOM: ten sam plik działa na stronie, w Workerze i w Node
   (testy). Opis API i mapowania karty: ARCHITEKTURA.md 4.22.

   Jednostki: na zewnątrz cm (wykrój, awatar, linie, pomiary), oś Y w górę, 0 = podłoga, awatar patrzy w +Z,
   lewy bok awatara w +X. W środku symulacji metry, kilogramy i sekundy (sim.p w metrach).
   ===================================================================== */
'use strict';
(function (glob) {

const G = 9.81;
const DT = 1 / 120;
// Korekta zginania trójkami punktów (z próby): przy ostrym zgięciu na rzadkiej siatce energia trójki rośnie wolniej
// niż w ciągłej tkaninie; bez korekty tkaniny tworzą podobnie drobne fałdy. Dobrane na oko, nie zmierzone.
const KOREKTA_ZGINANIA = 3;
const T_PRZYPIECIA = 0.3;      // s: pas dochodzi do linii ciała
const T_SZYCIA = 0.5;          // s: szwy zbliżają się do zera, potem stałe połączenie
const LIMIT_CZASU = 15;        // s symulacji: dłużej nie czekamy na spoczynek
// spoczynek po ruchu widocznym: okno 0,25 s, średnie przesunięcie punktu poniżej 0,8 mm i 99 % punktów poniżej 4 mm
const KROKI_OKNA = 30, RUCH_SR = 0.0008, RUCH_MAX = 0.004;

/* ---------- 1. Karta tkaniny → parametry symulacji ----------
   Jedno mapowanie dla wszystkich kart z tkaniny.json (pola drape 1–5, rozciagliwosc 0–3, gramatura [min, max], polysk 1–5):
   - masa [kg/m²] = środek gramatury / 1000; bez gramatury: mediana środków kart o tym samym drape (dane z atlasu),
   - zginanie B [N·m]: skala logarytmiczna drape 1 → 1e-4 (sztywny denim z próby), drape 5 → 1,5e-6 (jedwab z próby),
   - ścinanie G [N/m]: drape 1 → 250, drape 5 → 25 (te same punkty z próby),
   - rozciąganie [N/m] i granica rozciągnięcia z rozciagliwosc: 0 → nierozciągliwa (więz sztywny), 5 % zapasu;
     1 → 600 N/m, 10 %; 2 → 150 N/m, 30 %; 3 → 50 N/m, 60 %,
   - tarcie o ciało z połysku: 0,55 − 0,08 × (połysk − 1), opór powietrza 0,085 / masa (lżejsza wolniej opada),
   - odstęp od skóry (kolizja) 2,5 mm + 2 mm × masa: trochę większy niż prawdziwa grubość (błąd pola odległości do ok. 1 mm),
     a mały, bo każdy milimetr dodaje 6 mm do obwodu ciała pod tkaniną. */
const SLOWA_DRAPE = ['', 'trzyma kształt', 'lekko odstaje', 'układa się miękko', 'miękko spływa', 'płynie i lgnie do ciała'];
const SLOWA_ROZ = ['nie rozciąga się', 'lekko się rozciąga', 'rozciąga się', 'bardzo się rozciąga'];
const ROZC_K = [Infinity, 600, 150, 50];
const ROZC_GRANICA = [1.05, 1.1, 1.3, 1.6];
const ZGIN_SZTYWNA = 1e-4, ZGIN_LEJACA = 1.5e-6, SCIN_SZTYWNA = 250, SCIN_LEJACA = 25;

const liczba = (v, min, max, dom) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : dom; };
const loglin = (a, b, t) => Math.exp(Math.log(a) + t * (Math.log(b) - Math.log(a)));
function srodekGramatury(k) {
  const g = k && k.gramatura;
  if (Array.isArray(g) && g.length === 2 && g.every((x) => Number.isFinite(+x) && +x > 0)) return (+g[0] + +g[1]) / 2;
  return null;
}
function gramatura(karta, karty) {
  const g = srodekGramatury(karta);
  if (g) return {g, zrodlo: 'karta'};
  const d = Math.round(liczba(karta && karta.drape, 1, 5, 3));
  const w = (karty || []).filter((k) => k !== karta && Math.round(+k.drape) === d).map(srodekGramatury).filter(Boolean).sort((a, b) => a - b);
  if (w.length) return {g: w[w.length >> 1], zrodlo: 'mediana'};
  return {g: 150, zrodlo: 'brak'};
}
function parametryZKarty(karta, karty) {
  const d = liczba(karta && karta.drape, 1, 5, 3), r = Math.round(liczba(karta && karta.rozciagliwosc, 0, 3, 0));
  const pol = liczba(karta && karta.polysk, 1, 5, 2), gr = gramatura(karta, karty), masa = gr.g / 1000, t = (d - 1) / 4;
  return {
    masa, sztywnoscRozciagania: ROZC_K[r], sztywnoscZginania: loglin(ZGIN_SZTYWNA, ZGIN_LEJACA, t), granicaRozciagniecia: ROZC_GRANICA[r],
    sztywnoscScinania: loglin(SCIN_SZTYWNA, SCIN_LEJACA, t), tarcie: 0.55 - 0.08 * (pol - 1),
    opor: Math.min(2.5, Math.max(0.15, 0.085 / masa)), grubosc: 0.0025 + 0.002 * masa,
    drape: d, rozciagliwosc: r, gramatura: gr.g, gramaturaZ: gr.zrodlo,
  };
}
const krotkaNazwa = (k) => String((k && k.pl) || 'Tkanina').replace(/\s*\([^)]*\)/g, '').split(',')[0].trim();
// „Denim: trzyma kształt, nie rozciąga się, 350 g/m²” (słowa z pól karty, bez przymiotników z rodzajem)
function opisKarty(karta, karty) {
  const p = parametryZKarty(karta, karty), g = Math.round(p.gramatura);
  return krotkaNazwa(karta) + ': ' + SLOWA_DRAPE[Math.round(p.drape)] + ', ' + SLOWA_ROZ[p.rozciagliwosc] +
    (p.gramaturaZ === 'karta' ? ', ' + g + ' g/m²' : ', ok. ' + g + ' g/m² (z podobnych tkanin)');
}

/* ---------- 2. Geometria 2D ---------- */
function polePodpisane(xs, ys, n) { let s = 0; for (let i = 0, j = n - 1; i < n; j = i++) s += xs[j] * ys[i] - xs[i] * ys[j]; return s / 2; }
function wSrodku(x, y, xs, ys, n) {
  let w = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    if ((ys[i] > y) !== (ys[j] > y) && x < (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]) + xs[i]) w = !w;
  }
  return w;
}
function odlOdcinka2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + t * dx - px, ey = ay + t * dy - py; return ex * ex + ey * ey;
}
// okrąg najmniejszych kwadratów (Kåsa); null, gdy punkty leżą prawie na prostej
function okrag(pts) {
  const n = pts.length; if (n < 3) return null;
  let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of pts) { const u = p[0] - mx, v = p[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
  const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-9 * (suu + svv) * (suu + svv) + 1e-12) return null;
  const a = (suuu + suvv) / 2, b = (svvv + svuu) / 2;
  const uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
  return {x: uc + mx, y: vc + my, r: Math.sqrt(uc * uc + vc * vc + (suu + svv) / n)};
}

/* ---------- 3. Triangulacja Delaunaya (Bowyer–Watson, szukanie trójkąta marszem) ---------- */
function delaunay(X, Y, n) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { if (X[i] < x0) x0 = X[i]; if (X[i] > x1) x1 = X[i]; if (Y[i] < y0) y0 = Y[i]; if (Y[i] > y1) y1 = Y[i]; }
  const d = Math.max(x1 - x0, y1 - y0, 1e-9) * 30, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const px = new Float64Array(n + 3), py = new Float64Array(n + 3);
  px.set(X.subarray ? X.subarray(0, n) : X.slice(0, n)); py.set(Y.subarray ? Y.subarray(0, n) : Y.slice(0, n));
  px[n] = mx - d; py[n] = my - d; px[n + 1] = mx + d; py[n + 1] = my - d; px[n + 2] = mx; py[n + 2] = my + d;
  let cap = 2 * n + 64;
  let tv = new Int32Array(3 * cap), tn = new Int32Array(3 * cap), cx = new Float64Array(cap), cy = new Float64Array(cap), r2 = new Float64Array(cap);
  let zyje = new Uint8Array(cap), znak = new Int32Array(cap);
  const wolne = []; let nt = 0;
  const startW = new Int32Array(n + 3).fill(-1), startZnak = new Int32Array(n + 3);
  function powieksz() {
    const c2 = cap * 2, r = (a, k) => { const b = new a.constructor(k); b.set(a); return b; };
    tv = r(tv, 3 * c2); tn = r(tn, 3 * c2); cx = r(cx, c2); cy = r(cy, c2); r2 = r(r2, c2); zyje = r(zyje, c2); znak = r(znak, c2); cap = c2;
  }
  function nowy(a, b, c) {
    let t; if (wolne.length) t = wolne.pop(); else { if (nt >= cap) powieksz(); t = nt++; }
    tv[3 * t] = a; tv[3 * t + 1] = b; tv[3 * t + 2] = c; tn[3 * t] = tn[3 * t + 1] = tn[3 * t + 2] = -1; zyje[t] = 1; znak[t] = 0;
    const ax = px[a], ay = py[a], bx = px[b], by = py[b], qx = px[c], qy = py[c];
    const dd = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by));
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = qx * qx + qy * qy;
    const ux = (a2 * (by - qy) + b2 * (qy - ay) + c2 * (ay - by)) / dd, uy = (a2 * (qx - bx) + b2 * (ax - qx) + c2 * (bx - ax)) / dd;
    cx[t] = ux; cy[t] = uy; r2[t] = (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy);
    return t;
  }
  const orient = (a, b, x, y) => (px[b] - px[a]) * (y - py[a]) - (py[b] - py[a]) * (x - px[a]);
  nowy(n, n + 1, n + 2);
  let ostatni = 0, nr = 0;
  const stos = [], zle = [], brzeg = [];
  for (let i = 0; i < n; i++) {
    const x = px[i], y = py[i];
    // marsz do trójkąta z punktem
    let t = ostatni, krokow = 0;
    while (true) {
      let dalej = -1;
      for (let s = 0; s < 3; s++) {
        const k = (s + krokow) % 3, a = tv[3 * t + (k + 1) % 3], b = tv[3 * t + (k + 2) % 3];
        if (orient(a, b, x, y) < 0) { dalej = tn[3 * t + k]; break; }
      }
      if (dalej < 0) break;
      t = dalej;
      if (++krokow > 20000) { t = -1; for (let u = 0; u < nt; u++) if (zyje[u] && (x - cx[u]) ** 2 + (y - cy[u]) ** 2 < r2[u]) { t = u; break; } break; }
    }
    if (t < 0) continue;
    // wnęka: trójkąty, których okrąg opisany zawiera punkt
    nr++; zle.length = 0; stos.length = 0; stos.push(t); znak[t] = nr;
    while (stos.length) {
      const u = stos.pop(); zle.push(u);
      for (let k = 0; k < 3; k++) {
        const v = tn[3 * u + k];
        if (v >= 0 && znak[v] !== nr && zyje[v]) {
          znak[v] = -nr;   // odwiedzony
          if ((x - cx[v]) ** 2 + (y - cy[v]) ** 2 < r2[v] * (1 - 1e-12)) { znak[v] = nr; stos.push(v); }
        }
      }
    }
    brzeg.length = 0;
    for (const u of zle) for (let k = 0; k < 3; k++) {
      const v = tn[3 * u + k];
      if (v < 0 || znak[v] !== nr) brzeg.push(tv[3 * u + (k + 1) % 3], tv[3 * u + (k + 2) % 3], v, u);
    }
    for (const u of zle) zyje[u] = 0;
    const nowe = [];
    for (let e = 0; e < brzeg.length; e += 4) {
      const a = brzeg[e], b = brzeg[e + 1], v = brzeg[e + 2], stary = brzeg[e + 3];
      const T = nowy(a, b, i); nowe.push(T);
      tn[3 * T + 2] = v;
      if (v >= 0) for (let k = 0; k < 3; k++) if (tn[3 * v + k] === stary) { tn[3 * v + k] = T; break; }
      startW[a] = T; startZnak[a] = nr;
    }
    for (const T of nowe) {
      const b = tv[3 * T + 1];
      if (startZnak[b] === nr) { const T1 = startW[b]; tn[3 * T] = T1; tn[3 * T1 + 1] = T; }
    }
    for (const u of zle) wolne.push(u);   // sloty zwalniane dopiero po połączeniu nowych trójkątów
    ostatni = nowe.length ? nowe[nowe.length - 1] : 0;
  }
  const wyn = [];
  for (let t = 0; t < nt; t++) {
    if (!zyje[t]) continue;
    const a = tv[3 * t], b = tv[3 * t + 1], c = tv[3 * t + 2];
    if (a >= n || b >= n || c >= n) continue;
    wyn.push(a, b, c);
  }
  return wyn;
}

/* ---------- 4. Ciało: bryły do zderzeń (plastry otoczek), przekroje, obrys, dokładna odległość do pomiarów ---------- */
function najblizszyNaTrojkacie(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, out) {
  // Ericson, „Real-Time Collision Detection” 5.1.5; out = [qx, qy, qz, u, v, w]
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { out[0] = ax; out[1] = ay; out[2] = az; out[3] = 1; out[4] = 0; out[5] = 0; return; }
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { out[0] = bx; out[1] = by; out[2] = bz; out[3] = 0; out[4] = 1; out[5] = 0; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); out[0] = ax + v * abx; out[1] = ay + v * aby; out[2] = az + v * abz; out[3] = 1 - v; out[4] = v; out[5] = 0; return; }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) { out[0] = cx; out[1] = cy; out[2] = cz; out[3] = 0; out[4] = 0; out[5] = 1; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); out[0] = ax + w * acx; out[1] = ay + w * acy; out[2] = az + w * acz; out[3] = 1 - w; out[4] = 0; out[5] = w; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
    const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
    out[0] = bx + w * (cx - bx); out[1] = by + w * (cy - by); out[2] = bz + w * (cz - bz); out[3] = 0; out[4] = 1 - w; out[5] = w; return;
  }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  out[0] = ax + abx * v + acx * w; out[1] = ay + aby * v + acy * w; out[2] = az + abz * v + acz * w; out[3] = 1 - v - w; out[4] = v; out[5] = w;
}

// awatar {pozycje (cm), indeksy, normalne?, linie (cm), stawy? (cm), reka?} → ciało do symulacji (metry).
// Zderzenia nie liczą się z siatką, tylko z prostymi bryłami (`bryly`, niżej): plastry co 1 cm, w każdym plastrze otoczka
// wypukła każdego spójnego kawałka przekroju (tułów, każda noga, każda ręka osobno, jak taśma krawiecka) zapisana jako
// promień od środka w 64 kierunkach. Ładna siatka awatara jest tylko do rysowania, do układania części (obrys) i do
// pomiarów (dokładna odległość, przenikanie). Ciężkie części (bryły, kubełki, pasy przekrojów) liczą się przy pierwszym
// użyciu, więc wywołanie na stronie, która tylko rysuje i mierzy taśmą, jest tanie.
function cialo(aw) {
  const nv = (aw.pozycje.length / 3) | 0, nt = (aw.indeksy.length / 3) | 0;
  const V = new Float32Array(3 * nv); for (let i = 0; i < 3 * nv; i++) V[i] = aw.pozycje[i] * 0.01;
  const I = aw.indeksy instanceof Uint32Array ? aw.indeksy : Uint32Array.from(aw.indeksy);
  // normalne wierzchołków (ważone polem), gdy awatar ich nie podał (znak dokładnej odległości)
  let N = null;
  if (aw.normalne && aw.normalne.length === 3 * nv) { N = new Float32Array(3 * nv); for (let i = 0; i < 3 * nv; i++) N[i] = aw.normalne[i]; }
  else {
    N = new Float32Array(3 * nv);
    for (let t = 0; t < nt; t++) {
      const a = 3 * I[3 * t], b = 3 * I[3 * t + 1], c = 3 * I[3 * t + 2];
      const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; }
    }
    for (let i = 0; i < nv; i++) { const l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1; N[3 * i] /= l; N[3 * i + 1] /= l; N[3 * i + 2] /= l; }
  }
  const L = aw.linie || {}, lin = {};
  for (const k of Object.keys(L)) if (L[k] && Number.isFinite(+L[k].y)) lin[k] = {y: +L[k].y * 0.01, obwod: Number.isFinite(+L[k].obwod) ? +L[k].obwod * 0.01 : null};
  const stawy = {};
  for (const [k, v] of Object.entries(aw.stawy || {})) if (Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(+x))) stawy[k] = [v[0] * 0.01, v[1] * 0.01, v[2] * 0.01];
  let ymaxV = -Infinity, yminV = Infinity; for (let i = 0; i < nv; i++) { const y = V[3 * i + 1]; if (y > ymaxV) ymaxV = y; if (y < yminV) yminV = y; }
  const tyMin = new Float32Array(nt), tyMax = new Float32Array(nt);
  for (let t = 0; t < nt; t++) {
    const a = V[3 * I[3 * t] + 1], b = V[3 * I[3 * t + 1] + 1], c = V[3 * I[3 * t + 2] + 1];
    tyMin[t] = Math.min(a, b, c); tyMax[t] = Math.max(a, b, c);
  }
  const reka = aw.reka && aw.reka.length === nv ? aw.reka : null;
  // źródło do Workera (Szwalnia wysyła je raz na ciało): tylko to, czego potrzebuje `cialo`
  const zrodlo = {pozycje: aw.pozycje, indeksy: aw.indeksy, normalne: aw.normalne || null, linie: aw.linie || {}, stawy: aw.stawy || {}, reka: reka};
  const C = {V, I, N, nv, nt, linie: lin, stawy, reka, zrodlo, tyMin, tyMax, wzrost: ymaxV, yMin: yminV,
    pasmo: ODL_DALEKO, obrysy: new Map(), _pasY: null, _kubly: null, _B: null,
    // kubełki Y trójkątów bez rąk do przekrojów (co 1 cm), kubełki 4 cm do dokładnej odległości, bryły do zderzeń
    get pasY() { return this._pasY || (this._pasY = pasyPrzekrojow(this)); },
    get kubly() { return this._kubly || (this._kubly = kubelki(this)); },
    get B() { return this._B || (this._B = zbudujBryly(this)); }};
  // promień, poza którym przekrój to ręce (środek przekroju dalej od osi niż 1,3 × promień bioder)
  const ob = (lin.biodra && lin.biodra.obwod) || (lin.talia && lin.talia.obwod) || 0.95;
  C.rReka = 1.3 * ob / (2 * Math.PI);
  return C;
}
const bezRekiT = (C, t) => C.reka ? !(C.reka[C.I[3 * t]] || C.reka[C.I[3 * t + 1]] || C.reka[C.I[3 * t + 2]]) : true;
function pasyPrzekrojow(C) {
  const pasY = new Map();
  for (let t = 0; t < C.nt; t++) { if (!bezRekiT(C, t)) continue; for (let b = Math.floor(C.tyMin[t] / 0.01); b <= Math.floor(C.tyMax[t] / 0.01); b++) { let l = pasY.get(b); if (!l) pasY.set(b, l = []); l.push(t); } }
  return pasY;
}
// kubełki trójkątów 4 cm do dokładnej odległości (pomiar przenikania), całe ciało (sukienka i koszula też się zmierzą)
function kubelki(C) {
  const V = C.V, I = C.I, kb = 0.04, y0 = C.yMin - 0.03, y1 = C.wzrost + 0.03;
  let x0 = Infinity, z0 = Infinity;
  for (let i = 0; i < C.nv; i++) { if (V[3 * i] < x0) x0 = V[3 * i]; if (V[3 * i + 2] < z0) z0 = V[3 * i + 2]; }
  const K = {mapa: new Map(), kb, ox: x0 - kb, oy: y0, oz: z0 - kb, kx: 1024, ky: 1024};
  for (let t = 0; t < C.nt; t++) {
    if (C.tyMax[t] < y0 || C.tyMin[t] > y1) continue;
    const ia = 3 * I[3 * t], ib = 3 * I[3 * t + 1], ic = 3 * I[3 * t + 2];
    const xi0 = Math.floor((Math.min(V[ia], V[ib], V[ic]) - K.ox) / kb), xi1 = Math.floor((Math.max(V[ia], V[ib], V[ic]) - K.ox) / kb);
    const yi0 = Math.floor((C.tyMin[t] - K.oy) / kb), yi1 = Math.floor((C.tyMax[t] - K.oy) / kb);
    const zi0 = Math.floor((Math.min(V[ia + 2], V[ib + 2], V[ic + 2]) - K.oz) / kb), zi1 = Math.floor((Math.max(V[ia + 2], V[ib + 2], V[ic + 2]) - K.oz) / kb);
    for (let a = xi0; a <= xi1; a++) for (let b = yi0; b <= yi1; b++) for (let c = zi0; c <= zi1; c++) {
      const key = a + K.kx * (b + K.ky * c); let l = K.mapa.get(key); if (!l) K.mapa.set(key, l = []); l.push(t);
    }
  }
  return K;
}

/* Bryły do zderzeń. Plaster j leży na wysokości y0 + j · DY; w nim kawałki przekroju osobno dla ciała (trójkąty, które nie
   są całe w ręce) i dla rąk (całe w ręce, maska `reka`), każdy kawałek jako otoczka wypukła ze środkiem (cx, cz) i
   promieniem r(θ) w KIER kierunkach (θ = atan2(x − cx, z − cz)). Otoczka, bo tak mierzy taśma i tak leży tkanina: nie
   wchodzi w zagłębienia między pośladkami ani pod biustem. Odległość punktu: najmniejsza po kawałkach plastra
   (f = ρ − r(θ), podzielone przez |∇f|), liniowo między dwoma sąsiednimi plastrami; gradient z tych samych wzorów
   (składowa y z różnicy plastrów). Kawałki mają nazwy części ciała (SEGMENTY) ze stawów awatara: rękawy i nogawki
   mogą liczyć się tylko z ręką albo nogą (`odlegloscBryly(C, x, y, z, nazwa)`), a `bryly(C).segmenty` daje oś i
   promienie każdej części (kapsuła) do ułożenia rękawa albo nogawki wokół niej. */
const DY_BRYL = 0.01, KIER = 64, ODL_DALEKO = 0.05;
const SEGMENTY = ['tulow', 'biodra', 'glowa', 'udo.L', 'udo.R', 'lydka.L', 'lydka.R', 'stopa.L', 'stopa.R',
  'ramie.L', 'ramie.R', 'przedramie.L', 'przedramie.R', 'dlon.L', 'dlon.R', 'inne'];
function zbudujBryly(C) {
  const V = C.V, I = C.I, nt = C.nt, reka = C.reka;
  const y0 = C.yMin + 0.002, m = Math.max(2, Math.floor((C.wzrost - 0.002 - y0) / DY_BRYL) + 1);
  // trójkąty w plastrach: ciało i ręce osobno
  const wPl = [Array.from({length: m}, () => []), Array.from({length: m}, () => [])];
  for (let t = 0; t < nt; t++) {
    const g = reka && reka[I[3 * t]] && reka[I[3 * t + 1]] && reka[I[3 * t + 2]] ? 1 : 0;
    const j0 = Math.max(0, Math.ceil((C.tyMin[t] - y0) / DY_BRYL)), j1 = Math.min(m - 1, Math.floor((C.tyMax[t] - y0) / DY_BRYL));
    for (let j = j0; j <= j1; j++) wPl[g][j].push(t);
  }
  const st = C.stawy, sy = (k) => (st[k] ? st[k][1] : null);
  const yTalii = C.linie.talia ? C.linie.talia.y : C.wzrost * 0.62, yBiodra = st['biodro.L'] ? st['biodro.L'][1] : C.linie.biodra ? C.linie.biodra.y : yTalii - 0.2;
  const nazwa = (g, y, cx, ileCiala) => {
    const s = cx >= 0 ? '.L' : '.R';
    if (g === 1) {
      if (sy('lokiec' + s) == null) return 'inne';
      return y >= sy('lokiec' + s) ? 'ramie' + s : y >= (sy('nadgarstek' + s) == null ? -1 : sy('nadgarstek' + s)) ? 'przedramie' + s : 'dlon' + s;
    }
    if (sy('szyja') != null && y > sy('szyja')) return 'glowa';
    if (ileCiala >= 2 && y < yBiodra && sy('kolano.L') != null) return y >= sy('kolano' + s) ? 'udo' + s : y >= (sy('kostka' + s) || 0) ? 'lydka' + s : 'stopa' + s;
    return y >= yTalii ? 'tulow' : 'biodra';
  };
  const kaw = [], sStart = new Int32Array(m + 1);
  for (let j = 0; j < m; j++) {
    sStart[j] = kaw.length;
    const y = y0 + j * DY_BRYL;
    for (let g = 0; g < 2; g++) {
      if (!wPl[g][j].length) continue;
      const czesci = przekroj(V, I, y, wPl[g][j]).filter((k) => k.x.length >= 3);
      const duze = czesci.filter((k) => k.x.length >= 8).length;
      for (const k of czesci) {
        const ot = otoczka(k.x, k.z); if (ot.length < 3) continue;
        // środek: środek ciężkości wielokąta otoczki (zawsze w środku, bo otoczka jest wypukła)
        let A = 0, cx = 0, cz = 0; const n = ot.length;
        for (let i = 0; i < n; i++) { const a = ot[i], b = ot[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; A += c; cx += (a[0] + b[0]) * c; cz += (a[1] + b[1]) * c; }
        if (Math.abs(A) < 1e-8) continue;
        cx /= 3 * A; cz /= 3 * A;
        const r = new Float32Array(KIER); let rmax = 0, obw = 0;
        for (let i = 0; i < n; i++) obw += Math.hypot(ot[(i + 1) % n][0] - ot[i][0], ot[(i + 1) % n][1] - ot[i][1]);
        for (let q = 0; q < KIER; q++) {
          const th = 2 * Math.PI * q / KIER, dx = Math.sin(th), dz = Math.cos(th);
          let best = 0;
          for (let i = 0; i < n; i++) {   // promień od środka do krawędzi otoczki (dokładnie jedno przecięcie)
            const a = ot[i], b = ot[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], ax = a[0] - cx, az = a[1] - cz;
            const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-14) continue;
            const t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den;
            if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) { best = t; break; }
          }
          r[q] = best; if (best > rmax) rmax = best;
        }
        if (rmax < 0.002) continue;
        kaw.push({cx, cz, rmax, r, pole: Math.abs(A) / 2, obwod: obw, y, seg: SEGMENTY.indexOf(nazwa(g, y, cx, duze))});
      }
    }
  }
  sStart[m] = kaw.length;
  const nk = kaw.length, kCx = new Float32Array(nk), kCz = new Float32Array(nk), kRm = new Float32Array(nk), kR = new Float32Array(nk * KIER), kSeg = new Uint8Array(nk);
  kaw.forEach((k, i) => { kCx[i] = k.cx; kCz[i] = k.cz; kRm[i] = k.rmax; kR.set(k.r, i * KIER); kSeg[i] = k.seg < 0 ? SEGMENTY.length - 1 : k.seg; });
  // części ciała jako kapsuły: oś przez środki plastrów (od najwyższego do najniższego), promień z pola przekroju
  // poprawiony o pochylenie osi (ukośny przekrój ręki jest dłuższy niż prostopadły)
  const segmenty = {};
  SEGMENTY.forEach((s, si) => {
    const L = kaw.filter((k) => k.seg === si && (si < 3 || true));
    if (!L.length) return;
    for (const strona of s.includes('.') ? [s.endsWith('.L') ? 1 : -1] : [0]) {
      const K = strona ? L.filter((k) => Math.sign(k.cx || 1) === strona) : L;
      if (!K.length) continue;
      K.sort((a, b) => b.y - a.y);
      const g = K[0], d = K[K.length - 1];
      const ax = [g.cx, g.y, g.cz], bx = [d.cx, d.y, d.cz], dl = Math.hypot(bx[0] - ax[0], bx[1] - ax[1], bx[2] - ax[2]);
      const cos = dl > 1e-6 ? Math.abs(bx[1] - ax[1]) / dl : 1;
      const prom = (k) => Math.sqrt(k.pole * Math.max(cos, 0.2) / Math.PI);
      const pr = (lista) => lista.reduce((s2, k) => s2 + prom(k), 0) / lista.length;
      const ile = Math.max(1, Math.round(K.length / 4));
      segmenty[s] = {os: [ax.map((v) => v * 100), bx.map((v) => v * 100)], promien: [pr(K.slice(0, ile)) * 100, pr(K.slice(-ile)) * 100], plastrow: K.length};
    }
  });
  return {y0, m, dy: DY_BRYL, kier: KIER, sStart, kCx, kCz, kRm, kR, kSeg, segmenty, bajty: kCx.byteLength * 3 + kR.byteLength + kSeg.byteLength + sStart.byteLength};
}
// bryły ciała (do rękawów, nogawek i testów): {segmenty: {nazwa: {os: [[x, y, z], [x, y, z]] cm, promien: [góra, dół] cm}}, m, …}
function bryly(C) { return C.B; }

// próbka brył: odległość [m] (ujemna w środku) i gradient jednostkowy w zmiennych modułu, bez alokacji
let sD = 1, sX = 0, sY = 0, sZ = 0, pGx = 0, pGz = 0, pK = -1, pK0 = -1, pK1 = -1, pJ = 0;
// atan2(y, x) wielomianem (błąd ok. 1e-5 rad, a kierunki brył są co 0,1 rad); Math.atan2 jest w kroku najdroższe
function atan2Szybki(y, x) {
  const ax = Math.abs(x), ay = Math.abs(y), mx = ax > ay ? ax : ay, a = (ax < ay ? ax : ay) / (mx || 1), s = a * a;
  let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
  if (ay > ax) r = 1.5707963267948966 - r;
  if (x < 0) r = Math.PI - r;
  return y < 0 ? -r : r;
}
function plaster(B, j, x, z, seg) {
  let best = ODL_DALEKO, bx = 0, bz = 0, bk = -1;
  const R = B.kR, K = KIER, kp = K / (2 * Math.PI);
  for (let k = B.sStart[j], e = B.sStart[j + 1]; k < e; k++) {
    if (seg >= 0 && B.kSeg[k] !== seg) continue;
    const dx = x - B.kCx[k], dz = z - B.kCz[k], rho2 = dx * dx + dz * dz, lim = B.kRm[k] + best;
    if (rho2 >= lim * lim) continue;
    const rho = Math.sqrt(rho2), o = k * K;
    if (rho < 1e-6) { const d = -R[o]; if (d < best) { best = d; bx = 0; bz = 1; bk = k; } continue; }
    let th = atan2Szybki(dx, dz); if (th < 0) th += 2 * Math.PI;
    const f = th * kp; let i = f | 0; const u = f - i; if (i >= K) i -= K;
    const i1 = i + 1 === K ? 0 : i + 1, ra = R[o + i], rb = R[o + i1];
    const r = ra + (rb - ra) * u, q = (rb - ra) * kp / rho;   // q = (dr/dθ) / ρ
    const ex = dx / rho, ez = dz / rho, G = Math.sqrt(1 + q * q);
    const d = (rho - r) / G;
    if (d < best) { best = d; bx = (ex - q * ez) / G; bz = (ez + q * ex) / G; bk = k; }
  }
  pGx = bx; pGz = bz; pK = bk; return best;
}
// odległość od jednego kawałka k (k < 0: daleko); gradient w pGx, pGz
function kawalek(B, k, x, z) {
  if (k < 0) { pGx = 0; pGz = 0; return ODL_DALEKO; }
  const R = B.kR, K = KIER, kp = K / (2 * Math.PI), dx = x - B.kCx[k], dz = z - B.kCz[k], rho = Math.sqrt(dx * dx + dz * dz), o = k * K;
  if (rho < 1e-6) { pGx = 0; pGz = 1; return -R[o]; }
  let th = atan2Szybki(dx, dz); if (th < 0) th += 2 * Math.PI;
  const f = th * kp; let i = f | 0; const u = f - i; if (i >= K) i -= K;
  const i1 = i + 1 === K ? 0 : i + 1, ra = R[o + i], rb = R[o + i1];
  const r = ra + (rb - ra) * u, q = (rb - ra) * kp / rho, ex = dx / rho, ez = dz / rho, G = Math.sqrt(1 + q * q);
  pGx = (ex - q * ez) / G; pGz = (ez + q * ex) / G;
  return Math.min(ODL_DALEKO, (rho - r) / G);
}
function probkaBryl(C, x, y, z, seg) {
  const B = C._B || C.B;
  let f = (y - B.y0) / B.dy, j = Math.floor(f); if (j < 0) { j = 0; f = 0; } else if (j > B.m - 2) { j = B.m - 2; f = B.m - 1; }
  const t = f - j;
  const d0 = plaster(B, j, x, z, seg), g0x = pGx, g0z = pGz; pK0 = pK; pJ = j;
  const d1 = plaster(B, j + 1, x, z, seg); pK1 = pK;
  zloz(B, t, d0, g0x, g0z, d1);
}
// to samo z kawałkami zapamiętanymi przy ostatniej pełnej próbce (w iteracjach kroku punkt przesuwa się o ułamki mm);
// gdy punkt wyszedł z pary plastrów, pełna próbka
function probkaPamiec(C, x, y, z, j, k0, k1) {
  const B = C._B, f = (y - B.y0) / B.dy;
  if (Math.floor(f) !== j) { probkaBryl(C, x, y, z, -1); return false; }
  const t = f - j, d0 = kawalek(B, k0, x, z), g0x = pGx, g0z = pGz, d1 = kawalek(B, k1, x, z);
  zloz(B, t, d0, g0x, g0z, d1); return true;
}
function zloz(B, t, d0, g0x, g0z, d1) {
  const gx = g0x + (pGx - g0x) * t, gz = g0z + (pGz - g0z) * t, gy = (d1 - d0) / B.dy;
  const G = Math.sqrt(gx * gx + gy * gy + gz * gz);
  if (G < 1e-9) { sD = d0 + (d1 - d0) * t; sX = 0; sY = 1; sZ = 0; return; }
  sD = (d0 + (d1 - d0) * t) / Math.max(1, G); sX = gx / G; sY = gy / G; sZ = gz / G;
}
function probka(C, x, y, z) { probkaBryl(C, x, y, z, -1); return true; }
// odległość od jednej części ciała (np. 'ramie.L' dla rękawa) albo od całego ciała: {d [m], n: [x, y, z]}
function odlegloscBryly(C, x, y, z, nazwa) {
  const s = nazwa ? SEGMENTY.indexOf(nazwa) : -1;
  if (nazwa && s < 0) throw new Error('Nieznana część ciała: ' + nazwa);
  probkaBryl(C, x, y, z, s); return {d: sD, n: [sX, sY, sZ]};
}
// dokładna odległość ze znakiem do siatki ciała [m] (do pomiarów, nie do kroku): najbliższy trójkąt w kubełkach 4 cm wokół punktu
const qDok = new Float64Array(6);
function odlegloscDokladna(C, x, y, z) {
  const K = C.kubly, a = Math.floor((x - K.ox) / K.kb), b = Math.floor((y - K.oy) / K.kb), c = Math.floor((z - K.oz) / K.kb);
  let best = Infinity, sign = 1; const V = C.V, I = C.I, N = C.N, widziane = new Set();
  for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) {
    if (i < 0 || j < 0 || k < 0) continue;
    const l = K.mapa.get(i + K.kx * (j + K.ky * k)); if (!l) continue;
    for (const t of l) {
      if (widziane.has(t)) continue; widziane.add(t);
      const ia = 3 * I[3 * t], ib = 3 * I[3 * t + 1], ic = 3 * I[3 * t + 2];
      najblizszyNaTrojkacie(x, y, z, V[ia], V[ia + 1], V[ia + 2], V[ib], V[ib + 1], V[ib + 2], V[ic], V[ic + 1], V[ic + 2], qDok);
      const ex = x - qDok[0], ey = y - qDok[1], ez = z - qDok[2], d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < best) {
        best = d;
        const sx = N[ia] * qDok[3] + N[ib] * qDok[4] + N[ic] * qDok[5], sy = N[ia + 1] * qDok[3] + N[ib + 1] * qDok[4] + N[ic + 1] * qDok[5], sz = N[ia + 2] * qDok[3] + N[ib + 2] * qDok[4] + N[ic + 2] * qDok[5];
        sign = ex * sx + ey * sy + ez * sz < 0 ? -1 : 1;
      }
    }
  }
  if (best === Infinity) { probka(C, x, y, z); return sD; }
  return sign * best;
}

// przekrój siatki płaszczyzną y: spójne kawałki (punkty x, z) — ciało, nogi, ręce osobno
function przekroj(V, I, y, listaTrojkatow) {
  const punkty = new Map(), segA = [], segB = [];
  const pkt = (a, b) => {
    const k = a < b ? a * 4194304 + b : b * 4194304 + a; let p = punkty.get(k);
    if (p === undefined) {
      const ya = V[3 * a + 1], yb = V[3 * b + 1], t = (y - ya) / (yb - ya);
      p = punkty.size; punkty.set(k, p);
      xs.push(V[3 * a] + t * (V[3 * b] - V[3 * a])); zs.push(V[3 * a + 2] + t * (V[3 * b + 2] - V[3 * a + 2]));
    }
    return p;
  };
  const xs = [], zs = [];
  const lista = listaTrojkatow || Array.from({length: I.length / 3}, (_, i) => i);
  for (const t of lista) {
    const v = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], w = [];
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], ya = V[3 * a + 1], yb = V[3 * b + 1];
      if ((ya < y) !== (yb < y)) w.push(pkt(a, b));
    }
    if (w.length === 2) { segA.push(w[0]); segB.push(w[1]); }
  }
  const n = xs.length, ojciec = new Int32Array(n); for (let i = 0; i < n; i++) ojciec[i] = i;
  const korzen = (i) => { while (ojciec[i] !== i) { ojciec[i] = ojciec[ojciec[i]]; i = ojciec[i]; } return i; };
  for (let s = 0; s < segA.length; s++) { const a = korzen(segA[s]), b = korzen(segB[s]); if (a !== b) ojciec[a] = b; }
  const grupy = new Map();
  for (let i = 0; i < n; i++) { const r = korzen(i); let g = grupy.get(r); if (!g) grupy.set(r, g = {x: [], z: []}); g.x.push(xs[i]); g.z.push(zs[i]); }
  return [...grupy.values()].map((g) => { let cx = 0, cz = 0; for (let i = 0; i < g.x.length; i++) { cx += g.x[i]; cz += g.z[i]; } return {x: g.x, z: g.z, cx: cx / g.x.length, cz: cz / g.x.length}; });
}
// otoczka wypukła (łańcuch Andrew), punkty [x, z] przeciwnie do ruchu wskazówek w (x, z)
function otoczka(xs, zs) {
  const idx = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b] || zs[a] - zs[b]);
  const cr = (o, a, b) => (xs[a] - xs[o]) * (zs[b] - zs[o]) - (zs[a] - zs[o]) * (xs[b] - xs[o]);
  const d = [], g = [];
  for (const i of idx) { while (d.length >= 2 && cr(d[d.length - 2], d[d.length - 1], i) <= 0) d.pop(); d.push(i); }
  for (let k = idx.length - 1; k >= 0; k--) { const i = idx[k]; while (g.length >= 2 && cr(g[g.length - 2], g[g.length - 1], i) <= 0) g.pop(); g.push(i); }
  d.pop(); g.pop();
  return d.concat(g).map((i) => [xs[i], zs[i]]);
}
function obwodOtoczki(o) { let s = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; }
// przekrój ciała (bez rąk) na wysokości y [m]: otoczka wypukła jak taśma krawiecka
function otoczkaCiala(C, y) {
  const lista = C.pasY.get(Math.floor(y / 0.01)) || [];
  const kaw = przekroj(C.V, C.I, y, lista).filter((k) => Math.hypot(k.cx, k.cz) < C.rReka && k.x.length >= 3);
  if (!kaw.length) return null;
  const xs = [], zs = []; for (const k of kaw) for (let i = 0; i < k.x.length; i++) { xs.push(k.x[i]); zs.push(k.z[i]); }
  return otoczka(xs, zs);
}
// obrys ciała na wysokości y odsunięty o odst [m]: M punktów co równy kawałek, od środka przodu (+Z) w stronę lewego boku (+X)
const M_OBRYSU = 256;
function obrys(C, y, odst) {
  const yq = Math.round(y / 0.002) * 0.002, klucz = Math.round(yq * 1000) + '|' + Math.round(odst * 1e4);
  let o = C.obrysy.get(klucz); if (o) return o;
  let ot = otoczkaCiala(C, Math.min(Math.max(yq, 0.005), C.wzrost - 0.005));
  for (let d = 1; !ot && d < 40; d++) ot = otoczkaCiala(C, Math.max(0.005, yq - d * 0.01)) || otoczkaCiala(C, yq + d * 0.01);
  if (!ot) ot = Array.from({length: 32}, (_, i) => [0.15 * Math.sin(i / 32 * 2 * Math.PI), 0.15 * Math.cos(i / 32 * 2 * Math.PI)]);
  // kierunek: rosnący kąt atan2(x, z) (przód → lewy bok)
  const n = ot.length; let s = 0;
  for (let i = 0; i < n; i++) { const a = ot[i], b = ot[(i + 1) % n]; s += a[1] * b[0] - a[0] * b[1]; }
  if (s < 0) ot.reverse();
  // odsunięcie: normalna w wierzchołku = średnia normalnych sąsiednich krawędzi (na zewnątrz)
  const P = ot.map((p, i) => {
    const a = ot[(i - 1 + n) % n], b = ot[(i + 1) % n], c = p;
    const n1 = norm2(c[1] - a[1], -(c[0] - a[0])), n2 = norm2(b[1] - c[1], -(b[0] - c[0]));
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * c[0] + nz * c[1] < 0) { nx = -nx; nz = -nz; }
    return [c[0] + nx * odst, c[1] + nz * odst];
  });
  // start na promieniu θ = 0 (x = 0, z > 0)
  let start = 0, tStart = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    if (a[0] <= 0 && b[0] > 0 && a[1] + b[1] > 0) { start = i; tStart = -a[0] / (b[0] - a[0]); break; }
  }
  const pk = []; for (let i = 0; i <= n; i++) pk.push(P[(start + i) % n]);
  pk[0] = [pk[0][0] + tStart * (pk[1][0] - pk[0][0]), pk[0][1] + tStart * (pk[1][1] - pk[0][1])];
  pk[n] = pk[0];
  const dl = [0]; for (let i = 1; i <= n; i++) dl.push(dl[i - 1] + Math.hypot(pk[i][0] - pk[i - 1][0], pk[i][1] - pk[i - 1][1]));
  const Ld = dl[n], X = new Float64Array(M_OBRYSU), Z = new Float64Array(M_OBRYSU);
  let k = 0;
  for (let i = 0; i < M_OBRYSU; i++) {
    const cel = Ld * i / M_OBRYSU; while (k < n - 1 && dl[k + 1] < cel) k++;
    const u = (cel - dl[k]) / Math.max(dl[k + 1] - dl[k], 1e-12);
    X[i] = pk[k][0] + (pk[k + 1][0] - pk[k][0]) * u; Z[i] = pk[k][1] + (pk[k + 1][1] - pk[k][1]) * u;
  }
  const NX = new Float64Array(M_OBRYSU), NZ = new Float64Array(M_OBRYSU);
  for (let i = 0; i < M_OBRYSU; i++) {
    let tx = 0, tz = 0;
    for (let d = 1; d <= 3; d++) { const a = (i - d + M_OBRYSU) % M_OBRYSU, b = (i + d) % M_OBRYSU; tx += X[b] - X[a]; tz += Z[b] - Z[a]; }
    const l = Math.hypot(tx, tz) || 1; NX[i] = tz / l; NZ[i] = -tx / l;
    if (NX[i] * X[i] + NZ[i] * Z[i] < 0) { NX[i] = -NX[i]; NZ[i] = -NZ[i]; }
  }
  o = {X, Z, NX, NZ, L: Ld, y: yq};
  if (C.obrysy.size > 600) C.obrysy.clear();
  C.obrysy.set(klucz, o);
  return o;
}
function norm2(x, z) { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
// punkt obrysu w odległości a [m] po obwodzie od środka przodu (zawija się); out = [x, z, nx, nz]
function naObrysie(o, a, out) {
  const M = M_OBRYSU, f = ((a / o.L) % 1 + 1) % 1 * M, i = Math.floor(f) % M, j = (i + 1) % M, u = f - Math.floor(f);
  out[0] = o.X[i] + (o.X[j] - o.X[i]) * u; out[1] = o.Z[i] + (o.Z[j] - o.Z[i]) * u;
  let nx = o.NX[i] + (o.NX[j] - o.NX[i]) * u, nz = o.NZ[i] + (o.NZ[j] - o.NZ[i]) * u; const l = Math.hypot(nx, nz) || 1;
  out[2] = nx / l; out[3] = nz / l; return out;
}
function obwodNaWysokosci(C, yCm) { const o = otoczkaCiala(C, yCm * 0.01); return o ? obwodOtoczki(o) * 100 : null; }

/* ---------- 5. Wykrój: części, lustra, szwy, próbkowanie brzegu, siatka trójkątów ---------- */
function blad(tekst) { const e = new Error(tekst); e.kod = 'wykroj'; return e; }
// kontur części (cm) → przeciwnie do wskazówek zegara; mapa: indeks z JSON → indeks w konturze, odwr = kolejność odwrócona
function przygotujKontur(kontur, lustro) {
  const n = kontur.length;
  const xs = new Float64Array(n), ys = new Float64Array(n);
  for (let i = 0; i < n; i++) { const p = kontur[i]; xs[i] = (lustro ? -1 : 1) * +p[0]; ys[i] = +p[1]; }
  const mapa = new Int32Array(n); for (let i = 0; i < n; i++) mapa[i] = i;
  let odwr = false;
  if (polePodpisane(xs, ys, n) < 0) {
    odwr = true;
    const x2 = new Float64Array(n), y2 = new Float64Array(n);
    for (let j = 0; j < n; j++) { const i = (n - j) % n; x2[j] = xs[i]; y2[j] = ys[i]; }
    xs.set(x2); ys.set(y2);
    for (let i = 0; i < n; i++) mapa[i] = (n - i) % n;
  }
  const s = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) s[i] = s[i - 1] + Math.hypot(xs[i % n] - xs[i - 1], ys[i % n] - ys[i - 1]);
  return {xs, ys, n, mapa, odwr, s, L: s[n]};
}
function punktKonturu(k, a, out) {
  const L = k.L; a = ((a % L) + L) % L;
  let lo = 0, hi = k.n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (k.s[m] <= a) lo = m; else hi = m; }
  const i = lo, j = (i + 1) % k.n, u = (a - k.s[i]) / Math.max(k.s[i + 1] - k.s[i], 1e-12);
  out[0] = k.xs[i] + (k.xs[j] - k.xs[i]) * u; out[1] = k.ys[i] + (k.ys[j] - k.ys[i]) * u; return out;
}
const LUSTRO = '/lustro';
// odbicie punktu względem prostej przez a, b (os_lustra); bez osi: x → −x
function odbij(p, os) {
  if (!os) return [-p[0], p[1]];
  const [ax, ay] = os[0], [bx, by] = os[1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2, qx = ax + t * dx, qy = ay + t * dy;
  return [2 * qx - p[0], 2 * qy - p[1]];
}
// części (z odbiciami części z `lustro`), końce szwów i przypięć jako {I, od, do, kier}; kier = kierunek krawędzi z JSON
// (1 rosnące indeksy, −1 malejące) złożony z odwróceniem kolejności konturu (odbicie albo kontur zgodny ze wskazówkami)
function instancjeWykroju(w) {
  if (!w || !Array.isArray(w.czesci) || !w.czesci.length) throw blad('Wykrój nie ma części.');
  const inst = [], poId = new Map();
  for (const c of w.czesci) {
    if (!c || !Array.isArray(c.kontur) || c.kontur.length < 3) throw blad('Część „' + (c && c.nazwa || '?') + '” nie ma konturu.');
    const os = Array.isArray(c.os_lustra) && c.os_lustra.length === 2 ? c.os_lustra : null;
    for (const lustro of c.lustro ? [false, true] : [false]) {
      const k = przygotujKontur(lustro ? c.kontur.map((p) => odbij(p, os)) : c.kontur, false);
      let gx = 0, gy = 1;
      if (Array.isArray(c.nitka) && c.nitka.length === 2) {
        const a = lustro ? odbij(c.nitka[0], os) : c.nitka[0], b = lustro ? odbij(c.nitka[1], os) : c.nitka[1];
        gx = +b[0] - +a[0]; gy = +b[1] - +a[1];
        const l = Math.hypot(gx, gy); if (l > 1e-9) { gx /= l; gy /= l; } else { gx = 0; gy = 1; }
      }
      const u = c.uklad || {};
      let strona = ['przod', 'tyl', 'lewy', 'prawy'].includes(u.strona) ? u.strona : 'przod';
      if (lustro && strona === 'lewy') strona = 'prawy'; else if (lustro && strona === 'prawy') strona = 'lewy';
      // punkt odniesienia: punkt konturu pod kątem `kat` na ciele (odbicie: pod kątem 2·kat_lustra − kat)
      let punkt = null, kat = null;
      if (Array.isArray(u.punkt) && Number.isFinite(+u.kat)) {
        punkt = lustro ? odbij(u.punkt, os) : [+u.punkt[0], +u.punkt[1]];
        kat = lustro ? 2 * (Number.isFinite(+c.kat_lustra) ? +c.kat_lustra : +u.kat) - +u.kat : +u.kat;
      }
      const I = {id: String(c.id) + (lustro ? LUSTRO : ''), czesc: c, czescNr: w.czesci.indexOf(c), lustro, k, gx, gy, strona, wysokosc: u.wysokosc != null ? u.wysokosc : 'talia',
        ponizej: Number.isFinite(+u.ponizej) ? +u.ponizej : 0, punkt, kat, nr: inst.length};
      inst.push(I); poId.set(I.id, I);
    }
  }
  const koniec = (e) => {
    if (!e) return null;
    const I = poId.get(String(e.czesc) + (e.lustro ? LUSTRO : ''));
    if (!I) return null;
    const od = +e.od, d = +e.do;
    if (!(od >= 0 && od < I.k.n && d >= 0 && d < I.k.n) || od === d) return null;
    const jawny = e.kierunek === 1 || e.kierunek === -1;
    return {I, od: I.k.mapa[od], do: I.k.mapa[d], kier: (e.kierunek === -1 ? -1 : 1) * (I.k.odwr ? -1 : 1), jawny};
  };
  const szwy = [], przyp = [];
  for (const s of w.szwy || []) {
    const a = koniec(s.a), b = koniec(s.b);
    if (a && b) szwy.push({a, b, rodzaj: s.rodzaj || 'zwykly', nazwa: s.nazwa || null, nr: s.nr == null ? null : s.nr});
  }
  for (const p of w.przypiecia || []) {
    const e = koniec(p); if (!e) continue;
    przyp.push({e, linia: p.do_linii || 'talia', ponizej: Number.isFinite(+p.ponizej) ? +p.ponizej : 0});
  }
  return {inst, szwy, przyp};
}
// zakres końca szwu na konturze: początek (parametr po obwodzie), długość i kierunek
function zakres(e) {
  const k = e.I.k, a = k.s[e.od], b = k.s[e.do], L = k.L;
  const dl = e.kier > 0 ? ((b - a) % L + L) % L : ((a - b) % L + L) % L;
  return {a, dl, kier: e.kier, L};
}

// siatka jednej części: brzeg z punktami wymuszonymi (szwy, przypięcia, narożniki) i siatka kwadratowa po nitce w środku
function siatkaCzesci(I, wym, przypZakresy, h) {
  const k = I.k, L = k.L, tol = 0.3 * h;
  // narożniki (zmiana kierunku > 25°) poza szwami
  const pkt = wym.slice();
  for (let i = 0; i < k.n; i++) {
    const a = (i - 1 + k.n) % k.n, b = (i + 1) % k.n;
    const ux = k.xs[i] - k.xs[a], uy = k.ys[i] - k.ys[a], vx = k.xs[b] - k.xs[i], vy = k.ys[b] - k.ys[i];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); if (lu < 1e-9 || lv < 1e-9) continue;
    if ((ux * vx + uy * vy) / (lu * lv) < Math.cos(25 * Math.PI / 180)) pkt.push({s: k.s[i], ref: null, naroznik: true});
  }
  pkt.sort((p, q) => p.s - q.s);
  // scal punkty bliżej niż tol (po obwodzie, z zawinięciem)
  const sc = [];
  for (const p of pkt) {
    const ost = sc[sc.length - 1];
    if (ost && p.s - ost.s < tol) { if (p.ref) ost.refy.push(p.ref); if (ost.naroznik && !p.naroznik && p.ref) ost.s = p.s; continue; }
    sc.push({s: p.s, refy: p.ref ? [p.ref] : [], naroznik: !!p.naroznik});
  }
  if (sc.length > 1 && sc[0].s + L - sc[sc.length - 1].s < tol) { const ost = sc.pop(); sc[0].refy.push(...ost.refy); }
  if (!sc.length) sc.push({s: 0, refy: [], naroznik: false});
  // brzeg: punkty wymuszone i równe odstępy między nimi
  const bS = [], bRef = [];
  for (let i = 0; i < sc.length; i++) {
    const a = sc[i].s, b = i + 1 < sc.length ? sc[i + 1].s : sc[0].s + L, gap = b - a;
    bS.push(a); bRef.push(sc[i].refy);
    const m = Math.max(0, Math.round(gap / h) - 1);
    for (let j = 1; j <= m; j++) { bS.push(a + gap * j / (m + 1)); bRef.push(null); }
  }
  const nb = bS.length, tmp = [0, 0];
  const bx = new Float64Array(nb), by = new Float64Array(nb);
  for (let i = 0; i < nb; i++) { punktKonturu(k, bS[i], tmp); bx[i] = tmp[0]; by[i] = tmp[1]; }
  // środek: siatka kwadratowa po nitce, co najmniej 0,55 h od brzegu
  const ex = -I.gy, ey = I.gx;   // w poprzek nitki
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < nb; i++) { const u = bx[i] * ex + by[i] * ey, v = bx[i] * I.gx + by[i] * I.gy; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  const px = Array.from(bx), py = Array.from(by), min2 = (0.55 * h) ** 2;
  const ni = Math.floor((u1 - u0) / h), nj = Math.floor((v1 - v0) / h);
  const su = u0 + ((u1 - u0) - ni * h) / 2, sv = v0 + ((v1 - v0) - nj * h) / 2;
  for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
    const u = su + i * h, v = sv + j * h, drg = ((i * 7 + j * 13) % 5 - 2) * 2e-4 * h;
    const x = u * ex + v * I.gx + drg, y = u * ey + v * I.gy - drg;
    if (!wSrodku(x, y, bx, by, nb)) continue;
    let ok = true;
    for (let s = 0; s < nb; s++) { const t = (s + 1) % nb; if (odlOdcinka2(x, y, bx[s], by[s], bx[t], by[t]) < min2) { ok = false; break; } }
    if (ok) { px.push(x); py.push(y); }
  }
  const nw = px.length, X = Float64Array.from(px), Y = Float64Array.from(py);
  const T = delaunay(X, Y, nw);
  // tylko trójkąty w obrysie: środek w środku i każda krawędź nie-brzegowa ze środkiem w środku
  const brzegowa = (a, b) => a < nb && b < nb && (Math.abs(a - b) === 1 || Math.abs(a - b) === nb - 1);
  const tri = [];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2];
    if (!wSrodku((X[a] + X[b] + X[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3, bx, by, nb)) continue;
    let ok = true;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) if (!brzegowa(p, q) && !wSrodku((X[p] + X[q]) / 2, (Y[p] + Y[q]) / 2, bx, by, nb)) { ok = false; break; }
    if (ok) tri.push(a, b, c);
  }
  // przypięte punkty brzegu
  const przypiety = new Uint8Array(nb);
  for (const z of przypZakresy) for (let i = 0; i < nb; i++) {
    let d = ((bS[i] - z.a) % L + L) % L; if (d > L - tol) d -= L;
    if (d >= -tol && d <= z.dl + tol) przypiety[i] = z.linia;
  }
  return {X, Y, n: nw, nb, bS, bRef, tri, przypiety};
}

/* ---------- 6. Uszycie: wykrój + ciało + tkanina → symulacja ---------- */
// pole wszystkich części [cm²] (do doboru gęstości siatki)
function poleWykroju(w) {
  let s = 0;
  for (const c of (w && w.czesci) || []) {
    if (!Array.isArray(c.kontur)) continue;
    const n = c.kontur.length, xs = c.kontur.map((p) => +p[0]), ys = c.kontur.map((p) => +p[1]);
    s += Math.abs(polePodpisane(xs, ys, n)) * (c.lustro ? 2 : 1);
  }
  return s;
}
function krokSiatki(w, czastki) { return Math.max(0.6, Math.sqrt(poleWykroju(w) / Math.max(200, czastki))); }

function uszyj(w, C, par, opcje) {
  const o = opcje || {};
  const h = o.krok || krokSiatki(w, o.czastki || 3000);   // cm
  const {inst, szwy, przyp} = instancjeWykroju(w);
  // przypięcia: każdy rodzaj (linia ciała i ile pod nią) ma numer 1…255 w liniaPrzyp
  const rodzajePrzyp = [], nrPrzyp = (p) => {
    let i = rodzajePrzyp.findIndex((r) => r.linia === p.linia && r.ponizej === p.ponizej);
    if (i < 0) { rodzajePrzyp.push({linia: p.linia, ponizej: p.ponizej}); i = rodzajePrzyp.length - 1; }
    return Math.min(255, i + 1);
  };
  // 1. punkty szwów: wspólna liczba odcinków po obu stronach
  const wym = inst.map(() => []), przypZ = inst.map(() => []);
  const pary = [];   // [{sz, ra, rb, m}] ra/rb = obiekty dopisywane do punktów wymuszonych
  szwy.forEach((sz, si) => {
    const za = zakres(sz.a), zb = zakres(sz.b);
    if (za.dl < 1e-6 || zb.dl < 1e-6) return;
    const m = Math.max(1, Math.round(Math.max(za.dl, zb.dl) / h));
    const ra = [], rb = [];
    for (let j = 0; j <= m; j++) {
      const fa = za.a + za.kier * za.dl * j / m, fb = zb.a + zb.kier * zb.dl * j / m;
      const pa = {szew: si, j}, pb = {szew: si, j};
      wym[sz.a.I.nr].push({s: ((fa % za.L) + za.L) % za.L, ref: pa}); wym[sz.b.I.nr].push({s: ((fb % zb.L) + zb.L) % zb.L, ref: pb});
      ra.push(pa); rb.push(pb);
    }
    pary.push({sz, ra, rb, m});
  });
  for (const p of przyp) {
    const z = zakres(p.e), a = z.kier > 0 ? z.a : z.a - z.dl;
    przypZ[p.e.I.nr].push({a: ((a % z.L) + z.L) % z.L, dl: z.dl, linia: nrPrzyp(p)});
    wym[p.e.I.nr].push({s: ((a % z.L) + z.L) % z.L, ref: null}, {s: (((a + z.dl) % z.L) + z.L) % z.L, ref: null});
  }
  // 2. siatki części i wspólne tablice
  const siatki = inst.map((I) => siatkaCzesci(I, wym[I.nr], przypZ[I.nr], h));
  let n = 0; const baza = siatki.map((s) => { const b = n; n += s.n; return b; });
  const uv = new Float32Array(2 * n), czesc = new Uint16Array(n), brzeg = new Uint8Array(n), liniaPrzyp = new Uint8Array(n);
  let ntri = 0; for (const s of siatki) ntri += s.tri.length / 3;
  const tri = new Uint32Array(3 * ntri); let tk = 0;
  siatki.forEach((s, si) => {
    const b = baza[si];
    for (let i = 0; i < s.n; i++) { uv[2 * (b + i)] = s.X[i]; uv[2 * (b + i) + 1] = s.Y[i]; czesc[b + i] = si; if (i < s.nb) { brzeg[b + i] = 1; liniaPrzyp[b + i] = s.przypiety[i]; } }
    for (let t = 0; t < s.tri.length; t++) tri[tk++] = b + s.tri[t];
  });
  // ref punktu szwu → indeks wierzchołka
  const wierzRef = new Map();
  siatki.forEach((s, si) => { for (let i = 0; i < s.nb; i++) if (s.bRef[i]) for (const r of s.bRef[i]) wierzRef.set(r, baza[si] + i); });
  // 3. ułożenie części wokół ciała (jak punkty ułożenia w CLO): talia części u góry, x rośnie z kątem na ciele
  const p = new Float32Array(3 * n), q = new Float32Array(3 * n), inv = new Float32Array(n);
  const odstep = par.grubosc + 0.012;   // m od skóry przy ułożeniu
  const lin = C.linie, liniaY = (W) => (typeof W === 'number' ? W * 0.01 : (lin[W] || lin.talia || {y: C.wzrost * 0.62}).y);
  // linia pasa części: przypięte krawędzie i krawędzie zszyte z częścią, która ma przypięcia (pasek)
  const maPrzyp = new Set(przyp.map((x) => x.e.I.nr)), pasPunkty = inst.map(() => []);
  const dodajZakres = (e) => { const z = zakres(e), t = [0, 0], m = Math.max(2, Math.ceil(z.dl / 1.5)); for (let j = 0; j <= m; j++) { punktKonturu(e.I.k, z.a + z.kier * z.dl * j / m, t); pasPunkty[e.I.nr].push([t[0], t[1]]); } };
  for (const x of przyp) dodajZakres(x.e);
  for (const sz of szwy) { if (maPrzyp.has(sz.b.I.nr) && sz.a.I !== sz.b.I) dodajZakres(sz.a); if (maPrzyp.has(sz.a.I.nr) && sz.a.I !== sz.b.I) dodajZakres(sz.b); }
  const ramy = siatki.map((s, si) => ramaCzesci(inst[si], s, h, pasPunkty[si]));
  // kąt na ciele: z `uklad.kat` i `uklad.punkt`; bez nich grupy przód, lewy, tył, prawy obok siebie
  const KAT = {przod: 0, lewy: 0.25, tyl: 0.5, prawy: 0.75};
  const grupy = {przod: [], lewy: [], tyl: [], prawy: []};
  inst.forEach((I, i) => { const r = ramy[i]; r.yTop = liniaY(I.wysokosc) - I.ponizej * 0.01; if (I.kat == null) grupy[I.strona].push(i); else r.frac = (((I.kat / 360) % 1) + 1) % 1; });
  for (const [str, lista] of Object.entries(grupy)) {
    if (!lista.length) continue;
    lista.sort((a, b) => kolejnosc(a, b));
    let W = 0; for (const i of lista) W += ramy[i].szer;
    let x = -W / 2;
    for (const i of lista) { const r = ramy[i], ring = obrys(C, r.yTop, odstep); r.frac = KAT[str] + (x + r.szer / 2) * 0.01 / ring.L; x += r.szer; }
  }
  function kolejnosc(a, b) {
    const A = inst[a], B = inst[b];
    if (A.czesc === B.czesc) {
      // para część + lustro: gdzie u oryginału leży szew z lustrem (po lewej → oryginał na prawo od lustra)
      const orig = A.lustro ? B : A, s = ramy[orig.nr];
      for (const sz of szwy) {
        const ends = [sz.a, sz.b];
        if (ends.some((e) => e.I === orig) && ends.some((e) => e.I !== orig && e.I.czesc === orig.czesc)) {
          const e = ends.find((x) => x.I === orig), z = zakres(e), t = [0, 0];
          punktKonturu(orig.k, z.a + z.kier * z.dl / 2, t);
          const origPierwszy = t[0] - s.px > 0;
          return (A === orig) === origPierwszy ? -1 : 1;
        }
      }
      return A.lustro ? 1 : -1;
    }
    return a - b;
  }
  const tmp = new Float64Array(4);
  for (let si = 0; si < siatki.length; si++) {
    const s = siatki[si], r = ramy[si], b = baza[si];
    const ringTop = obrys(C, r.yTop, odstep);
    if (r.stozek) r.sinB = Math.min(0.95, Math.max(0.25, ringTop.L / (2 * Math.PI) / (r.rho * 0.01)));
    for (let i = 0; i < s.n; i++) {
      const v = b + i, X = s.X[i], Y = s.Y[i];
      let x, y, z;
      if (r.stozek) {
        // stożek z łuku pasa: kąt psi od kierunku w dół (w prawo dodatni), łuk pasa na obrysie ciała, dalej w dół i na zewnątrz
        const dx = X - r.cx, dy = Y - r.cy, rho = Math.hypot(dx, dy), psi = Math.atan2(dx, -dy);
        const sl = (rho - r.rho) * 0.01, arc = r.frac * ringTop.L + (psi - r.psiRef) * r.rho * 0.01;
        naObrysie(ringTop, arc, tmp);
        // na zewnątrz po promieniu koła (kąt = ułamek obwodu), nie po normalnej obrysu: wtedy obwód rośnie równo
        // jak na płaskim wykroju, a nie tylko na zaokrąglonych bokach ciała
        const kat = 2 * Math.PI * arc / ringTop.L, sb = r.sinB, cb = Math.sqrt(1 - sb * sb);
        x = tmp[0] + Math.sin(kat) * sl * sb; z = tmp[1] + Math.cos(kat) * sl * sb; y = r.yTop - sl * cb;
      } else {
        y = Math.max(par.grubosc, r.yTop + (Y - r.py) * 0.01);
        const ring = obrys(C, y, odstep);
        naObrysie(ring, r.frac * ring.L + (X - r.px) * 0.01, tmp);
        x = tmp[0]; z = tmp[1];
      }
      for (let it = 0; it < 40; it++) {   // wypchnij z ciała
        probka(C, x, y, z); if (sD >= par.grubosc + 0.004) break;
        const g = Math.hypot(sX, sY, sZ) || 1, d = par.grubosc + 0.005 - sD;
        x += sX / g * d; y += sY / g * d; z += sZ / g * d;
      }
      p[3 * v] = q[3 * v] = x; p[3 * v + 1] = q[3 * v + 1] = y; p[3 * v + 2] = q[3 * v + 2] = z;
    }
  }
  // 4. szwy: pary wierzchołków a.od z b.od; gdy kierunek krawędzi nie jest podany w JSON (stary zapis), parowanie
  // (a.od z b.od albo a.od z b.do) wybiera bliższe końce po ułożeniu
  const szA = [], szB = [];
  for (const pr of pary) {
    const ia = pr.ra.map((r) => wierzRef.get(r)), ib = pr.rb.map((r) => wierzRef.get(r));
    if (ia.some((x) => x == null) || ib.some((x) => x == null)) continue;
    const d3 = (u, v) => Math.hypot(p[3 * u] - p[3 * v], p[3 * u + 1] - p[3 * v + 1], p[3 * u + 2] - p[3 * v + 2]);
    let wprost = 0, odwrot = 0;
    for (let j = 0; j <= pr.m; j++) { wprost += d3(ia[j], ib[j]); odwrot += d3(ia[j], ib[pr.m - j]); }
    const rb = !(pr.sz.a.jawny && pr.sz.b.jawny) && odwrot < wprost ? ib.slice().reverse() : ib;
    for (let j = 0; j <= pr.m; j++) if (ia[j] !== rb[j]) { szA.push(ia[j]); szB.push(rb[j]); }
  }
  // grupy zszytych wierzchołków (union-find), bez powtórzonych par
  const ojc = new Int32Array(n); for (let i = 0; i < n; i++) ojc[i] = i;
  const kor = (i) => { while (ojc[i] !== i) { ojc[i] = ojc[ojc[i]]; i = ojc[i]; } return i; };
  const parySet = new Set(), sA = [], sB = [];
  for (let k = 0; k < szA.length; k++) {
    const a = Math.min(szA[k], szB[k]), b = Math.max(szA[k], szB[k]), key = a * 1048576 + b;
    if (parySet.has(key)) continue; parySet.add(key); sA.push(a); sB.push(b);
    const ra = kor(a), rb = kor(b); if (ra !== rb) ojc[ra] = rb;
  }
  const nSz = sA.length, szewA = Int32Array.from(sA), szewB = Int32Array.from(sB), szewR0 = new Float32Array(nSz);
  for (let k = 0; k < nSz; k++) szewR0[k] = Math.hypot(p[3 * sA[k]] - p[3 * sB[k]], p[3 * sA[k] + 1] - p[3 * sB[k] + 1], p[3 * sA[k] + 2] - p[3 * sB[k] + 2]);
  // 5. krawędzie, masy, więzy
  const kraw = new Map(); const kA = [], kB = [], kOp = [];   // kOp: wierzchołki naprzeciw (dwa trójkąty)
  const mPole = new Float64Array(n);
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t], b = tri[t + 1], c = tri[t + 2];
    const pole = Math.abs((uv[2 * b] - uv[2 * a]) * (uv[2 * c + 1] - uv[2 * a + 1]) - (uv[2 * c] - uv[2 * a]) * (uv[2 * b + 1] - uv[2 * a + 1])) / 2 * 1e-4;
    mPole[a] += pole / 3; mPole[b] += pole / 3; mPole[c] += pole / 3;
    for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const key = Math.min(x, y) * 1048576 + Math.max(x, y);
      let e = kraw.get(key);
      if (e === undefined) { e = kA.length; kraw.set(key, e); kA.push(Math.min(x, y)); kB.push(Math.max(x, y)); kOp.push([z]); }
      else kOp[e].push(z);
    }
  }
  const dl2 = (a, b) => Math.hypot(uv[2 * a] - uv[2 * b], uv[2 * a + 1] - uv[2 * b + 1]) * 0.01;
  const nitkaX = new Float32Array(inst.length), nitkaY = new Float32Array(inst.length);
  inst.forEach((I, i) => { nitkaX[i] = I.gx; nitkaY[i] = I.gy; });
  const rozc = [], scin = [];
  const typKr = (a, b) => {   // 1: po nitce albo w poprzek, 0: skos
    const I = czesc[a], dx = uv[2 * b] - uv[2 * a], dy = uv[2 * b + 1] - uv[2 * a + 1], l = Math.hypot(dx, dy) || 1;
    const c = Math.abs(dx * nitkaX[I] + dy * nitkaY[I]) / l;
    return c > 0.93 || c < 0.37 ? 1 : 0;
  };
  for (let e = 0; e < kA.length; e++) {
    const a = kA[e], b = kB[e];
    if (typKr(a, b)) rozc.push(a, b); else {
      scin.push(a, b);
      if (kOp[e].length === 2) { const [c, d] = kOp[e]; if (!typKr(c, d)) scin.push(Math.min(c, d), Math.max(c, d)); }
    }
  }
  // sąsiedzi do zginania: trójki prawie na prostej (≥ 165°), w środku tylko po nitce i w poprzek
  const sas = Array.from({length: n}, () => []);
  for (let e = 0; e < kA.length; e++) { sas[kA[e]].push(kB[e]); sas[kB[e]].push(kA[e]); }
  const blisko = new Uint8Array(n);   // wierzchołki do 1,5 h od brzegu
  for (let v = 0; v < n; v++) if (brzeg[v]) { blisko[v] = 1; for (const u of sas[v]) blisko[u] = 1; }
  const zgin = [];
  for (let m = 0; m < n; m++) {
    const L = sas[m];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], c = L[j];
      const ax = uv[2 * a] - uv[2 * m], ay = uv[2 * a + 1] - uv[2 * m + 1], cx = uv[2 * c] - uv[2 * m], cy = uv[2 * c + 1] - uv[2 * m + 1];
      const cos = (ax * cx + ay * cy) / (Math.hypot(ax, ay) * Math.hypot(cx, cy) || 1);
      if (cos > -0.985) continue;   // prawie prosto (≥ 170°): więz wektorowy zakłada płaską trójkę
      if (!blisko[m] && !(typKr(m, a) && typKr(m, c))) continue;
      zgin.push(a, m, c);
    }
  }
  // zginanie w poprzek szwów i złożeń: trójka (sąsiad w głąb części A, punkt szwu, sąsiad w głąb części B), płasko jak
  // rozprasowany szew; bez tego szew jest zawiasem i na ubraniu widać ostry załom, a złożenie (jeden kawałek tkaniny) łamie się
  const wGlab = (v) => {
    const si = czesc[v], s = siatki[si], i = v - baza[si];
    if (i >= s.nb) return -1;
    const a = baza[si] + (i - 1 + s.nb) % s.nb, b = baza[si] + (i + 1) % s.nb;
    const tx = uv[2 * b] - uv[2 * a], ty = uv[2 * b + 1] - uv[2 * a + 1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
    let naj = -1, maks = 0.6;
    for (const u of sas[v]) {
      const dx = uv[2 * u] - uv[2 * v], dy = uv[2 * u + 1] - uv[2 * v + 1], c = (dx * nx + dy * ny) / (Math.hypot(dx, dy) || 1);
      if (c > maks) { maks = c; naj = u; }
    }
    return naj;
  };
  const nZginWl = zgin.length / 3, zginSzew = [];   // [długość ramienia] dla trójek przez szew
  for (let k = 0; k < nSz; k++) {
    const a = szewA[k], b = szewB[k], u = wGlab(a), w = wGlab(b);
    if (u >= 0 && w >= 0 && !liniaPrzyp[a]) { zgin.push(u, a, w); zginSzew.push((dl2(u, a) + dl2(b, w)) / 2); }
  }
  // zginanie przy brzegu części: między brzegiem a pierwszą kolumną siatki kwadratowej punkty brzegu nie leżą w rzędach
  // siatki, więc nie ma tam trójek prawie prostych i rzadka siatka łamie się w tym pasie jak zawias (np. pionowa kreska
  // obok złożenia na przodzie spódnicy ołówkowej). Trójki 145–170° przy brzegu dostają więz wektorowy z przesunięciem
  // spoczynkowym środka (w płaszczyźnie tkaniny: wzdłuż a→c i w poprzek), liczonym w każdym kroku z normalnej w punkcie m.
  const zginBrzeg = [];
  {
    const juz = new Set(); for (let c = 0; c < zgin.length; c += 3) juz.add(Math.min(zgin[c], zgin[c + 2]) * 4194304 + zgin[c + 1] * 2 + (zgin[c] < zgin[c + 2] ? 0 : 1));
    const klucz = (a, m, c) => Math.min(a, c) * 4194304 + m * 2;
    for (let m = 0; m < n; m++) {
      if (!blisko[m]) continue;
      const L = sas[m];
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], c = L[j];
        const ax = uv[2 * a] - uv[2 * m], ay = uv[2 * a + 1] - uv[2 * m + 1], cx = uv[2 * c] - uv[2 * m], cy = uv[2 * c + 1] - uv[2 * m + 1];
        const cos = (ax * cx + ay * cy) / (Math.hypot(ax, ay) * Math.hypot(cx, cy) || 1);
        if (cos < -0.985 || cos > -0.82) continue;
        const k = klucz(a, m, c); if (juz.has(k) || juz.has(k + 1)) continue; juz.add(k);
        zginBrzeg.push(a, m, c);
      }
    }
  }
  // tablice więzów
  const idt2 = 1 / (DT * DT);
  const nS = rozc.length / 2, rA = Int32Array.from(rozc.filter((_, i) => i % 2 === 0)), rB = Int32Array.from(rozc.filter((_, i) => i % 2 === 1));
  const rRest = new Float32Array(nS), rLam = new Float32Array(nS);
  for (let c = 0; c < nS; c++) rRest[c] = dl2(rA[c], rB[c]);
  const rAt = Number.isFinite(par.sztywnoscRozciagania) ? idt2 / par.sztywnoscRozciagania : 0;
  const nH = scin.length / 2, hA = Int32Array.from(scin.filter((_, i) => i % 2 === 0)), hB = Int32Array.from(scin.filter((_, i) => i % 2 === 1));
  const hRest = new Float32Array(nH), hLam = new Float32Array(nH), hAt = idt2 / par.sztywnoscScinania;
  for (let c = 0; c < nH; c++) hRest[c] = dl2(hA[c], hB[c]);
  const Bz = par.sztywnoscZginania * KOREKTA_ZGINANIA;
  const nB = zgin.length / 3, bA = new Int32Array(nB), bM = new Int32Array(nB), bC = new Int32Array(nB);
  const bH = new Float32Array(nB), bAt = new Float32Array(nB), bLam = new Float32Array(3 * nB);
  for (let c = 0; c < nB; c++) {
    const a = zgin[3 * c], m = zgin[3 * c + 1], cc = zgin[3 * c + 2];
    bA[c] = a; bM[c] = m; bC[c] = cc;
    const mx = (uv[2 * a] + uv[2 * cc]) / 2, my = (uv[2 * a + 1] + uv[2 * cc + 1]) / 2;
    bH[c] = c < nZginWl ? Math.hypot(uv[2 * m] - mx, uv[2 * m + 1] - my) * 0.01 : 0;
    const lw = c < nZginWl ? (dl2(a, m) + dl2(m, cc)) / 2 : zginSzew[c - nZginWl];
    bAt[c] = (lw * lw * lw) / (4 * Bz * lw) * idt2;
  }
  const nBB = zginBrzeg.length / 3, bbA = new Int32Array(nBB), bbM = new Int32Array(nBB), bbC = new Int32Array(nBB);
  const bbAl = new Float32Array(nBB), bbBe = new Float32Array(nBB), bbAt = new Float32Array(nBB), bbLam = new Float32Array(3 * nBB);
  for (let c = 0; c < nBB; c++) {
    const a = zginBrzeg[3 * c], m = zginBrzeg[3 * c + 1], cc = zginBrzeg[3 * c + 2];
    bbA[c] = a; bbM[c] = m; bbC[c] = cc;
    let tx = uv[2 * cc] - uv[2 * a], ty = uv[2 * cc + 1] - uv[2 * a + 1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const rx = (uv[2 * m] - (uv[2 * a] + uv[2 * cc]) / 2) * 0.01, ry = (uv[2 * m + 1] - (uv[2 * a + 1] + uv[2 * cc + 1]) / 2) * 0.01;
    bbAl[c] = rx * tx + ry * ty; bbBe[c] = -rx * ty + ry * tx;   // wzdłuż a→c i w lewo od niego (obrót o 90°)
    const lw = (dl2(a, m) + dl2(m, cc)) / 2;
    bbAt[c] = lw * lw / (4 * Bz) * idt2;
  }
  // masy; przypięte bez masy (ruch wymuszony)
  for (let v = 0; v < n; v++) inv[v] = liniaPrzyp[v] ? 0 : 1 / Math.max(par.masa * mPole[v], 1e-7);
  // 6. przypięcia: cele na obrysie linii ciała (ile cm pod linią: `ponizej`), 1 mm od skóry jak cienki pasek,
  // luz pasa rozłożony równo po obwodzie
  const przypIdx = [], przypStart = [], przypCel = [];
  for (let nr = 1; nr <= rodzajePrzyp.length; nr++) {
    const lista = []; for (let v = 0; v < n; v++) if (liniaPrzyp[v] === nr) lista.push(v);
    if (!lista.length) continue;
    const yL = liniaY(rodzajePrzyp[nr - 1].linia) - rodzajePrzyp[nr - 1].ponizej * 0.01;
    const ring = obrys(C, yL, 0.001), ringU = obrys(C, ramy[czesc[lista[0]]].yTop, odstep);
    const grupyP = new Map();
    for (const v of lista) {
      const r = kor(v);
      let ang = Math.atan2(p[3 * v], p[3 * v + 2]); if (ang < 0) ang += 2 * Math.PI;
      let g = grupyP.get(r); if (!g) grupyP.set(r, g = {cz: [], sx: 0, sz: 0}); g.cz.push(v); g.sx += Math.sin(ang); g.sz += Math.cos(ang);
    }
    const gl = [...grupyP.values()];
    for (const g of gl) { let a = Math.atan2(g.sx, g.sz); if (a < 0) a += 2 * Math.PI; g.ang = a / (2 * Math.PI); }
    gl.sort((x, y) => x.ang - y.ang);
    // krawędzie pasa między grupami (sąsiednie przypięte punkty brzegu tej samej części)
    const wGr = new Map(); gl.forEach((g, i) => g.cz.forEach((v) => wGr.set(v, i)));
    const odl = new Float64Array(gl.length).fill(-1);
    for (let e = 0; e < kA.length; e++) {
      const a = kA[e], b = kB[e]; if (liniaPrzyp[a] !== nr || liniaPrzyp[b] !== nr || !brzeg[a] || !brzeg[b]) continue;
      const ga = wGr.get(a), gb = wGr.get(b); if (ga === gb) continue;
      const k = (gb === (ga + 1) % gl.length) ? ga : (ga === (gb + 1) % gl.length) ? gb : -1; if (k < 0) continue;
      const d = dl2(a, b); if (odl[k] < 0 || d < odl[k]) odl[k] = d;
    }
    let Lf = 0; const cum = [];
    for (let k = 0; k < gl.length; k++) {
      cum.push(Lf);
      if (gl.length === 1) break;
      let d = odl[k]; if (d < 0) { let da = gl[(k + 1) % gl.length].ang - gl[k].ang; if (da < 0) da += 1; d = da * ringU.L; }
      Lf += d;
    }
    if (gl.length === 1) Lf = ring.L;
    let ssx = 0, ssz = 0;
    gl.forEach((g, k) => { const d = (g.ang - cum[k] / Lf) * 2 * Math.PI; ssx += Math.sin(d); ssz += Math.cos(d); });
    const off = Math.atan2(ssx, ssz) / (2 * Math.PI);
    gl.forEach((g, k) => {
      naObrysie(ring, (off + cum[k] / Lf) * ring.L, tmp);
      for (const v of g.cz) { przypIdx.push(v); przypStart.push(p[3 * v], p[3 * v + 1], p[3 * v + 2]); przypCel.push(tmp[0], yL, tmp[1]); }
    });
  }
  const nP = przypIdx.length, pIdx = Int32Array.from(przypIdx), pStart = Float32Array.from(przypStart), pCel = Float32Array.from(przypCel);
  // 7. długie przypięcia (LRA): najkrótsza droga po siatce od przypiętego punktu (szwy jako zero), Dijkstra
  const lKot = new Int32Array(n).fill(-1), lMax = new Float32Array(n);
  {
    const dist = new Float64Array(n).fill(Infinity), sasW = Array.from({length: n}, () => []);
    for (let e = 0; e < kA.length; e++) { const d = dl2(kA[e], kB[e]); sasW[kA[e]].push(kB[e], d); sasW[kB[e]].push(kA[e], d); }
    for (let k = 0; k < nSz; k++) { sasW[szewA[k]].push(szewB[k], 0); sasW[szewB[k]].push(szewA[k], 0); }
    const kopiec = []; const push = (d, v) => { kopiec.push([d, v]); let i = kopiec.length - 1; while (i > 0) { const p2 = (i - 1) >> 1; if (kopiec[p2][0] <= kopiec[i][0]) break; [kopiec[p2], kopiec[i]] = [kopiec[i], kopiec[p2]]; i = p2; } };
    const pop = () => { const top = kopiec[0], last = kopiec.pop(); if (kopiec.length) { kopiec[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < kopiec.length && kopiec[l][0] < kopiec[m][0]) m = l; if (r < kopiec.length && kopiec[r][0] < kopiec[m][0]) m = r; if (m === i) break; [kopiec[m], kopiec[i]] = [kopiec[i], kopiec[m]]; i = m; } } return top; };
    for (let k = 0; k < nP; k++) { const v = pIdx[k]; dist[v] = 0; lKot[v] = v; push(0, v); }
    while (kopiec.length) {
      const [d, v] = pop(); if (d > dist[v]) continue;
      const L = sasW[v];
      for (let j = 0; j < L.length; j += 2) { const u = L[j], nd = d + L[j + 1]; if (nd < dist[u]) { dist[u] = nd; lKot[u] = lKot[v]; push(nd, u); } }
    }
    const zapasL = par.rozciagliwosc ? 1.0 + (par.granicaRozciagniecia - 1) * 0.2 : 1.005;   // PBD rozciąga tkaninę pod ciężarem; LRA trzyma to blisko wykroju
    for (let v = 0; v < n; v++) lMax[v] = Number.isFinite(dist[v]) ? dist[v] * zapasL + 0.001 : 0;
  }
  // 8. zderzenia tkaniny ze sobą: pomijane pary blisko siebie na wykroju i pasy przy szwach
  const szewny = new Uint8Array(n);
  for (let k = 0; k < nSz; k++) { szewny[szewA[k]] = 1; szewny[szewB[k]] = 1; }
  for (let r = 0; r < 2; r++) { const nowe = []; for (let v = 0; v < n; v++) if (szewny[v]) for (const u of sas[v]) if (!szewny[u]) nowe.push(u); for (const u of nowe) szewny[u] = 1; }
  return utworzSymulacje({C, par, n, p, q, inv, uv, tri, czesc, brzeg, mPole, inst, h, nS, rA, rB, rRest, rLam, rAt, nH, hA, hB, hRest, hLam, hAt,
    nB, bA, bM, bC, bH, bAt, bLam, nBB, bbA, bbM, bbC, bbAl, bbBe, bbAt, bbLam, nSz, szewA, szewB, szewR0, nP, pIdx, pStart, pCel, lKot, lMax, szewny, siatki, baza, ramy, kraw: {kA, kB},
    nitkaX, nitkaY});
}

// rama części na płasko: góra = +y wykroju (talia), x rośnie z kątem na ciele. Punkt odniesienia (px, py): `uklad.punkt`
// albo środek pasa u góry. Stożek, gdy linia pasa (przypięta albo zszyta z paskiem) jest łukiem ze środkiem nad nią
// (spódnica z koła): wtedy psiRef to kąt punktu odniesienia wokół środka łuku.
function ramaCzesci(I, s, h, pas) {
  const r = {ux: 0, uy: 1, rx: 1, ry: 0, stozek: false};
  let ymax = -Infinity; for (let i = 0; i < s.n; i++) if (s.Y[i] > ymax) ymax = s.Y[i];
  let top = ymax;
  if (pas.length) { top = -Infinity; for (const t of pas) if (t[1] > top) top = t[1]; }
  let a0 = Infinity, a1 = -Infinity;
  for (let i = 0; i < s.n; i++) { if (s.Y[i] < top - 10) continue; if (s.X[i] < a0) a0 = s.X[i]; if (s.X[i] > a1) a1 = s.X[i]; }
  r.szer = Math.max(a1 - a0, h);
  r.px = I.punkt ? I.punkt[0] : (a0 + a1) / 2; r.py = I.punkt ? I.punkt[1] : top;
  const ok = pas.length >= 5 ? okrag(pas) : null;
  if (ok) {
    let cx = 0, cy = 0; for (const t of pas) { cx += t[0]; cy += t[1]; } cx /= pas.length; cy /= pas.length;
    let span = 0; for (const t of pas) span = Math.max(span, Math.hypot(t[0] - cx, t[1] - cy));
    if (ok.r < 6 * span && ok.y - cy > 0.2 * ok.r) {
      r.stozek = true; r.cx = ok.x; r.cy = ok.y; r.rho = ok.r;
      let p0 = Infinity, p1 = -Infinity;
      for (let i = 0; i < s.n; i++) { const psi = Math.atan2(s.X[i] - ok.x, -(s.Y[i] - ok.y)); if (psi < p0) p0 = psi; if (psi > p1) p1 = psi; }
      r.psiRef = I.punkt ? Math.atan2(I.punkt[0] - ok.x, -(I.punkt[1] - ok.y)) : (p0 + p1) / 2;
      r.szer = (p1 - p0) * ok.r;
    }
  }
  return r;
}

/* ---------- 7. Symulacja ---------- */
function utworzSymulacje(D) {
  const {C, par, n, p, q, inv, tri, uv} = D;
  // tłumienie: opór powietrza z karty + stałe 2,5/s (tarcie wewnętrzne tkaniny), żeby ułożenie kończyło się po kilku sekundach
  // (wynik w spoczynku od tłumienia nie zależy, zależy tylko czas dojścia)
  const th = par.grubosc, zasieg = Math.min(th + 0.015, 0.9 * C.pasmo), tlum = Math.exp(-(par.opor + 2.5) * DT), mu = Math.min(0.9, Math.max(0, par.tarcie));
  const migawka = Float32Array.from(p);
  const blisko = new Int32Array(n), nacisk = new Float32Array(n), pchniecie = new Float32Array(n);
  // pamięć próbek brył: para plastrów i najbliższy kawałek w każdym (z pełnej próbki na początku kroku)
  C.B; const cJ = new Int32Array(n), cK0 = new Int32Array(n), cK1 = new Int32Array(n), wPoblizu = new Uint8Array(n);
  // do map: odwrotność macierzy krawędzi trójkąta na płasko (m) i trójkąty przy wierzchołku (CSR)
  const nT = tri.length / 3, dmInv = new Float32Array(4 * nT), trPole = new Float32Array(nT);
  const vtStart = new Int32Array(n + 1), vtLista = new Int32Array(tri.length);
  for (let t = 0; t < nT; t++) {
    const a = tri[3 * t], b = tri[3 * t + 1], c = tri[3 * t + 2];
    const e1x = (uv[2 * b] - uv[2 * a]) * 0.01, e1y = (uv[2 * b + 1] - uv[2 * a + 1]) * 0.01, e2x = (uv[2 * c] - uv[2 * a]) * 0.01, e2y = (uv[2 * c + 1] - uv[2 * a + 1]) * 0.01;
    const det = e1x * e2y - e2x * e1y, id = Math.abs(det) > 1e-14 ? 1 / det : 0;
    dmInv[4 * t] = e2y * id; dmInv[4 * t + 1] = -e2x * id; dmInv[4 * t + 2] = -e1y * id; dmInv[4 * t + 3] = e1x * id;
    trPole[t] = Math.abs(det) / 2;
    vtStart[a + 1]++; vtStart[b + 1]++; vtStart[c + 1]++;
  }
  for (let i = 0; i < n; i++) vtStart[i + 1] += vtStart[i];
  { const poz = vtStart.slice(0, n); for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) vtLista[poz[tri[3 * t + k]]++] = t; }
  // zderzenia ze sobą: hasz przestrzenny
  const dW = Math.max(0.008, Math.min(0.013, D.h * 0.01 * 0.7)), ihW = 1 / dW, d2min = dW * dW, skipL2 = (2.5 * D.h * 0.01) ** 2;
  let H = 1; while (H < 2 * n) H <<= 1;
  const hStart = new Int32Array(H + 1), hIle = new Int32Array(H), hKom = new Int32Array(n), hPos = new Int32Array(n);
  const hasz = (x, y, z) => (Math.imul(x, 92837111) ^ Math.imul(y, 689287499) ^ Math.imul(z, 283923481)) & (H - 1);
  const {nS, rA, rB, rRest, rLam, rAt, nH, hA, hB, hRest, hLam, hAt, nB, bA, bM, bC, bH, bAt, bLam, nBB, bbA, bbM, bbC, bbAl, bbBe, bbAt, bbLam, nSz, szewA, szewB, szewR0, nP, pIdx, pStart, pCel, lKot, lMax, szewny, czesc} = D;
  const bbN = new Float32Array(3 * nBB);   // normalne w środkach trójek przy brzegu
  const sim = {
    n, p, q, inv, tri, uv, czesc, dt: DT, iteracje: 12, czas: 0, krokow: 0, spokojnych: 0, ulozonaPo: -1, ostatniaV: 0, wKontakcie: 0,
    oknaSpokoju: 0, ruchOkna: null, powod: null,
    wlasne: true, parWlasnych: 0, par, cialo: C, dane: D, nacisk, zwolniona: false,
    get ulozona() { return this.ulozonaPo > 0 || this.czas >= LIMIT_CZASU; },
    krok() {
      const p = this.p, q = this.q, inv = this.inv, gdt2 = G * DT * DT, t = this.czas;
      for (let i = 0; i < n; i++) {   // Verlet z tłumieniem
        if (inv[i] === 0) continue;
        const k3 = 3 * i, x = p[k3], y = p[k3 + 1], z = p[k3 + 2];
        p[k3] = x + (x - q[k3]) * tlum; p[k3 + 1] = y + (y - q[k3 + 1]) * tlum - gdt2; p[k3 + 2] = z + (z - q[k3 + 2]) * tlum;
        q[k3] = x; q[k3 + 1] = y; q[k3 + 2] = z;
      }
      // przypięcia: płynnie od ułożenia do linii ciała, potem nieruchomo
      const u = Math.min(1, t / T_PRZYPIECIA), w = u * u * (3 - 2 * u);
      for (let k = 0; k < nP; k++) {
        const v = 3 * pIdx[k], s3 = 3 * k;
        q[v] = p[v]; q[v + 1] = p[v + 1]; q[v + 2] = p[v + 2];
        p[v] = pStart[s3] + (pCel[s3] - pStart[s3]) * w; p[v + 1] = pStart[s3 + 1] + (pCel[s3 + 1] - pStart[s3 + 1]) * w; p[v + 2] = pStart[s3 + 2] + (pCel[s3 + 2] - pStart[s3 + 2]) * w;
      }
      rLam.fill(0); hLam.fill(0); bLam.fill(0); bbLam.fill(0); pchniecie.fill(0);
      // normalne w środkach trójek przy brzegu (raz na krok, z trójkątów wokół punktu)
      for (let c = 0; c < nBB; c++) {
        const m = bbM[c]; let nx = 0, ny = 0, nz = 0;
        for (let j = vtStart[m]; j < vtStart[m + 1]; j++) {
          const t = 3 * vtLista[j], a = 3 * tri[t], b = 3 * tri[t + 1], d = 3 * tri[t + 2];
          const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
          nx += uy * vz - uz * vy; ny += uz * vx - ux * vz; nz += ux * vy - uy * vx;
        }
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; bbN[3 * c] = nx / l; bbN[3 * c + 1] = ny / l; bbN[3 * c + 2] = nz / l;
      }
      const szyje = t < T_SZYCIA, fSzew = szyje ? 1 - t / T_SZYCIA : 0, lra = !szyje;
      let nb = 0;
      wPoblizu.fill(0);
      for (let i = 0; i < n; i++) {
        if (inv[i] === 0) continue;
        probka(C, p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        if (sD < zasieg) { blisko[nb++] = i; wPoblizu[i] = 1; cJ[i] = pJ; cK0[i] = pK0; cK1[i] = pK1; }
      }
      for (let it = 0; it < this.iteracje; it++) {
        for (let c = 0; c < nS; c++) {        // rozciąganie: PBD (nierozciągliwa) albo XPBD
          const a = rA[c], b = rB[c], wa = inv[a], wb = inv[b], ww = wa + wb;
          if (ww === 0) continue;
          const ka = 3 * a, kb = 3 * b, dx = p[kb] - p[ka], dy = p[kb + 1] - p[ka + 1], dz = p[kb + 2] - p[ka + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz); if (len < 1e-9) continue;
          let s;
          if (rAt === 0) s = (rRest[c] - len) / (len * ww);
          else { const dl = (rRest[c] - len - rAt * rLam[c]) / (ww + rAt); rLam[c] += dl; s = dl / len; }
          p[ka] -= wa * s * dx; p[ka + 1] -= wa * s * dy; p[ka + 2] -= wa * s * dz;
          p[kb] += wb * s * dx; p[kb + 1] += wb * s * dy; p[kb + 2] += wb * s * dz;
        }
        for (let c = 0; c < nH; c++) {        // ścinanie (XPBD)
          const a = hA[c], b = hB[c], wa = inv[a], wb = inv[b], ww = wa + wb;
          if (ww === 0) continue;
          const ka = 3 * a, kb = 3 * b, dx = p[kb] - p[ka], dy = p[kb + 1] - p[ka + 1], dz = p[kb + 2] - p[ka + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz); if (len < 1e-9) continue;
          const dl = (hRest[c] - len - hAt * hLam[c]) / (ww + hAt); hLam[c] += dl; const s = dl / len;
          p[ka] -= wa * s * dx; p[ka + 1] -= wa * s * dy; p[ka + 2] -= wa * s * dz;
          p[kb] += wb * s * dx; p[kb + 1] += wb * s * dy; p[kb + 2] += wb * s * dz;
        }
        for (let c = 0; c < nB; c++) {        // zginanie (XPBD), więz wektorowy C = m − (a + c)/2 (gładki, bez drgań w zerze)
          const a = bA[c], m = bM[c], cc = bC[c], wa = inv[a], wm = inv[m], wc = inv[cc], ww = wm + 0.25 * (wa + wc);
          if (ww === 0) continue;
          const ka = 3 * a, km = 3 * m, kc = 3 * cc, l3 = 3 * c, at = bAt[c], den = 1 / (ww + at);
          const ex = p[km] - 0.5 * (p[ka] + p[kc]), ey = p[km + 1] - 0.5 * (p[ka + 1] + p[kc + 1]), ez = p[km + 2] - 0.5 * (p[ka + 2] + p[kc + 2]);
          const dx = (-ex - at * bLam[l3]) * den, dy = (-ey - at * bLam[l3 + 1]) * den, dz = (-ez - at * bLam[l3 + 2]) * den;
          bLam[l3] += dx; bLam[l3 + 1] += dy; bLam[l3 + 2] += dz;
          p[km] += wm * dx; p[km + 1] += wm * dy; p[km + 2] += wm * dz;
          const ha = 0.5 * wa, hc = 0.5 * wc;
          p[ka] -= ha * dx; p[ka + 1] -= ha * dy; p[ka + 2] -= ha * dz;
          p[kc] -= hc * dx; p[kc + 1] -= hc * dy; p[kc + 2] -= hc * dz;
        }
        for (let c = 0; c < nBB; c++) {       // zginanie przy brzegu: m − (a + c)/2 − r, r z przesunięcia na wykroju
          const a = bbA[c], m = bbM[c], cc = bbC[c], wa = inv[a], wm = inv[m], wc = inv[cc], ww = wm + 0.25 * (wa + wc);
          if (ww === 0) continue;
          const ka = 3 * a, km = 3 * m, kc = 3 * cc, l3 = 3 * c, at = bbAt[c], den = 1 / (ww + at);
          let tx = p[kc] - p[ka], ty = p[kc + 1] - p[ka + 1], tz = p[kc + 2] - p[ka + 2]; const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          const nx = bbN[l3], ny = bbN[l3 + 1], nz = bbN[l3 + 2], bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;   // n × t: w lewo od t
          const al = bbAl[c], be = bbBe[c];
          const ex = p[km] - 0.5 * (p[ka] + p[kc]) - al * tx - be * bx, ey = p[km + 1] - 0.5 * (p[ka + 1] + p[kc + 1]) - al * ty - be * by, ez = p[km + 2] - 0.5 * (p[ka + 2] + p[kc + 2]) - al * tz - be * bz;
          const dx = (-ex - at * bbLam[l3]) * den, dy = (-ey - at * bbLam[l3 + 1]) * den, dz = (-ez - at * bbLam[l3 + 2]) * den;
          bbLam[l3] += dx; bbLam[l3 + 1] += dy; bbLam[l3 + 2] += dz;
          p[km] += wm * dx; p[km + 1] += wm * dy; p[km + 2] += wm * dz;
          const ha = 0.5 * wa, hc = 0.5 * wc;
          p[ka] -= ha * dx; p[ka + 1] -= ha * dy; p[ka + 2] -= ha * dz;
          p[kc] -= hc * dx; p[kc + 1] -= hc * dy; p[kc + 2] -= hc * dz;
        }
        for (let c = 0; c < nSz; c++) {       // szwy: odległość maleje do zera, potem stałe połączenie
          const a = szewA[c], b = szewB[c], wa = inv[a], wb = inv[b], ww = wa + wb;
          if (ww === 0) continue;
          const ka = 3 * a, kb = 3 * b, dx = p[kb] - p[ka], dy = p[kb + 1] - p[ka + 1], dz = p[kb + 2] - p[ka + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz), r = szewR0[c] * fSzew;
          if (len <= r || len < 1e-12) continue;
          const s = (r - len) / (len * ww);
          p[ka] -= wa * s * dx; p[ka + 1] -= wa * s * dy; p[ka + 2] -= wa * s * dz;
          p[kb] += wb * s * dx; p[kb + 1] += wb * s * dy; p[kb + 2] += wb * s * dz;
        }
        if (lra) for (let i = 0; i < n; i++) {   // długie przypięcia: tylko gdy za daleko od pasa
          const kt = lKot[i]; if (inv[i] === 0 || kt < 0) continue;
          const k3 = 3 * i, kk = 3 * kt, dx = p[k3] - p[kk], dy = p[k3 + 1] - p[kk + 1], dz = p[k3 + 2] - p[kk + 2];
          const d2 = dx * dx + dy * dy + dz * dz, m = lMax[i];
          if (d2 > m * m) { const s = m / Math.sqrt(d2); p[k3] = p[kk] + dx * s; p[k3 + 1] = p[kk + 1] + dy * s; p[k3 + 2] = p[kk + 2] + dz * s; }
        }
        kolizje(p, nb);
      }
      if (this.wlasne && !szyje) this.parWlasnych = wlasne(p, q, inv);
      kolizje(p, nb);
      // tarcie: w kontakcie tłumię ruch styczny; przy szyciu i chwilę po nim bez tarcia, żeby tkanina rozłożyła się
      // równo wokół ciała (jak w programach do szycia 3D), a nie została tam, gdzie leżała w ułożeniu
      let kontakt = 0;
      const muT = t < T_SZYCIA + 0.5 ? 0 : mu;
      for (let k = 0; k < nb; k++) {
        const i = blisko[k], k3 = 3 * i;
        if (!probkaPamiec(C, p[k3], p[k3 + 1], p[k3 + 2], cJ[i], cK0[i], cK1[i])) { cJ[i] = pJ; cK0[i] = pK0; cK1[i] = pK1; }
        if (sD > th + 0.0005) continue;
        kontakt++;
        const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ) || 1, nx = sX / g, ny = sY / g, nz = sZ / g;
        const dx = p[k3] - q[k3], dy = p[k3 + 1] - q[k3 + 1], dz = p[k3 + 2] - q[k3 + 2], dn = dx * nx + dy * ny + dz * nz;
        p[k3] -= (dx - dn * nx) * muT; p[k3 + 1] -= (dy - dn * ny) * muT; p[k3 + 2] -= (dz - dn * nz) * muT;
      }
      kolizje(p, nb);
      kolizjeSrodkow(p, inv);
      this.wKontakcie = kontakt;
      for (let i = 0; i < n; i++) nacisk[i] = nacisk[i] * 0.9 + pchniecie[i] * 0.1;
      // spoczynek: średnia prędkość poniżej 1 cm/s przez 0,5 s (po szyciu); po 8 s wystarczy 3 cm/s (sztywne tkaniny
      // potrafią długo przeskakiwać między dwoma ułożeniami fałdy, a obraz już się nie zmienia)
      let v2 = 0, ile = 0;
      for (let i = 0; i < n; i++) { if (inv[i] === 0) continue; const k3 = 3 * i, a = p[k3] - q[k3], b = p[k3 + 1] - q[k3 + 1], c = p[k3 + 2] - q[k3 + 2]; v2 += a * a + b * b + c * c; ile++; }
      const v = Math.sqrt(v2 / Math.max(1, ile)) / DT;
      this.ostatniaV = v; this.krokow++; this.czas = this.krokow * DT;
      this.spokojnych = (v < 0.01 || (v < 0.03 && this.czas > 8)) && this.czas > T_SZYCIA + 0.3 ? this.spokojnych + 1 : 0;
      if (this.ulozonaPo < 0 && this.spokojnych >= Math.round(0.5 / DT) && this.ruchOkna != null && this.ruchOkna < 2 * RUCH_SR) { this.ulozonaPo = this.krokow; this.powod = 'predkosc'; }
      // ruch widoczny: co OKNO_RUCHU s przesunięcie od poprzedniej migawki (bez drgań w miejscu, które średnia prędkość liczy);
      // dwa okna z rzędu ze średnim przesunięciem poniżej RUCH_SR i 99 % punktów poniżej RUCH_MAX: kształt już się nie zmienia
      if (this.krokow % KROKI_OKNA === 0) {
        if (this.czas > T_SZYCIA + 0.3) {
          let suma = 0, duzo = 0, ileR = 0;
          for (let i = 0; i < n; i++) {
            if (inv[i] === 0) continue;
            const k3 = 3 * i, a = p[k3] - migawka[k3], b = p[k3 + 1] - migawka[k3 + 1], c = p[k3 + 2] - migawka[k3 + 2], d2 = a * a + b * b + c * c;
            suma += Math.sqrt(d2); if (d2 > RUCH_MAX * RUCH_MAX) duzo++; ileR++;
          }
          const sr = suma / Math.max(1, ileR);
          this.ruchOkna = sr; this.oknaSpokoju = sr < RUCH_SR && duzo <= 0.01 * ileR ? this.oknaSpokoju + 1 : 0;
          if (this.ulozonaPo < 0 && this.oknaSpokoju >= 2) { this.ulozonaPo = this.krokow; this.powod = 'ruch'; }
        }
        migawka.set(p);
      }
    },
    // normalne wierzchołków (suma normalnych trójkątów ważona polem)
    normalne(out) {
      out.fill(0); const p = this.p;
      for (let t = 0; t < tri.length; t += 3) {
        const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        out[a] += nx; out[a + 1] += ny; out[a + 2] += nz; out[b] += nx; out[b + 1] += ny; out[b + 2] += nz; out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
      }
      for (let i = 0; i < out.length; i += 3) { const l = Math.sqrt(out[i] * out[i] + out[i + 1] * out[i + 1] + out[i + 2] * out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
    },
    dmInv, trPole, vtStart, vtLista, nT,
    rozciagniecie: () => rozciagniecie(sim),
    mapa: (rodzaj, out) => mapa(sim, rodzaj, out),
    pomiary: () => pomiary(sim),
    bajty() {
      let s = 0; for (const a of [p, q, inv, uv, tri, czesc, blisko, nacisk, pchniecie, dmInv, trPole, vtStart, vtLista, hStart, hIle, hKom, hPos, rA, rB, rRest, rLam, hA, hB, hRest, hLam, bA, bM, bC, bH, bAt, bLam, szewA, szewB, szewR0, pIdx, pStart, pCel, lKot, lMax, szewny]) s += a.byteLength;
      return s;
    },
    zwolnij() { this.zwolniona = true; for (const k of ['p', 'q', 'inv', 'uv', 'tri', 'dane', 'nacisk']) this[k] = null; },
  };
  function kolizje(p, nb) {
    for (let k = 0; k < nb; k++) {
      const i = blisko[k], k3 = 3 * i;
      if (!probkaPamiec(C, p[k3], p[k3 + 1], p[k3 + 2], cJ[i], cK0[i], cK1[i])) { cJ[i] = pJ; cK0[i] = pK0; cK1[i] = pK1; }
      if (sD < th) {
        const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ);
        if (g > 0) { const d = (th - sD) / g; p[k3] += sX * d; p[k3 + 1] += sY * d; p[k3 + 2] += sZ * d; pchniecie[i] += th - sD; }
      }
      if (p[k3 + 1] < th) p[k3 + 1] = th;   // podłoga
    }
  }
  // środki trójkątów: na wypukłych miejscach ciała (boki bioder) płaski trójkąt między wierzchołkami nad skórą potrafi
  // zanurzyć się środkiem; wtedy cały trójkąt idzie na zewnątrz
  const thS = 0.6 * th;
  function kolizjeSrodkow(p, inv) {
    for (let t = 0; t < tri.length; t += 3) {
      if (!(wPoblizu[tri[t]] | wPoblizu[tri[t + 1]] | wPoblizu[tri[t + 2]])) continue;   // trójkąt daleko od ciała
      const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
      probka(C, (p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
      if (sD >= thS) continue;
      const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ); if (g === 0) continue;
      const d = (thS - sD) / g, dx = sX * d, dy = sY * d, dz = sZ * d;
      if (inv[tri[t]] > 0) { p[a] += dx; p[a + 1] += dy; p[a + 2] += dz; }
      if (inv[tri[t + 1]] > 0) { p[b] += dx; p[b + 1] += dy; p[b + 2] += dz; }
      if (inv[tri[t + 2]] > 0) { p[c] += dx; p[c + 1] += dy; p[c + 2] += dz; }
    }
  }
  function wlasne(p, q, inv) {
    hIle.fill(0);
    for (let i = 0; i < n; i++) { const h = hasz(Math.floor(p[3 * i] * ihW), Math.floor(p[3 * i + 1] * ihW), Math.floor(p[3 * i + 2] * ihW)); hKom[i] = h; hIle[h]++; }
    let acc = 0; for (let h = 0; h < H; h++) { hStart[h] = acc; acc += hIle[h]; } hStart[H] = acc;
    for (let i = 0; i < n; i++) { const h = hKom[i]; hPos[hStart[h] + (--hIle[h])] = i; }
    let par_ = 0;
    for (let i = 0; i < n; i++) {
      const wi = inv[i]; if (wi === 0) continue;
      const k3 = 3 * i, cx = Math.floor(p[k3] * ihW), cy = Math.floor(p[k3 + 1] * ihW), cz = Math.floor(p[k3 + 2] * ihW), ci = czesc[i];
      const ui = uv[2 * i], vi = uv[2 * i + 1], si = szewny[i];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const h = hasz(cx + dx, cy + dy, cz + dz);
        for (let t = hStart[h], e = hStart[h + 1]; t < e; t++) {
          const j = hPos[t]; if (j <= i) continue;
          if (czesc[j] === ci) { const du = (uv[2 * j] - ui) * 0.01, dv = (uv[2 * j + 1] - vi) * 0.01; if (du * du + dv * dv < skipL2) continue; }
          else if (si && szewny[j]) continue;
          const j3 = 3 * j, ex = p[j3] - p[k3], ey = p[j3 + 1] - p[k3 + 1], ez = p[j3 + 2] - p[k3 + 2], d2 = ex * ex + ey * ey + ez * ez;
          if (d2 >= d2min || d2 < 1e-14) continue;
          const wj = inv[j], ww = wi + wj; if (ww === 0) continue;
          const d = Math.sqrt(d2);
          // tylko pary, które się zbliżają albo są już głęboko: w spoczynku fałdy nie drgają na granicy odstępu
          const zbl = ((p[j3] - q[j3]) - (p[k3] - q[k3])) * ex + ((p[j3 + 1] - q[j3 + 1]) - (p[k3 + 1] - q[k3 + 1])) * ey + ((p[j3 + 2] - q[j3 + 2]) - (p[k3 + 2] - q[k3 + 2])) * ez;
          if (zbl >= 0 && d > 0.6 * dW) continue;
          const sk = 0.5 * (dW - d) / (d * ww);
          p[k3] -= ex * sk * wi; p[k3 + 1] -= ey * sk * wi; p[k3 + 2] -= ez * sk * wi;
          p[j3] += ex * sk * wj; p[j3 + 1] += ey * sk * wj; p[j3 + 2] += ez * sk * wj;
          par_++;
        }
      }
    }
    return par_;
  }
  return sim;
}

/* ---------- 8. Mapy dopasowania ----------
   Rozciągnięcie: wydłużenie tkaniny po nitce albo w poprzek względem wykroju (średnia przy wierzchołku, wygładzona).
   Dopasowanie: tylko tam, gdzie tkanina dotyka ciała; rozciągnięcie ponad zapas tkaniny (granicaRozciagniecia − 1):
   od 25 % zapasu „ciasno”, od 60 % „bardzo ciasno”, od 100 % „nie da się włożyć”; reszta „swobodnie”. Nacisk: siła, którą ciało odpycha tkaninę, na metr kwadratowy (Pa):
   p = gęstość powierzchniowa × przesunięcie w kroku / dt² (średnia krocząca z ok. 10 kroków).
   Paleta danych (nie barwa aplikacji; płótno i legenda są białe także w trybie ciemnym): rozciągnięcie niebieski–szary–czerwony
   (100 %, 110 %, 120 % i więcej), ramiona o równej jasności, szary środek widoczny na bieli; dopasowanie: „swobodnie” neutralny
   jasnoszary, kolor tylko tam, gdzie jest problem: pomarańcz, cynober, ciemna czerwień (coraz ciemniej, bez zieleni i żółci);
   nacisk jedna barwa od jasnej do ciemnej. Sąsiednie stopnie różnią się o ΔE ≥ 13 (OKLab × 100), także przy daltonizmie. */
const NEUTRALNY = '#dcdcdc';
const PALETA = {
  rozciagniecie: [[1.00, '#1b64be'], [1.05, '#6aabf1'], [1.10, NEUTRALNY], [1.15, '#ef7f7f'], [1.20, '#c8302f']],
  dopasowanie: [NEUTRALNY, '#f5a25d', '#e8592f', '#b2161c'],
  nacisk: [[0, '#efefef'], [5, '#b6d5f8'], [50, '#519ced'], [500, '#1757ac'], [5000, '#0e3d7e']],
};
const LEGENDA = {
  rozciagniecie: {tytul: 'Rozciągnięcie tkaniny', skala: true, punkty: ['100 %', '105 %', '110 %', '115 %', '120 % i więcej']},
  dopasowanie: {tytul: 'Dopasowanie', etykiety: ['Swobodnie', 'Ciasno', 'Bardzo ciasno', 'Nie da się włożyć']},
  nacisk: {tytul: 'Nacisk na ciało', skala: true, punkty: ['Brak', 'Dotyk', 'Lekki', 'Wyraźny', 'Mocny']},
};
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL_RGB = {
  rozciagniecie: PALETA.rozciagniecie.map(([v, c]) => [v, hexRgb(c)]),
  dopasowanie: PALETA.dopasowanie.map(hexRgb),
  nacisk: PALETA.nacisk.map(([v, c]) => [Math.log10(1 + v), hexRgb(c)]),
};
function skala(tab, v, out, o) {
  if (v <= tab[0][0]) { const c = tab[0][1]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; return; }
  for (let k = 1; k < tab.length; k++) if (v <= tab[k][0]) {
    const [v0, c0] = tab[k - 1], [v1, c1] = tab[k], u = (v - v0) / (v1 - v0);
    out[o] = c0[0] + (c1[0] - c0[0]) * u; out[o + 1] = c0[1] + (c1[1] - c0[1]) * u; out[o + 2] = c0[2] + (c1[2] - c0[2]) * u; return;
  }
  const c = tab[tab.length - 1][1]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2];
}
// rozciągnięcie po nitkach: przy każdym wierzchołku średnia długość / spoczynkowa krawędzi po nitce i osobno w poprzek
// (krawędzie skosu pomijane), trzy wygładzenia przez sąsiednie trójkąty (ok. 2 oczka siatki), wynik: większy z dwóch kierunków.
// Średnia, nie maksimum: PBD zostawia drobne przemienne ściśnięcia i rozciągnięcia, które nie są dopasowaniem.
function rozciagniecie(sim) {
  const p = sim.p, n = sim.n, D = sim.dane, tri = sim.tri, nT = sim.nT, vs = sim.vtStart, vl = sim.vtLista, pole = sim.trPole;
  const k = sim._rk || (sim._rk = {o: new Float32Array(n), w: new Float32Array(n), so: new Float32Array(n), sw: new Float32Array(n), t: new Float32Array(nT), out: new Float32Array(n)});
  k.o.fill(0); k.w.fill(0); k.so.fill(0); k.sw.fill(0);
  const uv = sim.uv, czesc = sim.czesc, gx = D.nitkaX, gy = D.nitkaY;
  for (let c = 0; c < D.nS; c++) {
    const a = D.rA[c], b = D.rB[c], ka = 3 * a, kb = 3 * b;
    const r = Math.hypot(p[kb] - p[ka], p[kb + 1] - p[ka + 1], p[kb + 2] - p[ka + 2]) / D.rRest[c];
    const I = czesc[a], dx = uv[2 * b] - uv[2 * a], dy = uv[2 * b + 1] - uv[2 * a + 1];
    const poNitce = Math.abs(dx * gx[I] + dy * gy[I]) > 0.7 * Math.hypot(dx, dy);
    if (poNitce) { k.o[a] += r; k.so[a]++; k.o[b] += r; k.so[b]++; } else { k.w[a] += r; k.sw[a]++; k.w[b] += r; k.sw[b]++; }
  }
  const wygladz = (v, ile) => {
    for (let i = 0; i < n; i++) v[i] = ile[i] ? v[i] / ile[i] : NaN;
    for (let pass = 0; pass < 3; pass++) {
      for (let t = 0; t < nT; t++) {
        let s = 0, m = 0; for (let j = 0; j < 3; j++) { const x = v[tri[3 * t + j]]; if (x === x) { s += x; m++; } }
        k.t[t] = m ? s / m : NaN;
      }
      for (let i = 0; i < n; i++) {
        let s = 0, w = 0; for (let j = vs[i]; j < vs[i + 1]; j++) { const t = vl[j], x = k.t[t]; if (x === x) { s += x * pole[t]; w += pole[t]; } }
        v[i] = w > 0 ? s / w : 1;
      }
    }
  };
  wygladz(k.o, k.so); wygladz(k.w, k.sw);
  for (let i = 0; i < n; i++) k.out[i] = Math.max(k.o[i], k.w[i]);
  return k.out;
}
// w kontakcie z ciałem (do 4 mm ponad odstęp tkaniny): tylko tam tkanina może być za ciasna
function kontakt(sim) {
  const p = sim.p, n = sim.n, C = sim.cialo, gr = sim.par.grubosc + 0.004, out = sim._kon || (sim._kon = new Uint8Array(n));
  for (let i = 0; i < n; i++) { probka(C, p[3 * i], p[3 * i + 1], p[3 * i + 2]); out[i] = sD < gr ? 1 : 0; }
  return out;
}
function poziomDopasowania(r, granica) {
  const e = (r - 1) / Math.max(1e-6, granica - 1);
  return e >= 1 ? 3 : e >= 0.6 ? 2 : e >= 0.25 ? 1 : 0;
}
function naciskPa(sim, i) { return sim.par.masa * sim.nacisk[i] / (DT * DT); }
// kolory mapy w out (Uint8Array RGBA, 4 na wierzchołek)
function mapa(sim, rodzaj, out) {
  const n = sim.n, c = [0, 0, 0];
  if (rodzaj === 'rozciagniecie' || rodzaj === 'dopasowanie') {
    const r = rozciagniecie(sim), gr = sim.par.granicaRozciagniecia, kon = rodzaj === 'dopasowanie' ? kontakt(sim) : null;
    for (let i = 0; i < n; i++) {
      if (rodzaj === 'rozciagniecie') skala(PAL_RGB.rozciagniecie, r[i], c, 0);
      else { const k = PAL_RGB.dopasowanie[kon[i] ? poziomDopasowania(r[i], gr) : 0]; c[0] = k[0]; c[1] = k[1]; c[2] = k[2]; }
      out[4 * i] = c[0]; out[4 * i + 1] = c[1]; out[4 * i + 2] = c[2]; out[4 * i + 3] = 255;
    }
  } else if (rodzaj === 'nacisk') {
    for (let i = 0; i < n; i++) {
      skala(PAL_RGB.nacisk, Math.log10(1 + naciskPa(sim, i)), c, 0);
      out[4 * i] = c[0]; out[4 * i + 1] = c[1]; out[4 * i + 2] = c[2]; out[4 * i + 3] = 255;
    }
  }
  return out;
}

/* ---------- 9. Pomiary: przenikanie (dokładnie do siatki ciała), szwy, rozciągnięcie, dopasowanie ---------- */
function pomiary(sim) {
  const C = sim.cialo, p = sim.p, n = sim.n, D = sim.dane;
  let pod = 0, min = Infinity, podSrodki = 0;
  for (let i = 0; i < n; i++) { const d = odlegloscDokladna(C, p[3 * i], p[3 * i + 1], p[3 * i + 2]); if (d < 0) pod++; if (d < min) min = d; }
  const tri = sim.tri;
  for (let t = 0; t < tri.length; t += 3) {
    const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
    const d = odlegloscDokladna(C, (p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
    if (d < 0) podSrodki++;
  }
  let szMax = 0, szSum = 0;
  for (let k = 0; k < D.nSz; k++) {
    const a = 3 * D.szewA[k], b = 3 * D.szewB[k], d = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]);
    if (d > szMax) szMax = d; szSum += d;
  }
  const r = rozciagniecie(sim), gr = sim.par.granicaRozciagniecia, kon = kontakt(sim), poz = [0, 0, 0, 0];
  let rMax = 0, nKon = 0; for (let i = 0; i < n; i++) { if (r[i] > rMax) rMax = r[i]; nKon += kon[i]; poz[kon[i] ? poziomDopasowania(r[i], gr) : 0]++; }
  let nMax = 0; for (let i = 0; i < n; i++) nMax = Math.max(nMax, naciskPa(sim, i));
  return {czastki: n, trojkaty: tri.length / 3, przenikanie: pod, przenikanieSrodkow: podSrodki, minOdlegloscMm: min * 1000,
    szwyPar: D.nSz, szwyMaxMm: szMax * 1000, szwySrMm: D.nSz ? szSum / D.nSz * 1000 : 0, rozciagniecieMax: rMax,
    dopasowanie: {swobodnie: poz[0], ciasno: poz[1], bardzoCiasno: poz[2], nieWlozysz: poz[3]}, wKontakcie: nKon, naciskMaxPa: nMax,
    czas: sim.czas, ulozonaPo: sim.ulozonaPo > 0 ? sim.ulozonaPo * DT : null};
}

/* ---------- 10. Jakość: krótki pomiar przy starcie ----------
   Punkty rzadkiej siatki symulacji; strona rysuje siatkę podzieloną (część 11), ok. 4 × więcej punktów. */
const POZIOMY = {szybka: 1000, zwykla: 1500, dokladna: 2000};
// ms na cząstkę i krok z próbnej symulacji: 8 kroków szycia, 12 kroków po szyciu (kod musi się skompilować), potem trzy
// serie po 8 kroków; liczy się najszybsza seria (inne karty i system tylko spowalniają). Budżet [ms] na krok w Workerze:
// 8 ms, czyli ok. 400 kroków do spoczynku w 3–4 s.
function zmierzKoszt(w, C, par, opcje) {
  const o = opcje || {}, cz = o.czastki || 1200, kroki = o.kroki || 8, teraz = o.zegar || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const s = uszyj(w, C, par, {czastki: cz});
  for (let i = 0; i < 8; i++) s.krok();
  s.krokow = Math.round((T_SZYCIA + 0.01) / DT); s.czas = s.krokow * DT;   // dalej z LRA i zderzeniami ze sobą, jak przy układaniu
  for (let i = 0; i < 12; i++) s.krok();
  let min = Infinity;
  for (let seria = 0; seria < 3; seria++) { const t0 = teraz(); for (let i = 0; i < kroki; i++) s.krok(); min = Math.min(min, (teraz() - t0) / kroki); }
  const naCzastke = min / s.n; s.zwolnij();
  return {msNaKrok: min, msNaCzastke: naCzastke, czastki: cz};
}
function dobierzPoziom(msNaCzastke, budzetMs) {
  const maks = (budzetMs || 8) / Math.max(msNaCzastke, 1e-6);
  const poziom = maks >= POZIOMY.dokladna ? 'dokladna' : maks >= POZIOMY.zwykla ? 'zwykla' : 'szybka';
  return {poziom, maksCzastek: Math.round(maks)};
}

/* ---------- 11. Rysunek z rzadkiej siatki: podział trójkąta na cztery z zaokrąglonymi krawędziami ----------
   Symulacja liczy na rzadkiej siatce (POZIOMY), a strona rysuje siatkę podzieloną raz: środek każdej krawędzi to punkt
   krzywej trzeciego stopnia wyznaczonej przez końce i normalne (trójkąty PN, Vlachos 2001), więc fałdy są gładkie, a nie
   kanciaste. Normalne po obu stronach szwu są wspólne, żeby szew nie robił załamania. Mapy liczy symulacja na rzadkiej
   siatce; środek krawędzi dostaje średnią z końców. */
function podzial(tri, n) {
  const mapa = new Map(), eA = [], eB = [], nt = tri.length / 3, out = new Uint32Array(12 * nt);
  const srodek = (a, b) => {
    const k = a < b ? a * 2097152 + b : b * 2097152 + a; let v = mapa.get(k);
    if (v === undefined) { v = n + eA.length; mapa.set(k, v); eA.push(a); eB.push(b); }
    return v;
  };
  for (let t = 0; t < nt; t++) {
    const a = tri[3 * t], b = tri[3 * t + 1], c = tri[3 * t + 2], ab = srodek(a, b), bc = srodek(b, c), ca = srodek(c, a), o = 12 * t;
    out[o] = a; out[o + 1] = ab; out[o + 2] = ca; out[o + 3] = ab; out[o + 4] = b; out[o + 5] = bc;
    out[o + 6] = ca; out[o + 7] = bc; out[o + 8] = c; out[o + 9] = ab; out[o + 10] = bc; out[o + 11] = ca;
  }
  return {nSym: n, n: n + eA.length, eA: Int32Array.from(eA), eB: Int32Array.from(eB), tri: out, krawedzie: mapa};
}
// pary zszytych punktów siatki podzielonej: pary rzadkiej siatki i środki krawędzi, których oba końce są zszyte z końcami
// krawędzi po drugiej stronie szwu (bez tego normalne rysunku łamią się na szwie i na złożeniu widać pionową kreskę)
function paryPodzialu(P, szewA, szewB) {
  const part = new Map(), dodaj = (a, b) => { let l = part.get(a); if (!l) part.set(a, l = []); l.push(b); };
  for (let k = 0; k < szewA.length; k++) { dodaj(szewA[k], szewB[k]); dodaj(szewB[k], szewA[k]); }
  const A = Array.from(szewA), B = Array.from(szewB), klucz = (a, b) => (a < b ? a * 2097152 + b : b * 2097152 + a);
  for (let e = 0; e < P.eA.length; e++) {
    const la = part.get(P.eA[e]), lb = part.get(P.eB[e]); if (!la || !lb) continue;
    for (const a of la) for (const b of lb) {
      const v = P.krawedzie.get(klucz(a, b));
      if (v !== undefined && v > P.nSym + e) { A.push(P.nSym + e); B.push(v); }
    }
  }
  return {A: Int32Array.from(A), B: Int32Array.from(B)};
}
// normalne rzadkiej siatki (ważone polem), wspólne dla par zszytych punktów
function normalneSiatki(p, tri, n, out, szewA, szewB) {
  out.fill(0);
  for (let t = 0; t < tri.length; t += 3) {
    const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    out[a] += nx; out[a + 1] += ny; out[a + 2] += nz; out[b] += nx; out[b + 1] += ny; out[b + 2] += nz; out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
  }
  if (szewA) for (let k = 0; k < szewA.length; k++) {
    const a = 3 * szewA[k], b = 3 * szewB[k];
    // zwrot: części mogą być ułożone różnie, więc dodaję zgodnie z kierunkiem normalnej pierwszej
    const z = out[a] * out[b] + out[a + 1] * out[b + 1] + out[a + 2] * out[b + 2] < 0 ? -1 : 1;
    const x = out[a] + z * out[b], y = out[a + 1] + z * out[b + 1], w = out[a + 2] + z * out[b + 2];
    out[a] = x; out[a + 1] = y; out[a + 2] = w; out[b] = z * x; out[b + 1] = z * y; out[b + 2] = z * w;
  }
  for (let i = 0; i < 3 * n; i += 3) { const l = Math.sqrt(out[i] * out[i] + out[i + 1] * out[i + 1] + out[i + 2] * out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
  return out;
}
// pozycje siatki podzielonej: punkty rzadkiej siatki bez zmian, środki krawędzi na krzywej PN
function pozycjePodzialu(P, ps, ns, out) {
  const n3 = 3 * P.nSym; for (let i = 0; i < n3; i++) out[i] = ps[i];
  for (let e = 0; e < P.eA.length; e++) {
    const a = 3 * P.eA[e], b = 3 * P.eB[e], o = n3 + 3 * e;
    const dx = ps[b] - ps[a], dy = ps[b + 1] - ps[a + 1], dz = ps[b + 2] - ps[a + 2];
    const w12 = dx * ns[a] + dy * ns[a + 1] + dz * ns[a + 2], w21 = -(dx * ns[b] + dy * ns[b + 1] + dz * ns[b + 2]);
    out[o] = (ps[a] + ps[b]) / 2 - (w12 * ns[a] + w21 * ns[b]) / 8;
    out[o + 1] = (ps[a + 1] + ps[b + 1]) / 2 - (w12 * ns[a + 1] + w21 * ns[b + 1]) / 8;
    out[o + 2] = (ps[a + 2] + ps[b + 2]) / 2 - (w12 * ns[a + 2] + w21 * ns[b + 2]) / 8;
  }
  return out;
}
// wartości na wierzchołkach (k składowych) przeniesione na siatkę podzieloną: środek krawędzi to średnia końców
function przeniesPodzial(P, src, k, out) {
  const nk = k * P.nSym; for (let i = 0; i < nk; i++) out[i] = src[i];
  for (let e = 0; e < P.eA.length; e++) {
    const a = k * P.eA[e], b = k * P.eB[e], o = nk + k * e;
    for (let j = 0; j < k; j++) out[o + j] = (src[a + j] + src[b + j]) / 2;
  }
  return out;
}

/* ---------- 12. Szwalnia: liczenie w Web Workerze (tkanina-worker.js), strona dostaje gotowy kształt ----------
   Spódnica szyje się raz, do spoczynku, w Workerze i zamarza: obracanie, widok i mapa nic już nie liczą. Strona dostaje
   po drodze kształt co ok. 0,12 s (podgląd opadania i postęp w procentach), a na końcu kształt, wszystkie trzy mapy i
   pomiary. Nowe szycie (inna forma, tkanina, wymiary, postać, dokładność) od razu przerywa poprzednie. Ostatnie wyniki
   są w pamięci, więc powrót do tkaniny sprzed chwili nie liczy się drugi raz („Ułóż od nowa” liczy zawsze). */
const ODSTEP_POSTEPU = 120;   // ms między podglądami
const PAMIEC_WYNIKOW = 6;
function skrot(tekst) { let h = 0x811c9dc5; for (let i = 0; i < tekst.length; i++) { h ^= tekst.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + tekst.length.toString(36); }
function zrodloCiala(C) { return C.zrodlo; }
// widok symulacji dla strony: to samo API co `uszyj` w miejscach, których używa strona (n, p, tri, uv, czesc, dane.ramy,
// dane.inst, normalne, mapa, pomiary, ulozona, ulozonaPo, czas, zwolnij), na siatce podzielonej; `nSym` to punkty symulacji
function widokSymulacji(start, wykroj, przerwij) {
  const P = podzial(start.tri, start.n), nS = start.n;
  const uv = przeniesPodzial(P, start.uv, 2, new Float32Array(2 * P.n));
  const czesc = new Uint16Array(P.n); czesc.set(start.czesc); for (let e = 0; e < P.eA.length; e++) czesc[nS + e] = start.czesc[P.eA[e]];
  const czesci = (wykroj && wykroj.czesci) || [];
  const inst = start.inst.map((I) => Object.assign({}, I, {czesc: czesci[I.czescNr] || null}));
  const nsym = new Float32Array(3 * nS), mapyS = {}, pary = paryPodzialu(P, start.szewA, start.szewB);
  const W = {
    n: P.n, nSym: nS, trojkatySym: start.tri.length / 3, p: new Float32Array(3 * P.n), tri: P.tri, uv, czesc, dane: {ramy: start.ramy, inst},
    czas: 0, krokow: 0, ulozonaPo: -1, ulozonaW: false, postep: 0, powod: null, msNaKrok: null, msLiczenia: null, msUszycia: start.msUszycia,
    czastkiZadane: start.czastki, zPamieci: false, _pomiary: null, zwolniona: false,
    get ulozona() { return this.ulozonaW; },
    ustaw(ps, mapy) {
      normalneSiatki(ps, start.tri, nS, nsym, start.szewA, start.szewB);
      pozycjePodzialu(P, ps, nsym, this.p);
      if (mapy) for (const k of Object.keys(mapy)) mapyS[k] = mapy[k];
    },
    normalne(out) { return normalneSiatki(this.p, this.tri, this.n, out, pary.A, pary.B); },
    mapa(rodzaj, out) {
      const m = mapyS[rodzaj];
      if (!m) { for (let i = 0; i < this.n; i++) { out[4 * i] = out[4 * i + 1] = out[4 * i + 2] = 220; out[4 * i + 3] = 255; } return out; }
      return przeniesPodzial(P, m, 4, out);
    },
    pomiary() { return Object.assign({}, this._pomiary || {}, {czastkiRysunku: this.n}); },
    rozciagniecie() { return this._pomiary ? null : null; },
    bajty() { return this.p.byteLength + this.tri.byteLength + uv.byteLength + czesc.byteLength + nsym.byteLength; },
    zwolnij() { if (!this.zwolniona) { this.zwolniona = true; if (!this.ulozonaW && przerwij) przerwij(); } },
  };
  W.ustaw(start.p, null);
  return W;
}
class Szwalnia {
  constructor(adres) {
    this.adres = adres || 'tkanina-worker.js'; this.w = null; this.nr = 0; this.nrCiala = 0; this.ciala = new WeakMap();
    this.zadania = new Map(); this.pamiec = []; this.koszt = null; this.poziomAuto = null;
  }
  worker() {
    if (this.w) return this.w;
    this.w = new Worker(this.adres);
    this.w.onmessage = (e) => this.odbierz(e.data);
    this.w.onerror = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      const blad = new Error((e && e.message) || 'Worker tkaniny się zatrzymał.');
      for (const z of this.zadania.values()) z.odrzuc(blad);
      this.zadania.clear(); this.w = null; this.ciala = new WeakMap();
    };
    return this.w;
  }
  // ciało do Workera raz na obiekt `cialo(...)`
  nrDla(C) {
    let nr = this.ciala.get(C);
    if (nr) return nr;
    nr = ++this.nrCiala; this.ciala.set(C, nr);
    this.worker().postMessage({typ: 'cialo', nr, aw: zrodloCiala(C)});
    return nr;
  }
  // → Promise<widok>; o: {czastki | poziom ('szybka', 'zwykla', 'dokladna' albo null = dobrany pomiarem), swiezo, postep(widok), gotowe(widok)}
  uszyj(wykroj, C, par, o) {
    o = o || {};
    this.anuluj();
    const nr = ++this.nr, nrC = this.nrDla(C);
    const klucz = skrot(JSON.stringify([nrC, wykroj, par, o.czastki || o.poziom || (this.poziomAuto && this.poziomAuto.poziom) || 'auto']));
    const zPamieci = !o.swiezo && this.pamiec.find((x) => x.klucz === klucz);
    if (zPamieci) {
      const W = widokSymulacji(zPamieci.start, wykroj, null);
      this.koniec(W, zPamieci.koniec); W.zPamieci = true;
      setTimeout(() => { if (!W.zwolniona && o.gotowe) o.gotowe(W); }, 0);
      return Promise.resolve(W);
    }
    return new Promise((ok, odrzuc) => {
      const z = {nr, klucz, wykroj, o, ok, odrzuc, W: null, start: null};
      this.zadania.set(nr, z);
      this.worker().postMessage({typ: 'uszyj', nr, cialo: nrC, wykroj, par, czastki: o.czastki || (o.poziom ? POZIOMY[o.poziom] : 0), zmierz: !o.czastki && !o.poziom});
    });
  }
  anuluj() {
    for (const z of this.zadania.values()) {
      const e = new Error('Szycie przerwane nowym.'); e.kod = 'anulowano'; z.odrzuc(e);
      if (this.w) this.w.postMessage({typ: 'anuluj', nr: z.nr});
    }
    this.zadania.clear();
  }
  koniec(W, m) {
    W.ustaw(m.p, m.mapy);
    Object.assign(W, {czas: m.czas, krokow: m.krokow, ulozonaPo: m.ulozonaPo, powod: m.powod, msNaKrok: m.msNaKrok, msLiczenia: m.msLiczenia, postep: 1, _pomiary: m.pomiary});
    W.ulozonaW = true;
  }
  odbierz(m) {
    if (m.typ === 'koszt') { this.koszt = m.koszt; this.poziomAuto = m.poziom; return; }
    const z = this.zadania.get(m.nr); if (!z) return;
    if (m.typ === 'blad') { this.zadania.delete(m.nr); const e = new Error(m.tekst); e.kod = m.kod || 'symulacja'; z.odrzuc(e); return; }
    if (m.typ === 'start') {
      z.start = m;
      z.W = widokSymulacji(m, z.wykroj, () => { if (this.zadania.get(z.nr) === z) { this.zadania.delete(z.nr); if (this.w) this.w.postMessage({typ: 'anuluj', nr: z.nr}); } });
      z.ok(z.W); return;
    }
    if (m.typ === 'postep') {
      if (z.W.zwolniona) return;
      z.W.ustaw(m.p, m.mapy); Object.assign(z.W, {czas: m.czas, krokow: m.krokow, postep: m.postep});
      if (z.o.postep) z.o.postep(z.W); return;
    }
    if (m.typ === 'gotowe') {
      this.zadania.delete(m.nr);
      this.koniec(z.W, m);
      this.pamiec = this.pamiec.filter((x) => x.klucz !== z.klucz); this.pamiec.unshift({klucz: z.klucz, start: z.start, koniec: m});
      if (this.pamiec.length > PAMIEC_WYNIKOW) this.pamiec.length = PAMIEC_WYNIKOW;
      if (!z.W.zwolniona && z.o.gotowe) z.o.gotowe(z.W);
    }
  }
  zamknij() { this.anuluj(); if (this.w) { this.w.terminate(); this.w = null; } this.ciala = new WeakMap(); this.pamiec = []; }
}

/* ---------- 13. Strona Workera: szycie do spoczynku kawałkami, z przerwą na wiadomości ---------- */
// stan symulacji do wysłania (kopie, które Worker oddaje bez kopiowania: transfer)
function wiadomoscStartu(sim, nr, msUszycia, czastki) {
  const D = sim.dane;
  return {typ: 'start', nr, n: sim.n, tri: Uint32Array.from(sim.tri), uv: Float32Array.from(sim.uv), czesc: Uint16Array.from(sim.czesc), p: Float32Array.from(sim.p),
    szewA: Int32Array.from(D.szewA), szewB: Int32Array.from(D.szewB), msUszycia, czastki,
    ramy: D.ramy.map((r) => ({ux: r.ux, uy: r.uy, rx: r.rx, ry: r.ry})),
    inst: D.inst.map((I) => ({id: I.id, lustro: I.lustro, czescNr: I.czescNr}))};
}
function mapyWszystkie(sim) {
  const m = {};
  for (const k of ['rozciagniecie', 'dopasowanie', 'nacisk']) m[k] = mapa(sim, k, new Uint8Array(4 * sim.n));
  return m;
}
function obslugaWorkera(g) {
  const ciala = new Map();
  let zad = null;
  const kanal = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
  const dalej = () => { if (kanal) kanal.port2.postMessage(0); else setTimeout(petla, 0); };
  if (kanal) kanal.port1.onmessage = () => petla();
  const teraz = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const wyslij = (m, tr) => g.postMessage(m, tr || []);
  function petla() {
    const z = zad; if (!z) return;
    const s = z.sim, t0 = teraz();
    try {
      do { s.krok(); } while (!s.ulozona && teraz() - t0 < 24);
    } catch (e) { zad = null; wyslij({typ: 'blad', nr: z.nr, tekst: String(e && e.message || e)}); return; }
    z.msKrokow += teraz() - t0; z.krokow0 = s.krokow;
    if (s.ulozona) {
      const p = Float32Array.from(s.p), mapy = mapyWszystkie(s), pm = pomiary(s);
      wyslij({typ: 'gotowe', nr: z.nr, p, mapy, pomiary: pm, czas: s.czas, krokow: s.krokow, ulozonaPo: s.ulozonaPo, powod: s.powod || (s.ulozonaPo > 0 ? 'predkosc' : 'limit'),
        msNaKrok: z.msKrokow / Math.max(1, s.krokow), msLiczenia: teraz() - z.t0}, [p.buffer].concat(Object.values(mapy).map((a) => a.buffer)));
      s.zwolnij(); zad = null; return;
    }
    if (teraz() - z.ostatni >= ODSTEP_POSTEPU) {
      z.ostatni = teraz();
      // postęp: z ruchu widocznego w oknie (od pierwszego okna po szyciu do progu) i z czasu do limitu, rośnie tylko w górę
      const v = s.ruchOkna; if (v != null && (z.v0 == null || v > z.v0)) z.v0 = v;
      const zRuchu = v != null && z.v0 > RUCH_SR ? Math.log(z.v0 / Math.max(v, RUCH_SR)) / Math.log(z.v0 / RUCH_SR) : 0;
      z.postep = Math.max(z.postep, Math.min(0.95, Math.max(0.9 * zRuchu, s.czas / LIMIT_CZASU, 0.25 * s.czas / (T_SZYCIA + 0.3))));
      const p = Float32Array.from(s.p), mapy = mapyWszystkie(s);
      wyslij({typ: 'postep', nr: z.nr, p, mapy, czas: s.czas, krokow: s.krokow, postep: z.postep}, [p.buffer].concat(Object.values(mapy).map((a) => a.buffer)));
    }
    dalej();
  }
  g.onmessage = (e) => {
    const m = e.data || {};
    try {
      if (m.typ === 'cialo') {
        const C = cialo(m.aw); C.B; ciala.set(m.nr, C);
        for (const k of [...ciala.keys()]) if (k < m.nr - 1) ciala.delete(k);   // ostatnie dwa
      } else if (m.typ === 'anuluj') {
        if (zad && zad.nr === m.nr) { zad.sim.zwolnij(); zad = null; }
      } else if (m.typ === 'uszyj') {
        if (zad) { zad.sim.zwolnij(); zad = null; }
        const C = ciala.get(m.cialo);
        if (!C) throw new Error('Brak ciała do szycia.');
        const t0 = teraz();
        let czastki = m.czastki;
        if (!czastki) {
          if (!g.__koszt) {
            const k = zmierzKoszt(m.wykroj, C, m.par, {czastki: 1000});
            g.__koszt = {koszt: k, poziom: dobierzPoziom(k.msNaCzastke)};
            wyslij({typ: 'koszt', koszt: k, poziom: g.__koszt.poziom});
          }
          czastki = POZIOMY[g.__koszt.poziom.poziom];
        }
        const sim = uszyj(m.wykroj, C, m.par, {czastki});
        const msUszycia = teraz() - t0;
        zad = {nr: m.nr, sim, t0, ostatni: teraz(), postep: 0, v0: null, msKrokow: 0};
        const st = wiadomoscStartu(sim, m.nr, msUszycia, czastki);
        wyslij(st, [st.tri.buffer, st.uv.buffer, st.czesc.buffer, st.p.buffer, st.szewA.buffer, st.szewB.buffer]);
        dalej();
      }
    } catch (e) {
      if (m.nr != null) wyslij({typ: 'blad', nr: m.nr, tekst: String(e && e.message || e), kod: e && e.kod});
    }
  };
}

glob.Tkanina = {
  // karta
  parametryZKarty, opisKarty, krotkaNazwa, SLOWA_DRAPE, SLOWA_ROZ,
  // ciało
  cialo, bryly, odlegloscBryly, SEGMENTY, probka: (C, x, y, z) => (probka(C, x, y, z), sD), odlegloscDokladna, przekroj, otoczka, obwodOtoczki, obwodNaWysokosci, obrys,
  // wykrój i symulacja
  instancjeWykroju, poleWykroju, krokSiatki, uszyj, delaunay,
  // mapy i jakość
  PALETA, LEGENDA, poziomDopasowania, POZIOMY, zmierzKoszt, dobierzPoziom,
  DT, T_SZYCIA, T_PRZYPIECIA, LIMIT_CZASU, KOREKTA_ZGINANIA, KROKI_OKNA, RUCH_SR, RUCH_MAX,
  // rysunek z rzadkiej siatki i liczenie w Workerze
  podzial, pozycjePodzialu, przeniesPodzial, normalneSiatki, Szwalnia, obslugaWorkera,
};
})(typeof self !== 'undefined' ? self : this);
