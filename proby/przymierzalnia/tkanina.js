// Przymierzalnia 3D, próba: tkanina jako siatka cząstek, PBD/XPBD.
// Verlet, więzy odległości (rozciąganie, ścinanie), więzy zginania (trójki punktów), przypięty pas,
// zderzenia z polem odległości ciała (SDF), tarcie, tłumienie. Typed arrays, krok bez alokacji. Bez DOM:
// ten sam plik może działać w Workerze.
'use strict';
(function (glob) {

// Parametry tkanin z wartości fizycznych: gęstość powierzchniowa [kg/m²], sztywność zginania B [N·m]
// (KES-F: jedwab ok. 0,015, bawełna ok. 0,08, denim ok. 1 gf·cm²/cm), sztywność ścinania G [N/m],
// opór powietrza [1/s] (odwrotnie do gęstości), tarcie o ciało, grubość = odstęp od skóry [m].
const TKANINY = {
  jedwab:  {nazwa: 'Jedwab',  gestosc: 0.07, zgin: 1.5e-6, scin: 25,  opor: 1.2,  tarcie: 0.15, grubosc: 0.003},
  bawelna: {nazwa: 'Bawełna', gestosc: 0.14, zgin: 8e-6,   scin: 60,  opor: 0.6,  tarcie: 0.35, grubosc: 0.004},
  denim:   {nazwa: 'Denim',   gestosc: 0.40, zgin: 1e-4,   scin: 250, opor: 0.25, tarcie: 0.5,  grubosc: 0.006},
};
// Krój jako ścięty stożek rozwinięty na płasko: alfa = połowa kąta rozwarcia (90° = pełne koło).
// alfa0 = kąt startowy w 3D; dopasuj = górna część przylega do bioder (jak zaszewki).
const KROJE = {
  kolo:   {nazwa: 'Z koła',    alfa: 90, alfa0: 72, dlugosc: 0.60, proporcja: 3.2, dopasuj: false},
  trapez: {nazwa: 'Trapezowa', alfa: 12, alfa0: 12, dlugosc: 0.60, proporcja: 1.8, dopasuj: true},
};
const G = 9.81;
// Korekta modelu zginania trójkami punktów: przy ostrym zgięciu na rzadkiej siatce energia trójki rośnie wolniej niż
// w ciągłej tkaninie (ok. 2x mniej przy małych kątach, nasyca się przy dużych). Bez korekty wszystkie trzy tkaniny
// tworzą podobnie drobne fałdy. Wartość dobrana na oko na 4 000 cząstek (fałdy na rąbku z koła: 16, 12, 8), nie zmierzona.
const KOREKTA_ZGINANIA = 3;

// ---------- ciało: pole odległości (Int8, milimetry) na siatce 3D
function cialo(meta, sdf) {
  const s = meta.sdf_siatka;
  return {S: sdf, nx: s.nx, ny: s.ny, nz: s.nz, nxy: s.nx * s.ny, h: s.h, ih: 1 / s.h,
          ox: s.poczatek[0], oy: s.poczatek[1], oz: s.poczatek[2], meta};
}
// wynik próbki w zmiennych modułu (bez alokacji): odległość [m] i gradient (nieznormalizowany)
let sD = 1, sX = 0, sY = 0, sZ = 0;
function probka(C, x, y, z) {
  const fx = (x - C.ox) * C.ih, fy = (y - C.oy) * C.ih, fz = (z - C.oz) * C.ih;
  if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx < C.nx - 1 && fy < C.ny - 1 && fz < C.nz - 1)) { sD = 1; return false; }
  const ix = fx | 0, iy = fy | 0, iz = fz | 0, tx = fx - ix, ty = fy - iy, tz = fz - iz;
  const S = C.S, nx = C.nx, nxy = C.nxy, b = ix + nx * iy + nxy * iz;
  const c000 = S[b], c100 = S[b + 1], c010 = S[b + nx], c110 = S[b + nx + 1];
  const c001 = S[b + nxy], c101 = S[b + nxy + 1], c011 = S[b + nxy + nx], c111 = S[b + nxy + nx + 1];
  const ux = 1 - tx, uy = 1 - ty, uz = 1 - tz;
  const c00 = c000 * ux + c100 * tx, c10 = c010 * ux + c110 * tx, c01 = c001 * ux + c101 * tx, c11 = c011 * ux + c111 * tx;
  const c0 = c00 * uy + c10 * ty, c1 = c01 * uy + c11 * ty;
  sD = (c0 * uz + c1 * tz) * 0.001;
  sX = ((c100 - c000) * uy + (c110 - c010) * ty) * uz + ((c101 - c001) * uy + (c111 - c011) * ty) * tz;
  sY = (c10 - c00) * uz + (c11 - c01) * tz;
  sZ = c1 - c0;
  return true;
}

// ---------- obwód ciała na wysokości y, odsunięty o odst: N punktów w równych odstępach po obwodzie,
// pierwszy na środku tyłu (−Z), dalej przez lewy bok (+X) do przodu (+Z)
function kontur(C, y, odst, N) {
  const M = 720, px = new Float64Array(M + 1), pz = new Float64Array(M + 1), dl = new Float64Array(M + 1);
  for (let k = 0; k < M; k++) {
    const t = -Math.PI / 2 + 2 * Math.PI * k / M, c = Math.cos(t), s = Math.sin(t);
    let r = 0;
    while (r < 0.8) { probka(C, r * c, y, r * s); if (sD >= odst) break; r += 0.002; }
    let a = Math.max(0, r - 0.002), b = r;
    for (let it = 0; it < 20; it++) { const m = (a + b) / 2; probka(C, m * c, y, m * s); if (sD >= odst) b = m; else a = m; }
    px[k] = b * c; pz[k] = b * s;
  }
  px[M] = px[0]; pz[M] = pz[0];
  for (let k = 1; k <= M; k++) dl[k] = dl[k - 1] + Math.hypot(px[k] - px[k - 1], pz[k] - pz[k - 1]);
  const obwod = dl[M], X = new Float64Array(N), Z = new Float64Array(N), NX = new Float64Array(N), NZ = new Float64Array(N);
  let k = 0;
  for (let i = 0; i < N; i++) {
    const cel = obwod * i / N;
    while (dl[k + 1] < cel) k++;
    const u = (cel - dl[k]) / Math.max(dl[k + 1] - dl[k], 1e-12);
    X[i] = px[k] + (px[k + 1] - px[k]) * u; Z[i] = pz[k] + (pz[k + 1] - pz[k]) * u;
  }
  for (let i = 0; i < N; i++) {  // normalna na zewnątrz: styczna obrócona, wygładzona na ±3 punkty
    let tx = 0, tz = 0;
    for (let d = 1; d <= 3; d++) { const a = (i - d + N) % N, b = (i + d) % N; tx += X[b] - X[a]; tz += Z[b] - Z[a]; }
    const l = Math.hypot(tx, tz) || 1; NX[i] = tz / l; NZ[i] = -tx / l;
  }
  return {X, Z, NX, NZ, obwod};
}

// ---------- budowa spódnicy
function utworz(C, opcje) {
  const T = TKANINY[opcje.tkanina], K = KROJE[opcje.kroj], meta = C.meta;
  const rows = Math.max(4, Math.round(Math.sqrt(opcje.czastki / K.proporcja))), N = Math.round(opcje.czastki / rows), R = rows - 1;
  const n = N * rows, dt = opcje.dt || 1 / 120, idt2 = 1 / (dt * dt);
  const yT = meta.talia_y, odstPas = 0.008;
  const k = kontur(C, yT, odstPas, N);
  const alfa = K.alfa * Math.PI / 180, sa = Math.sin(alfa), a0 = (opcje.alfa0 != null ? opcje.alfa0 : K.alfa0) * Math.PI / 180;
  const Bz = T.zgin * (opcje.zginX || KOREKTA_ZGINANIA);
  const L = K.dlugosc, ds = L / R, rw = k.obwod / (2 * Math.PI), rho0 = rw / sa;
  const p = new Float32Array(3 * n), q = new Float32Array(3 * n), inv = new Float32Array(n);
  const Q = new Float32Array(2 * n);          // wykrój na płasko [m]: do długości spoczynkowych i do wzoru
  const odst = K.dopasuj ? 0.012 : T.grubosc + 0.002;
  for (let j = 0; j < rows; j++) {
    const s = j * ds, rho = rho0 + s;
    for (let i = 0; i < N; i++) {
      const v = i + j * N, psi = (2 * Math.PI * i / N - Math.PI) * sa;
      Q[2 * v] = rho * Math.sin(psi); Q[2 * v + 1] = -rho * Math.cos(psi);
      let x = k.X[i] + s * Math.sin(a0) * k.NX[i], y = yT - s * Math.cos(a0), z = k.Z[i] + s * Math.sin(a0) * k.NZ[i];
      if (j > 0) for (let it = 0; it < 30; it++) {  // wypchnij z ciała (biodra, pośladki)
        probka(C, x, y, z); if (sD >= odst) break;
        const g = Math.hypot(sX, sY, sZ) || 1, d = odst - sD + 0.001;
        x += sX / g * d; y += sY / g * d; z += sZ / g * d;
      }
      p[3 * v] = q[3 * v] = x; p[3 * v + 1] = q[3 * v + 1] = y; p[3 * v + 2] = q[3 * v + 2] = z;
      // masa z pola komórki na wykroju
      const obw = (rho0 + s) * 2 * Math.PI * sa / N, pole = obw * ds * (j === R ? 0.5 : 1);
      inv[v] = j === 0 ? 0 : 1 / (T.gestosc * pole);
    }
  }
  const idx = (i, j) => ((i + N) % N) + j * N;
  const dlQ = (a, b) => Math.hypot(Q[2 * a] - Q[2 * b], Q[2 * a + 1] - Q[2 * b + 1]);
  const dl3 = (a, b) => Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]);
  const spocz = (a, b) => K.dopasuj ? dl3(a, b) : dlQ(a, b);
  // Kolejność więzów: „kolory” (parzyste i nieparzyste kolumny/wiersze osobno), żeby kolejne więzy nie dzieliły
  // cząstek. Pętla Gaussa-Seidla nie czeka wtedy na wynik poprzedniego więzu: ok. 2x szybciej niż łańcuch.
  const sortuj = (lista) => lista.sort((x, y) => x.k - y.k || x.j - y.j || x.i - y.i);
  const rozc = [], scin = [], zgin = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
    rozc.push({k: i % 2, j, i, a: idx(i, j), b: idx(i + 1, j)});
    if (j < R) {
      rozc.push({k: 2 + j % 2, j, i, a: idx(i, j), b: idx(i, j + 1)});
      scin.push({k: i % 2, j, i, a: idx(i, j), b: idx(i + 1, j + 1)});
      scin.push({k: 2 + i % 2, j, i, a: idx(i + 1, j), b: idx(i, j + 1)});
    }
  }
  for (let j = 1; j < rows; j++) {
    const obw = (rho0 + j * ds) * 2 * Math.PI * sa / N;
    for (let i = 0; i < N; i++) {
      // h0: strzałka łuku wiersza na wykroju (ρ (1 − cos Δψ)); wzdłuż długości linia prosta, h0 = 0.
      // Liczone wzorem, nie z Q: w kroju z szwem (trapezowa) sąsiedzi przez szew leżą na wykroju po dwóch stronach.
      zgin.push({k: i % 3, j, i, a: idx(i - 1, j), m: idx(i, j), c: idx(i + 1, j), lw: obw, lp: ds, h0: (rho0 + j * ds) * (1 - Math.cos(2 * Math.PI * sa / N))});
      if (j < R) zgin.push({k: 3 + j % 3, j, i, a: idx(i, j - 1), m: idx(i, j), c: idx(i, j + 1), lw: ds, lp: obw, h0: 0});
    }
  }
  sortuj(rozc); sortuj(scin); sortuj(zgin);
  // rozciąganie: podatność 0 (zwykłe PBD, bez mnożnika λ)
  const nS = rozc.length, sA = new Int32Array(nS), sB = new Int32Array(nS), sRest = new Float32Array(nS);
  rozc.forEach((o, c) => { sA[c] = o.a; sB[c] = o.b; sRest[c] = spocz(o.a, o.b); });
  // ścinanie: XPBD, podatność 1/G
  const nH = scin.length, hA = new Int32Array(nH), hB = new Int32Array(nH), hRest = new Float32Array(nH), hLam = new Float32Array(nH);
  const hAt = 1 / T.scin * idt2;
  scin.forEach((o, c) => { hA[c] = o.a; hB[c] = o.b; hRest[c] = spocz(o.a, o.b); });
  // zginanie: trójki wzdłuż obwodu i wzdłuż długości; C = |m − (a+c)/2| − h0, h0 z wykroju (płaska tkanina);
  // podatność z B: α = l_wzdłuż³ / (4 B l_wpoprzek), dzięki czemu wygląd mało zależy od gęstości siatki
  const nB = zgin.length, bA = new Int32Array(nB), bM = new Int32Array(nB), bC = new Int32Array(nB);
  const bH = new Float32Array(nB), bAt = new Float32Array(nB), bLam = new Float32Array(nB);
  zgin.forEach((o, c) => {
    bA[c] = o.a; bM[c] = o.m; bC[c] = o.c; bH[c] = o.h0;
    bAt[c] = (o.lw * o.lw * o.lw) / (4 * Bz * o.lp) * idt2;
  });
  // długie przypięcia (long range attachments): cząstka nie odejdzie od swojego punktu pasa dalej niż po wykroju
  const lKot = new Int32Array(n), lMax = new Float32Array(n);
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
    const v = idx(i, j); lKot[v] = idx(i, 0);
    let d = 0; for (let jj = 1; jj <= j; jj++) d += spocz(idx(i, jj - 1), idx(i, jj));
    lMax[v] = d * 1.01;
  }
  const nD = nS + nH;
  // zderzenia tkaniny z samą sobą: hasz przestrzenny (sortowanie przez zliczanie), odstęp dW między cząstkami,
  // które nie są sąsiadami na siatce (±2 w obu kierunkach); raz na krok, po więzach
  const dW = opcje.odstepWlasny || 0.015, ihW = 1 / dW;
  let H = 1; while (H < 2 * n) H <<= 1;
  const hStart = new Int32Array(H + 1), hIle = new Int32Array(H), hKom = new Int32Array(n), hPos = new Int32Array(n);
  const kol_ = new Int16Array(n), wie_ = new Int16Array(n);
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { kol_[i + j * N] = i; wie_[i + j * N] = j; }
  const hasz = (x, y, z) => (Math.imul(x, 92837111) ^ Math.imul(y, 689287499) ^ Math.imul(z, 283923481)) & (H - 1);
  const blisko = new Int32Array(n);
  const tlum = Math.exp(-(T.opor + 0.2) * dt);
  const sim = {
    N, R, rows, n, nD, nB, dt, p, q, inv, Q, kroj: opcje.kroj, tkanina: opcje.tkanina, iteracje: opcje.iteracje || 8,
    obwodPasa: k.obwod, krokow: 0, spokojnych: 0, ulozonaPo: -1, ostatniaV: 0, wKontakcie: 0, przypiecia: true, wlasne: opcje.wlasne !== false, parWlasnych: 0,
    krok() {
      const p = this.p, q = this.q, inv = this.inv, n = this.n, gdt2 = G * this.dt * this.dt;
      // tablice do zmiennych lokalnych, żeby JIT nie czytał ich z domknięcia w każdej iteracji
      const sA_ = sA, sB_ = sB, sRest_ = sRest, hA_ = hA, hB_ = hB, hRest_ = hRest, hLam_ = hLam;
      const bA_ = bA, bM_ = bM, bC_ = bC, bH_ = bH, bAt_ = bAt, bLam_ = bLam, blisko_ = blisko, lKot_ = lKot, lMax_ = lMax;
      for (let i = 0; i < n; i++) {   // Verlet z tłumieniem
        if (inv[i] === 0) continue;
        const k3 = 3 * i, x = p[k3], y = p[k3 + 1], z = p[k3 + 2];
        p[k3] = x + (x - q[k3]) * tlum; p[k3 + 1] = y + (y - q[k3 + 1]) * tlum - gdt2; p[k3 + 2] = z + (z - q[k3 + 2]) * tlum;
        q[k3] = x; q[k3 + 1] = y; q[k3 + 2] = z;
      }
      hLam_.fill(0); bLam_.fill(0);
      const th = T.grubosc, zasieg = th + 0.02, lra = this.przypiecia;
      let nb = 0;                     // lista cząstek blisko ciała: tylko je sprawdzam w iteracjach
      for (let i = 0; i < n; i++) {
        if (inv[i] === 0) continue;
        probka(C, p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        if (sD < zasieg) blisko_[nb++] = i;
      }
      for (let it = 0; it < this.iteracje; it++) {
        for (let c = 0; c < nS; c++) {          // rozciąganie (PBD)
          const a = sA_[c], b = sB_[c], wa = inv[a], wb = inv[b], w = wa + wb;
          if (w === 0) continue;
          const ka = 3 * a, kb = 3 * b;
          const dx = p[kb] - p[ka], dy = p[kb + 1] - p[ka + 1], dz = p[kb + 2] - p[ka + 2];
          const len2 = dx * dx + dy * dy + dz * dz;
          if (len2 < 1e-18) continue;
          const len = Math.sqrt(len2), s = (sRest_[c] - len) / (len * w);
          p[ka] -= wa * s * dx; p[ka + 1] -= wa * s * dy; p[ka + 2] -= wa * s * dz;
          p[kb] += wb * s * dx; p[kb + 1] += wb * s * dy; p[kb + 2] += wb * s * dz;
        }
        for (let c = 0; c < nH; c++) {          // ścinanie (XPBD)
          const a = hA_[c], b = hB_[c], wa = inv[a], wb = inv[b], w = wa + wb;
          if (w === 0) continue;
          const ka = 3 * a, kb = 3 * b;
          const dx = p[kb] - p[ka], dy = p[kb + 1] - p[ka + 1], dz = p[kb + 2] - p[ka + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (len < 1e-9) continue;
          const dl = (hRest_[c] - len - hAt * hLam_[c]) / (w + hAt);
          hLam_[c] += dl;
          const s = dl / len;
          p[ka] -= wa * s * dx; p[ka + 1] -= wa * s * dy; p[ka + 2] -= wa * s * dz;
          p[kb] += wb * s * dx; p[kb + 1] += wb * s * dy; p[kb + 2] += wb * s * dz;
        }
        for (let c = 0; c < nB; c++) {          // zginanie (XPBD)
          const a = bA_[c], m = bM_[c], cc = bC_[c], wa = inv[a], wm = inv[m], wc = inv[cc];
          const w = wm + 0.25 * (wa + wc);
          if (w === 0) continue;
          const ka = 3 * a, km = 3 * m, kc = 3 * cc;
          const ex = p[km] - 0.5 * (p[ka] + p[kc]), ey = p[km + 1] - 0.5 * (p[ka + 1] + p[kc + 1]), ez = p[km + 2] - 0.5 * (p[ka + 2] + p[kc + 2]);
          const len = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (len < 1e-9) continue;
          const at = bAt_[c], dl = (bH_[c] - len - at * bLam_[c]) / (w + at);
          bLam_[c] += dl;
          const s = dl / len, sa_ = 0.5 * s;
          p[km] += wm * s * ex; p[km + 1] += wm * s * ey; p[km + 2] += wm * s * ez;
          p[ka] -= wa * sa_ * ex; p[ka + 1] -= wa * sa_ * ey; p[ka + 2] -= wa * sa_ * ez;
          p[kc] -= wc * sa_ * ex; p[kc + 1] -= wc * sa_ * ey; p[kc + 2] -= wc * sa_ * ez;
        }
        if (lra) for (let i = 0; i < n; i++) {  // długie przypięcia: tylko gdy za daleko od pasa
          if (inv[i] === 0) continue;
          const k3 = 3 * i, kk = 3 * lKot_[i];
          const dx = p[k3] - p[kk], dy = p[k3 + 1] - p[kk + 1], dz = p[k3 + 2] - p[kk + 2];
          const d2 = dx * dx + dy * dy + dz * dz, m = lMax_[i];
          if (d2 > m * m) { const s = m / Math.sqrt(d2); p[k3] = p[kk] + dx * s; p[k3 + 1] = p[kk + 1] + dy * s; p[k3 + 2] = p[kk + 2] + dz * s; }
        }
        for (let t = 0; t < nb; t++) {   // zderzenia z ciałem: rzut na powierzchnię odsuniętą o grubość
          const i = blisko_[t], k3 = 3 * i;
          probka(C, p[k3], p[k3 + 1], p[k3 + 2]);
          if (sD < th) {
            const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ);
            if (g > 0) { const d = (th - sD) / g; p[k3] += sX * d; p[k3 + 1] += sY * d; p[k3 + 2] += sZ * d; }
          }
        }
      }
      if (this.wlasne) {
        hIle.fill(0);
        for (let i = 0; i < n; i++) {
          const h = hasz(Math.floor(p[3 * i] * ihW), Math.floor(p[3 * i + 1] * ihW), Math.floor(p[3 * i + 2] * ihW));
          hKom[i] = h; hIle[h]++;
        }
        let acc = 0;
        for (let h = 0; h < H; h++) { hStart[h] = acc; acc += hIle[h]; }
        hStart[H] = acc;
        for (let i = 0; i < n; i++) { const h = hKom[i]; hPos[hStart[h] + (--hIle[h])] = i; }
        const d2min = dW * dW;
        let par = 0;
        for (let i = 0; i < n; i++) {
          const wi = inv[i]; if (wi === 0) continue;
          const k3 = 3 * i, cx = Math.floor(p[k3] * ihW), cy = Math.floor(p[k3 + 1] * ihW), cz = Math.floor(p[k3 + 2] * ihW), ki = kol_[i], ri = wie_[i];
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
            const h = hasz(cx + dx, cy + dy, cz + dz);
            for (let t = hStart[h], e = hStart[h + 1]; t < e; t++) {
              const j = hPos[t]; if (j <= i) continue;
              let dk = kol_[j] - ki; if (dk < 0) dk = -dk; if (dk > N - dk) dk = N - dk;
              const dr = wie_[j] - ri;
              if (dk <= 2 && dr <= 2 && dr >= -2) continue;
              const j3 = 3 * j, ex = p[j3] - p[k3], ey = p[j3 + 1] - p[k3 + 1], ez = p[j3 + 2] - p[k3 + 2], d2 = ex * ex + ey * ey + ez * ez;
              if (d2 >= d2min || d2 < 1e-14) continue;
              const wj = inv[j], w = wi + wj; if (w === 0) continue;
              const d = Math.sqrt(d2), sk = (dW - d) / (d * w);
              p[k3] -= ex * sk * wi; p[k3 + 1] -= ey * sk * wi; p[k3 + 2] -= ez * sk * wi;
              p[j3] += ex * sk * wj; p[j3 + 1] += ey * sk * wj; p[j3 + 2] += ez * sk * wj;
              par++;
            }
          }
        }
        this.parWlasnych = par;
        for (let t = 0; t < nb; t++) {   // po rozpychaniu jeszcze raz nie wchodzić w ciało
          const i = blisko_[t], k3 = 3 * i;
          probka(C, p[k3], p[k3 + 1], p[k3 + 2]);
          if (sD < th) { const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ); if (g > 0) { const d = (th - sD) / g; p[k3] += sX * d; p[k3 + 1] += sY * d; p[k3 + 2] += sZ * d; } }
        }
      }
      let kontakt = 0;
      const mu = T.tarcie;
      for (let t = 0; t < nb; t++) {    // tarcie: w kontakcie tłumię ruch styczny
        const i = blisko_[t], k3 = 3 * i;
        probka(C, p[k3], p[k3 + 1], p[k3 + 2]);
        if (sD > th + 0.0005) continue;
        kontakt++;
        const g = Math.sqrt(sX * sX + sY * sY + sZ * sZ) || 1, nx = sX / g, ny = sY / g, nz = sZ / g;
        const dx = p[k3] - q[k3], dy = p[k3 + 1] - q[k3 + 1], dz = p[k3 + 2] - q[k3 + 2], dn = dx * nx + dy * ny + dz * nz;
        p[k3] -= (dx - dn * nx) * mu; p[k3 + 1] -= (dy - dn * ny) * mu; p[k3 + 2] -= (dz - dn * nz) * mu;
      }
      this.wKontakcie = kontakt;
      // spoczynek: średnia prędkość poniżej 1 cm/s przez 0,5 s
      let v2 = 0;
      for (let i = 0; i < 3 * n; i++) { const d = p[i] - q[i]; v2 += d * d; }
      const v = Math.sqrt(v2 / n) / this.dt;
      this.ostatniaV = v; this.krokow++;
      this.spokojnych = v < 0.01 ? this.spokojnych + 1 : 0;
      if (this.ulozonaPo < 0 && this.spokojnych >= Math.round(0.5 / this.dt)) this.ulozonaPo = this.krokow;
    },
    // normalne na siatce cząstek (różnice centralne): do cieniowania
    normalne(out) {
      const p = this.p, N = this.N, R = this.R;
      for (let j = 0; j <= R; j++) {
        const j0 = j > 0 ? j - 1 : 0, j1 = j < R ? j + 1 : R;
        for (let i = 0; i < N; i++) {
          const a = 3 * (((i + 1) % N) + j * N), b = 3 * (((i - 1 + N) % N) + j * N), c = 3 * (i + j1 * N), d = 3 * (i + j0 * N);
          const ux = p[a] - p[b], uy = p[a + 1] - p[b + 1], uz = p[a + 2] - p[b + 2];
          const vx = p[c] - p[d], vy = p[c + 1] - p[d + 1], vz = p[c + 2] - p[d + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, o = 3 * (i + j * N);
          out[o] = nx / l; out[o + 1] = ny / l; out[o + 2] = nz / l;
        }
      }
    },
    bajty() {
      return [p, q, inv, Q, sA, sB, sRest, hA, hB, hRest, hLam, bA, bM, bC, bH, bAt, bLam, lKot, lMax, blisko, hStart, hIle, hKom, hPos, kol_, wie_].reduce((s, a) => s + a.byteLength, 0);
    },
  };
  return sim;
}

glob.Tkanina = {TKANINY, KROJE, KOREKTA_ZGINANIA, cialo, utworz, kontur, probka: (C, x, y, z) => (probka(C, x, y, z), sD)};
})(typeof self !== 'undefined' ? self : this);
