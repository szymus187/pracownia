/* =====================================================================
   Skan szkicu: algorytmy (bez DOM). Ten sam plik działa na stronie
   (window.Skan) i jako Web Worker (new Worker('skan.js')).

   Skan.wykryj(zrodlo)                 → { rogi:[[x,y]×4], pewnosc 0–1, metoda }
       zrodlo = { w, h, data: Uint8ClampedArray RGBA }. Rogi w ciągłych współrzędnych
       zdjęcia (0…w, 0…h), kolejność: lewy górny, prawy górny, prawy dolny, lewy dolny.
       Kartka: klasyfikacja papier/tło (2 klasy, Gauss diagonalny, start: środek i brzeg),
       największy spójny obszar od środka, otoczka wypukła, największy czworokąt wpisany,
       potem każdy bok dopasowany do krawędzi (Sobel, dopasowanie odporne Tukeya).
   Skan.homografia(zr, do)             → h[9]: punkt z „do” na punkt w „zr” (8 parametrów + 1)
   Skan.prostuj(zrodlo, rogi, W, H)    → Uint8ClampedArray RGBA W×H (odwzorowanie odwrotne, dwuliniowo)
   Skan.czysc(rgba, W, H, o)           → Uint8ClampedArray RGBA: same linie, papier przezroczysty
       o = { tryb:'olowek'|'kreska', sila 0–100, grubosc px@300dpi (−1…3), drobinki 0–10,
             kolor:[r,g,b] | null (null = kolor z oryginału), skala: px tego obrazu na px przy 300 dpi }
       Tło: maksimum w blokach, górna obwiednia o spadku ≤ 2,5%/mm (cień nadąża, duże plamy zostają), rozmycie;
       tusz = 1 − jasność/tło.
   Skan.rozmiar(mmW, mmH)              → { W, H, dpi } przy 300 dpi, w limicie płótna Safari (16,7 MP)
   Skan.obsluz(typ, dane)              → { wynik, transfer } (wspólna obsługa wiadomości strony i workera)
   ===================================================================== */
(function (g) {
  'use strict';
  const LIMIT_PX = 16700000;   // Safari: 16 777 216 px na płótno, zostawiam zapas

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ---------------- zmniejszanie (średnia z pola) ---------------- */
  // → { w, h, r, g, b: Float32Array, s: ile pikseli źródła na piksel }
  function zmniejsz(z, dl) {
    const { w, h, data } = z;
    const s = Math.max(1, Math.max(w, h) / dl);
    const nw = Math.max(1, Math.round(w / s)), nh = Math.max(1, Math.round(h / s));
    const R = new Float32Array(nw * nh), G = new Float32Array(nw * nh), B = new Float32Array(nw * nh), N = new Float32Array(nw * nh);
    const kx = new Int32Array(w);
    for (let x = 0; x < w; x++) kx[x] = Math.min(nw - 1, Math.floor(x * nw / w));
    for (let y = 0; y < h; y++) {
      const ky = Math.min(nh - 1, Math.floor(y * nh / h)) * nw;
      let p = y * w * 4;
      for (let x = 0; x < w; x++, p += 4) {
        const q = ky + kx[x];
        R[q] += data[p]; G[q] += data[p + 1]; B[q] += data[p + 2]; N[q]++;
      }
    }
    for (let i = 0; i < R.length; i++) { const n = N[i] || 1; R[i] /= n; G[i] /= n; B[i] /= n; }
    return { w: nw, h: nh, r: R, g: G, b: B, sx: w / nw, sy: h / nh };
  }
  // połowa rozmiaru (średnia 2×2), RGBA → RGBA
  function polowa(z) {
    const w = z.w >> 1, h = z.h >> 1, d = z.data, o = new Uint8ClampedArray(w * h * 4), W = z.w;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = ((2 * y) * W + 2 * x) * 4, b = a + W * 4, q = (y * w + x) * 4;
        o[q] = (d[a] + d[a + 4] + d[b] + d[b + 4] + 2) >> 2;
        o[q + 1] = (d[a + 1] + d[a + 5] + d[b + 1] + d[b + 5] + 2) >> 2;
        o[q + 2] = (d[a + 2] + d[a + 6] + d[b + 2] + d[b + 6] + 2) >> 2;
        o[q + 3] = 255;
      }
    }
    return { w, h, data: o };
  }

  // rozmycie pudełkowe (przesuwana suma), Float32, w miejscu
  function rozmyj(a, w, h, r) {
    if (r < 1) return a;
    const t = new Float32Array(Math.max(w, h));
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0, n = 0;
      for (let x = 0; x <= Math.min(r, w - 1); x++) { s += a[o + x]; n++; }
      for (let x = 0; x < w; x++) {
        t[x] = s / n;
        const xa = x + r + 1, xu = x - r;
        if (xa < w) { s += a[o + xa]; n++; }
        if (xu >= 0) { s -= a[o + xu]; n--; }
      }
      for (let x = 0; x < w; x++) a[o + x] = t[x];
    }
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let y = 0; y <= Math.min(r, h - 1); y++) { s += a[y * w + x]; n++; }
      for (let y = 0; y < h; y++) {
        t[y] = s / n;
        const ya = y + r + 1, yu = y - r;
        if (ya < h) { s += a[ya * w + x]; n++; }
        if (yu >= 0) { s -= a[yu * w + x]; n--; }
      }
      for (let y = 0; y < h; y++) a[y * w + x] = t[y];
    }
    return a;
  }
  // filtr maksimum / minimum (kwadrat 2r+1), rozdzielny, Float32
  function filtrMM(a, w, h, r, maks) {
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    const lep = maks ? (p, q) => (p > q ? p : q) : (p, q) => (p < q ? p : q);
    for (let y = 0; y < h; y++) {
      const b = y * w;
      for (let x = 0; x < w; x++) {
        let v = a[b + x];
        const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
        for (let k = x0; k <= x1; k++) v = lep(v, a[b + k]);
        t[b + x] = v;
      }
    }
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        let v = t[y * w + x];
        for (let k = y0; k <= y1; k++) v = lep(v, t[k * w + x]);
        o[y * w + x] = v;
      }
    }
    return o;
  }
  // maska Uint8: rozszerzenie / zwężenie (kwadrat 2r+1)
  function maskaMM(m, w, h, r, rozszerz) {
    const f = new Float32Array(m.length);
    for (let i = 0; i < m.length; i++) f[i] = m[i];
    const o = filtrMM(f, w, h, r, rozszerz), u = new Uint8Array(m.length);
    for (let i = 0; i < m.length; i++) u[i] = o[i] > 0.5 ? 1 : 0;
    return u;
  }

  /* ---------------- wykrywanie kartki ---------------- */
  function otoczka(pts) {   // Andrew monotone chain; pts: [[x,y]]
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const dol = [], gora = [];
    for (const p of pts) { while (dol.length >= 2 && kr(dol[dol.length - 2], dol[dol.length - 1], p) <= 0) dol.pop(); dol.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (gora.length >= 2 && kr(gora[gora.length - 2], gora[gora.length - 1], p) <= 0) gora.pop(); gora.push(p); }
    gora.pop(); dol.pop();
    return dol.concat(gora);
  }
  const tri = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  // największy czworokąt o wierzchołkach na wielokącie wypukłym
  function maksCzworokat(P) {
    const n = P.length; if (n < 4) return null;
    let best = -1, wyn = null;
    const at = (i) => P[i % n];
    for (let a = 0; a < n; a++) {
      let b = a + 1, d = a + 3;
      for (let c = a + 2; c < a + n - 1; c++) {
        if (b <= a) b = a + 1; if (b >= c) b = c - 1;
        while (b + 1 < c && tri(at(a), at(b + 1), at(c)) >= tri(at(a), at(b), at(c))) b++;
        if (d <= c) d = c + 1;
        while (d + 1 < a + n && tri(at(c), at(d + 1), at(a)) >= tri(at(c), at(d), at(a))) d++;
        const pole = tri(at(a), at(b), at(c)) + tri(at(c), at(d), at(a));
        if (pole > best) { best = pole; wyn = [at(a), at(b), at(c), at(d)]; }
      }
    }
    return wyn;
  }
  // kolejność: LG, PG, PD, LD (y w dół, zgodnie z ruchem wskazówek)
  function uporzadkuj(q) {
    let pole = 0;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; pole += a[0] * b[1] - b[0] * a[1]; }
    if (pole < 0) q = [q[0], q[3], q[2], q[1]];
    let k = 0;
    for (let i = 1; i < 4; i++) if (q[i][0] + q[i][1] < q[k][0] + q[k][1]) k = i;
    return [0, 1, 2, 3].map(i => q[(k + i) % 4].slice());
  }
  function przeciecie(L1, L2) {
    const [a, b] = L1.n, [c, d] = L2.n, det = a * d - b * c;
    if (Math.abs(det) < 1e-9) return null;
    return [(L1.c * d - b * L2.c) / det, (a * L2.c - L1.c * c) / det];
  }
  // dopasowanie prostej (ważone PCA + wagi Tukeya)
  function prosta(pk) {
    if (pk.length < 6) return null;
    let w = pk.map(p => p[2]), L = null, skala = 0;
    for (let it = 0; it < 6; it++) {
      let sw = 0, mx = 0, my = 0;
      for (let i = 0; i < pk.length; i++) { sw += w[i]; mx += w[i] * pk[i][0]; my += w[i] * pk[i][1]; }
      if (sw <= 0) return null;
      mx /= sw; my /= sw;
      let xx = 0, xy = 0, yy = 0;
      for (let i = 0; i < pk.length; i++) { const dx = pk[i][0] - mx, dy = pk[i][1] - my; xx += w[i] * dx * dx; xy += w[i] * dx * dy; yy += w[i] * dy * dy; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy);   // kierunek prostej
      const n = [-Math.sin(th), Math.cos(th)];
      L = { n, c: n[0] * mx + n[1] * my };
      const res = pk.map(p => Math.abs(n[0] * p[0] + n[1] * p[1] - L.c));
      const pos = res.slice().sort((a, b) => a - b);
      skala = Math.max(1, 2.5 * 1.4826 * pos[pos.length >> 1]);
      w = pk.map((p, i) => { const u = res[i] / skala; return u >= 1 ? 0 : p[2] * (1 - u * u) * (1 - u * u); });
    }
    const zgodne = w.filter(v => v > 0).length / pk.length;
    return Object.assign(L, { zgodne, skala });
  }

  function wykryj(z) {
    const W0 = z.w, H0 = z.h;
    const m = zmniejsz(z, 640), w = m.w, h = m.h, N = w * h;
    rozmyj(m.r, w, h, 1); rozmyj(m.g, w, h, 1); rozmyj(m.b, w, h, 1);
    const F = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
    for (let i = 0; i < N; i++) {
      const L = 0.299 * m.r[i] + 0.587 * m.g[i] + 0.114 * m.b[i];
      F[0][i] = L; F[1][i] = m.r[i] - L; F[2][i] = m.b[i] - L;
    }
    // start klas: środek (jasne 60%) = papier, brzeg 4% = tło
    const srodek = [], brzeg = [], bw = Math.max(2, Math.round(Math.min(w, h) * 0.04));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x > w * 0.3 && x < w * 0.7 && y > h * 0.3 && y < h * 0.7) srodek.push(i);
      if (x < bw || y < bw || x >= w - bw || y >= h - bw) brzeg.push(i);
    }
    const Ls = srodek.map(i => F[0][i]).sort((a, b) => a - b), progL = Ls[Math.floor(Ls.length * 0.4)];
    const statystyka = (idx) => {
      const mu = [0, 0, 0], v = [0, 0, 0];
      for (const i of idx) for (let k = 0; k < 3; k++) mu[k] += F[k][i];
      for (let k = 0; k < 3; k++) mu[k] /= Math.max(1, idx.length);
      for (const i of idx) for (let k = 0; k < 3; k++) { const d = F[k][i] - mu[k]; v[k] += d * d; }
      for (let k = 0; k < 3; k++) v[k] = Math.max(k ? 4 : 25, v[k] / Math.max(1, idx.length));
      return { mu, v, pi: 0.5 };
    };
    let K = [statystyka(srodek.filter(i => F[0][i] >= progL)), statystyka(brzeg)];
    const klasa = new Uint8Array(N);   // 1 = papier
    for (let it = 0; it < 6; it++) {
      const s = [[0, 0, 0], [0, 0, 0]], s2 = [[0, 0, 0], [0, 0, 0]], n = [0, 0];
      const lk = K.map(k => Math.log(k.pi) - 0.5 * (Math.log(k.v[0]) + Math.log(k.v[1]) + Math.log(k.v[2])));
      for (let i = 0; i < N; i++) {
        let best = 0, bv = -Infinity;
        for (let c = 0; c < 2; c++) {
          const k = K[c];
          const d0 = F[0][i] - k.mu[0], d1 = F[1][i] - k.mu[1], d2 = F[2][i] - k.mu[2];
          const v = lk[c] - 0.5 * (d0 * d0 / k.v[0] + d1 * d1 / k.v[1] + d2 * d2 / k.v[2]);
          if (v > bv) { bv = v; best = c; }
        }
        klasa[i] = best === 0 ? 1 : 0;
        n[best]++;
        for (let k = 0; k < 3; k++) { s[best][k] += F[k][i]; s2[best][k] += F[k][i] * F[k][i]; }
      }
      if (!n[0] || !n[1]) break;
      K = K.map((k, c) => {
        const mu = s[c].map(v => v / n[c]);
        const v = s2[c].map((v, j) => Math.max(j ? 4 : 25, v / n[c] - mu[j] * mu[j]));
        return { mu, v, pi: clamp(n[c] / N, 0.05, 0.95) };
      });
    }
    // domknięcie (zalewa ołówek), spójny obszar od środka, wypełnienie dziur
    let mask = maskaMM(maskaMM(klasa, w, h, 2, true), w, h, 2, false);
    const cx = w >> 1, cy = h >> 1;
    let seed = -1;
    for (let r = 0; r < Math.min(w, h) * 0.25 && seed < 0; r++) {
      for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r) && seed < 0; y++)
        for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++)
          if ((Math.abs(x - cx) === r || Math.abs(y - cy) === r) && mask[y * w + x]) { seed = y * w + x; break; }
    }
    const caly = () => ({ rogi: [[0, 0], [W0, 0], [W0, H0], [0, H0]], pewnosc: 0, metoda: 'cale' });
    if (seed < 0) return caly();
    const komp = new Uint8Array(N), stos = new Int32Array(N);
    const zalej = (start, war, cel) => {
      let sp = 0; stos[sp++] = start; cel[start] = 1;
      while (sp) {
        const p = stos[--sp], x = p % w, y = (p - x) / w;
        if (x > 0 && !cel[p - 1] && war(p - 1)) { cel[p - 1] = 1; stos[sp++] = p - 1; }
        if (x < w - 1 && !cel[p + 1] && war(p + 1)) { cel[p + 1] = 1; stos[sp++] = p + 1; }
        if (y > 0 && !cel[p - w] && war(p - w)) { cel[p - w] = 1; stos[sp++] = p - w; }
        if (y < h - 1 && !cel[p + w] && war(p + w)) { cel[p + w] = 1; stos[sp++] = p + w; }
      }
    };
    zalej(seed, p => mask[p] === 1, komp);
    const zew = new Uint8Array(N);
    for (let x = 0; x < w; x++) { for (const y of [0, h - 1]) { const p = y * w + x; if (!komp[p] && !zew[p]) zalej(p, q => !komp[q], zew); } }
    for (let y = 0; y < h; y++) { for (const x of [0, w - 1]) { const p = y * w + x; if (!komp[p] && !zew[p]) zalej(p, q => !komp[q], zew); } }
    let pole = 0;
    for (let i = 0; i < N; i++) { if (!zew[i]) komp[i] = 1; pole += komp[i]; }
    const udzial = pole / N;
    if (udzial < 0.06) return caly();
    // punkty brzegu → otoczka → czworokąt
    const pts = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (!komp[p]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !komp[p - 1] || !komp[p + 1] || !komp[p - w] || !komp[p + w])
        pts.push([x + 0.5, y + 0.5]);
    }
    let hull = otoczka(pts);
    if (hull.length > 400) { const k = Math.ceil(hull.length / 400); hull = hull.filter((_, i) => i % k === 0); }
    let q = maksCzworokat(hull);
    if (!q) return caly();
    q = uporzadkuj(q);
    // kandydat z prostych (Hough): lepszy, gdy cień na kartce urwał kawałek obszaru papieru
    const hq = czworokatHough(F[0], w, h, komp, klasa);
    let metoda = 'obszar';
    if (hq) {
      const pole4 = (r) => { let s = 0; for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
      if (pole4(hq) >= pole4(q) * 0.97) { q = hq; metoda = 'krawedzie'; }
    }
    let pq = 0;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; pq += a[0] * b[1] - b[0] * a[1]; }
    pq = Math.abs(pq) / 2;
    const wypelnienie = pole / Math.max(1, pq);   // ≈1, gdy obszar to czworokąt
    // do współrzędnych zdjęcia
    let rogi = q.map(p => [p[0] * m.sx, p[1] * m.sy]);
    const dopas = dopasujBoki(z, rogi);
    rogi = dopas.rogi;
    rogi = rogi.map(p => [clamp(p[0], 0, W0), clamp(p[1], 0, H0)]);
    const pewnosc = clamp((wypelnienie > 1 ? 2 - wypelnienie : wypelnienie) * 0.5 + dopas.zgodne * 0.5, 0, 1) * (udzial > 0.97 ? 0.5 : 1);
    return { rogi, pewnosc, metoda, udzial, wypelnienie, zgodne: dopas.zgodne };
  }

  // Czworokąt z czterech prostych Hougha o najlepszym pokryciu krawędziami.
  // Warunki: wypukły, w kadrze, ≥ 8% zdjęcia, każdy bok pokryty krawędzią w ≥ 55%,
  // zawiera ≥ 90% obszaru papieru i jest w ≥ 50% papierem.
  function czworokatHough(L, w, h, komp, klasa) {
    const N = w * h, mag = new Float32Array(N), kx = new Float32Array(N), ky = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const gx = (L[p - w + 1] + 2 * L[p + 1] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - 1] + L[p + w - 1]);
      const gy = (L[p + w - 1] + 2 * L[p + w] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - w] + L[p - w + 1]);
      const m = Math.hypot(gx, gy); mag[p] = m; if (m > 0) { kx[p] = gx / m; ky[p] = gy / m; }
    }
    const hm = Array.from(mag).filter((v, i) => i % 7 === 0).sort((a, b) => a - b);
    const prog = Math.max(24, 0.2 * hm[Math.floor(hm.length * 0.995)]);
    // krawędzie po wygaszeniu niemaksymalnych
    const kraw = new Uint8Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x, m = mag[p]; if (m < prog * 0.6) continue;
      const dx = Math.round(kx[p]), dy = Math.round(ky[p]), q = dy * w + dx;
      if (m >= mag[p + q] && m >= mag[p - q]) kraw[p] = m >= prog ? 2 : 1;
    }
    const diag = Math.ceil(Math.hypot(w, h)), NR = 2 * diag + 1, NT = 180;
    const COS = new Float32Array(NT), SIN = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { COS[t] = Math.cos(t * Math.PI / NT); SIN[t] = Math.sin(t * Math.PI / NT); }
    const acc = new Float32Array(NT * NR);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (kraw[p] !== 2) continue;
      let t0 = Math.round(Math.atan2(ky[p], kx[p]) * NT / Math.PI); t0 = ((t0 % NT) + NT) % NT;
      for (let d = -5; d <= 5; d++) {
        const t = (t0 + d + NT) % NT, r = Math.round(x * COS[t] + y * SIN[t]) + diag;
        acc[t * NR + r] += 1;
      }
    }
    // szczyty
    const minG = Math.min(w, h) * 0.12, szczyty = [];
    for (let t = 0; t < NT; t++) for (let r = 0; r < NR; r++) {
      const v = acc[t * NR + r]; if (v < minG) continue;
      let maks = true;
      for (let dt = -3; dt <= 3 && maks; dt++) for (let dr = -6; dr <= 6; dr++) {
        let tt = t + dt, rr = r + dr;
        if (tt < 0) { tt += NT; rr = 2 * diag - rr; } else if (tt >= NT) { tt -= NT; rr = 2 * diag - rr; }
        if (rr < 0 || rr >= NR || (dt === 0 && dr === 0)) continue;
        const u = acc[tt * NR + rr];
        if (u > v || (u === v && (dt < 0 || (dt === 0 && dr < 0)))) { maks = false; break; }
      }
      if (maks) szczyty.push({ t, r: r - diag, v });
    }
    szczyty.sort((a, b) => b.v - a.v);
    const linie = szczyty.slice(0, 22).map(s => {
      const n = [COS[s.t], SIN[s.t]], d = [-n[1], n[0]], p0 = [n[0] * s.r, n[1] * s.r];
      // pokrycie wzdłuż prostej (sumy prefiksowe), t ∈ [−diag, diag]
      const pre = new Float32Array(2 * diag + 2);
      for (let i = 0; i <= 2 * diag; i++) {
        const tt = i - diag, x = Math.round(p0[0] + d[0] * tt), y = Math.round(p0[1] + d[1] * tt);
        let ok = 0;
        if (x >= 1 && y >= 1 && x < w - 1 && y < h - 1) {
          for (let oy = -1; oy <= 1 && !ok; oy++) for (let ox = -1; ox <= 1; ox++) {
            const p = (y + oy) * w + x + ox;
            if (kraw[p] && Math.abs(kx[p] * n[0] + ky[p] * n[1]) > 0.85) { ok = 1; break; }
          }
        }
        pre[i + 1] = pre[i] + ok;
      }
      return { n, c: s.r, d, p0, pre, kat: s.t };
    });
    const pokrycie = (Lx, A, B) => {
      const ta = (A[0] - Lx.p0[0]) * Lx.d[0] + (A[1] - Lx.p0[1]) * Lx.d[1], tb = (B[0] - Lx.p0[0]) * Lx.d[0] + (B[1] - Lx.p0[1]) * Lx.d[1];
      const i0 = clamp(Math.round(Math.min(ta, tb)) + diag, 0, 2 * diag), i1 = clamp(Math.round(Math.max(ta, tb)) + diag, 0, 2 * diag);
      return i1 > i0 ? (Lx.pre[i1 + 1] - Lx.pre[i0]) / (i1 - i0 + 1) : 0;
    };
    const rk = (a, b) => { let d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
    const tol = 0.02 * Math.max(w, h);
    let best = null, bestS = 0;
    const nL = linie.length;
    for (let a = 0; a < nL; a++) for (let b = a + 1; b < nL; b++) for (let c = b + 1; c < nL; c++) for (let e = c + 1; e < nL; e++) {
      const Ls = [linie[a], linie[b], linie[c], linie[e]];
      // pary przeciwległe: najmniejsza różnica kątów w parach
      const par = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]].map(([i, j, k, l]) => ({ i, j, k, l, s: rk(Ls[i].kat, Ls[j].kat) + rk(Ls[k].kat, Ls[l].kat) }))
        .sort((x, y) => x.s - y.s)[0];
      if (rk(Ls[par.i].kat, Ls[par.j].kat) > 35 || rk(Ls[par.k].kat, Ls[par.l].kat) > 35) continue;
      if (rk(Ls[par.i].kat, Ls[par.k].kat) < 40) continue;
      // boki po kolei: i, k, j, l
      const S = [Ls[par.i], Ls[par.k], Ls[par.j], Ls[par.l]];
      const P = [];
      for (let s = 0; s < 4; s++) { const p = przeciecie(S[s], S[(s + 1) % 4]); if (!p) break; P.push(p); }
      if (P.length < 4) continue;
      if (P.some(p => p[0] < -tol || p[1] < -tol || p[0] > w + tol || p[1] > h + tol)) continue;
      // wypukłość
      let zn = 0, wyp = true;
      for (let s = 0; s < 4; s++) {
        const A = P[s], B = P[(s + 1) % 4], C = P[(s + 2) % 4];
        const kr = (B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]);
        const z = Math.sign(kr); if (!zn) zn = z; else if (z !== zn) { wyp = false; break; }
      }
      if (!wyp) continue;
      let pole = 0;
      for (let s = 0; s < 4; s++) { const A = P[s], B = P[(s + 1) % 4]; pole += A[0] * B[1] - B[0] * A[1]; }
      pole = Math.abs(pole) / 2;
      if (pole < 0.08 * w * h) continue;
      let sc = 0, ok = true;
      for (let s = 0; s < 4; s++) {
        // bok S[(s+1)%4] leży między P[s] i P[s+1]
        const A = P[s], B = P[(s + 1) % 4], Lx = S[(s + 1) % 4];
        const f = pokrycie(Lx, A, B); if (f < 0.55) { ok = false; break; }
        // oba końce boku też na krawędzi: bok nie może wystawać poza róg kartki
        const lerp = (u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
        if (pokrycie(Lx, A, lerp(0.15)) < 0.35 || pokrycie(Lx, lerp(0.85), B) < 0.35) { ok = false; break; }
        sc += f * Math.hypot(B[0] - A[0], B[1] - A[1]);
      }
      if (!ok || sc <= bestS) continue;
      bestS = sc; best = P;
    }
    if (!best) return null;
    // zgodność z obszarem papieru
    const q = uporzadkuj(best);
    const wewn = (x, y) => {
      for (let s = 0; s < 4; s++) { const A = q[s], B = q[(s + 1) % 4]; if ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0]) < 0) return false; }
      return true;
    };
    let kW = 0, kR = 0, pW = 0, nW = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const p = y * w + x, in_ = wewn(x + 0.5, y + 0.5);
      if (komp[p]) { kR++; if (in_) kW++; }
      if (in_) { nW++; if (klasa[p]) pW++; }
    }
    if (!kR || kW / kR < 0.9 || !nW || pW / nW < 0.5) return null;
    return q.map(p => [p[0] + 0.5, p[1] + 0.5]);
  }

  // każdy bok: szukaj najsilniejszej krawędzi w poprzek (Sobel na obrazie ~1280 px), dopasuj prostą
  function dopasujBoki(z, rogi) {
    const m = zmniejsz(z, 1280), w = m.w, h = m.h, N = w * h;
    const L = new Float32Array(N);
    for (let i = 0; i < N; i++) L[i] = 0.299 * m.r[i] + 0.587 * m.g[i] + 0.114 * m.b[i];
    rozmyj(L, w, h, 1);
    const GX = new Float32Array(N), GY = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      GX[p] = (L[p - w + 1] + 2 * L[p + 1] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - 1] + L[p + w - 1]);
      GY[p] = (L[p + w - 1] + 2 * L[p + w] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - w] + L[p - w + 1]);
    }
    const prob = (A, x, y) => {
      if (x < 0 || y < 0 || x > w - 1.001 || y > h - 1.001) return 0;
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = y0 * w + x0;
      return (A[p] * (1 - fx) + A[p + 1] * fx) * (1 - fy) + (A[p + w] * (1 - fx) + A[p + w + 1] * fx) * fy;
    };
    const q = rogi.map(p => [p[0] / m.sx - 0.5, p[1] / m.sy - 0.5]);   // w pikselach małego obrazu
    const diag = Math.hypot(w, h), R = Math.max(6, diag * 0.022), sig = R / 1.4;
    const linie = [], zg = [];
    for (let s = 0; s < 4; s++) {
      const A = q[s], B = q[(s + 1) % 4];
      const dl = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (dl < 10) { linie.push(null); zg.push(0); continue; }
      const t = [(B[0] - A[0]) / dl, (B[1] - A[1]) / dl], n = [-t[1], t[0]];
      const NS = 70, kand = [];
      let plus = 0, minus = 0;
      for (let k = 0; k < NS; k++) {
        const f = 0.06 + 0.88 * k / (NS - 1);
        const px = A[0] + (B[0] - A[0]) * f, py = A[1] + (B[1] - A[1]) * f;
        let bp = 0, sp = 0, bm = 0, sm = 0;
        const prof = [];
        for (let d = -R; d <= R; d += 1) {
          const x = px + n[0] * d, y = py + n[1] * d;
          const v = prob(GX, x, y) * n[0] + prob(GY, x, y) * n[1];
          prof.push(v);
          const wg = Math.exp(-d * d / (2 * sig * sig));
          if (v * wg > bp) { bp = v * wg; sp = d; }
          if (-v * wg > bm) { bm = -v * wg; sm = d; }
        }
        plus += bp; minus += bm;
        kand.push({ px, py, bp, sp, bm, sm, prof });
      }
      const znak = plus >= minus ? 1 : -1;
      const pk = [];
      for (const c of kand) {
        const sila = znak > 0 ? c.bp : c.bm; let d = znak > 0 ? c.sp : c.sm;
        if (sila < 8) continue;   // za słaba krawędź
        // dokładność podpikselowa: parabola przez sąsiadów
        const i = Math.round(d + R);
        if (i > 0 && i < c.prof.length - 1) {
          const a = znak * c.prof[i - 1], b = znak * c.prof[i], cc = znak * c.prof[i + 1], mian = a - 2 * b + cc;
          if (mian < 0) d += clamp(0.5 * (a - cc) / mian, -0.5, 0.5);
        }
        pk.push([c.px + n[0] * d, c.py + n[1] * d, sila]);
      }
      const Lf = prosta(pk);
      if (Lf && Lf.zgodne * pk.length / NS >= 0.3) { linie.push(Lf); zg.push(Lf.zgodne * pk.length / NS); }
      else { linie.push(null); zg.push(0); }
    }
    // prosta zastępcza: oryginalny bok
    const bok = (s) => {
      const A = q[s], B = q[(s + 1) % 4], dx = B[0] - A[0], dy = B[1] - A[1], dl = Math.hypot(dx, dy) || 1;
      const n = [-dy / dl, dx / dl]; return { n, c: n[0] * A[0] + n[1] * A[1] };
    };
    const wyn = [];
    for (let i = 0; i < 4; i++) {
      const L1 = linie[(i + 3) % 4] || bok((i + 3) % 4), L2 = linie[i] || bok(i);
      let p = przeciecie(L1, L2);
      if (!p || Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) > diag * 0.05) p = q[i];
      wyn.push([(p[0] + 0.5) * m.sx, (p[1] + 0.5) * m.sy]);
    }
    return { rogi: wyn, zgodne: zg.reduce((a, b) => a + b, 0) / 4 };
  }

  /* ---------------- homografia i prostowanie ---------------- */
  function rozwiaz(A, b) {   // eliminacja Gaussa z wyborem elementu
    const n = b.length;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      if (Math.abs(A[c][c]) < 1e-12) return null;
      for (let r = c + 1; r < n; r++) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
    return x;
  }
  // H takie, że zr[i] = H(do[i])
  function homografia(zr, d) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = d[i], [x, y] = zr[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
    }
    const h = rozwiaz(A, b);
    return h ? h.concat([1]) : null;
  }
  function prostuj(z, rogi, W, H) {
    const h = homografia(rogi, [[0, 0], [W, 0], [W, H], [0, H]]);
    const out = new Uint8ClampedArray(W * H * 4);
    if (!h) return out;
    const d = z.data, zw = z.w, zh = z.h, mx = zw - 1, my = zh - 1;
    for (let Y = 0; Y < H; Y++) {
      const v = Y + 0.5;
      let nx = h[0] * 0.5 + h[1] * v + h[2], ny = h[3] * 0.5 + h[4] * v + h[5], dz = h[6] * 0.5 + h[7] * v + 1;
      let o = Y * W * 4;
      for (let X = 0; X < W; X++, o += 4) {
        let x = nx / dz - 0.5, y = ny / dz - 0.5;
        nx += h[0]; ny += h[3]; dz += h[6];
        if (x < 0) x = 0; else if (x > mx) x = mx;
        if (y < 0) y = 0; else if (y > my) y = my;
        const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
        const x1 = x0 < mx ? 1 : 0, y1 = y0 < my ? zw : 0;
        const p = (y0 * zw + x0) * 4, p1 = p + x1 * 4, p2 = p + y1 * 4, p3 = p2 + x1 * 4;
        const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
        out[o] = d[p] * w0 + d[p1] * w1 + d[p2] * w2 + d[p3] * w3;
        out[o + 1] = d[p + 1] * w0 + d[p1 + 1] * w1 + d[p2 + 1] * w2 + d[p3 + 1] * w3;
        out[o + 2] = d[p + 2] * w0 + d[p1 + 2] * w1 + d[p2 + 2] * w2 + d[p3 + 2] * w3;
        out[o + 3] = 255;
      }
    }
    return out;
  }

  /* ---------------- czyszczenie ---------------- */
  // siatka tła: maksimum w blokach (z par pikseli), domknięcie, rozmycie
  function siatkaTla(src, krok, off, W, H, blok, kKom) {
    const gw = Math.ceil(W / blok), gh = Math.ceil(H / blok), g0 = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      const y0 = gy * blok, y1 = Math.min(H, y0 + blok);
      for (let gx = 0; gx < gw; gx++) {
        const x0 = gx * blok, x1 = Math.min(W - 1, x0 + blok);
        let m = 0;
        for (let y = y0; y < y1; y++) {
          let p = (y * W + x0) * krok + off;
          for (let x = x0; x < x1; x++, p += krok) { const v = src[p] + src[p + krok]; if (v > m) m = v; }
        }
        g0[gy * gw + gx] = m / 2 || 1;
      }
    }
    // obwiednia górna o ograniczonym spadku: log tła może maleć najwyżej o kKom na komórkę
    // (stożkowa dylatacja, dwa przejścia jak w transformacie odległości). Cień zmienia się łagodnie,
    // więc tło za nim nadąża; duża zamalowana plama ma ostry brzeg, więc tło nad nią zostaje jasne.
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = Math.log(Math.max(8, g0[i]));
    const k1 = kKom, k2 = kKom * Math.SQRT2;
    for (let it = 0; it < 2; it++) {
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const p = y * gw + x; let v = g[p];
        if (x > 0) v = Math.max(v, g[p - 1] - k1);
        if (y > 0) {
          v = Math.max(v, g[p - gw] - k1);
          if (x > 0) v = Math.max(v, g[p - gw - 1] - k2);
          if (x < gw - 1) v = Math.max(v, g[p - gw + 1] - k2);
        }
        g[p] = v;
      }
      for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) {
        const p = y * gw + x; let v = g[p];
        if (x < gw - 1) v = Math.max(v, g[p + 1] - k1);
        if (y < gh - 1) {
          v = Math.max(v, g[p + gw] - k1);
          if (x < gw - 1) v = Math.max(v, g[p + gw + 1] - k2);
          if (x > 0) v = Math.max(v, g[p + gw - 1] - k2);
        }
        g[p] = v;
      }
    }
    for (let i = 0; i < g.length; i++) g[i] = Math.exp(g[i]);
    rozmyj(g, gw, gh, 2); rozmyj(g, gw, gh, 2);
    for (let i = 0; i < g.length; i++) if (g[i] < 8) g[i] = 8;
    return { g, gw, gh };
  }
  // współczynniki dwuliniowe dla kolumn i wierszy siatki (środki komórek)
  function wagiSiatki(n, gn, blok) {
    const i0 = new Int32Array(n), f = new Float32Array(n);
    for (let x = 0; x < n; x++) {
      let t = (x + 0.5) / blok - 0.5; t = clamp(t, 0, gn - 1);
      const a = Math.min(gn - 2, t | 0);
      i0[x] = Math.max(0, a); f[x] = gn > 1 ? t - Math.max(0, a) : 0;
    }
    return { i0, f };
  }
  function tloWiersz(S, wx, y, wy, W, out) {   // wiersz tła do out (Float32Array W)
    const { g, gw, gh } = S, a = wy.i0[y], fy = wy.f[y], b = gh > 1 ? a + 1 : a;
    const r0 = a * gw, r1 = b * gw;
    for (let x = 0; x < W; x++) {
      const c = wx.i0[x], fx = wx.f[x], c1 = gw > 1 ? c + 1 : c;
      out[x] = (g[r0 + c] * (1 - fx) + g[r0 + c1] * fx) * (1 - fy) + (g[r1 + c] * (1 - fx) + g[r1 + c1] * fx) * fy;
    }
  }
  // 3×3 maksimum/minimum na Uint8 (rozdzielne)
  function mm3(A, W, H, maks) {
    const T = new Uint8Array(A.length), O = new Uint8Array(A.length);
    for (let y = 0; y < H; y++) {
      const b = y * W;
      for (let x = 0; x < W; x++) {
        const l = A[b + (x > 0 ? x - 1 : x)], s = A[b + x], p = A[b + (x < W - 1 ? x + 1 : x)];
        T[b + x] = maks ? Math.max(l, s, p) : Math.min(l, s, p);
      }
    }
    for (let y = 0; y < H; y++) {
      const g = (y > 0 ? y - 1 : y) * W, s = y * W, d = (y < H - 1 ? y + 1 : y) * W;
      for (let x = 0; x < W; x++) O[s + x] = maks ? Math.max(T[g + x], T[s + x], T[d + x]) : Math.min(T[g + x], T[s + x], T[d + x]);
    }
    return O;
  }
  // etykiety spójnych składowych (8-sąsiedztwo), union-find
  function skladowe(M, W, H) {
    const lab = new Int32Array(W * H);
    let par = new Int32Array(4096), n = 1;
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const unia = (a, b) => { a = find(a); b = find(b); if (a === b) return a; if (a < b) { par[b] = a; return a; } par[a] = b; return b; };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x; if (!M[p]) continue;
        let l = 0;
        const sas = [x > 0 ? lab[p - 1] : 0, y > 0 && x > 0 ? lab[p - W - 1] : 0, y > 0 ? lab[p - W] : 0, y > 0 && x < W - 1 ? lab[p - W + 1] : 0];
        for (const s of sas) if (s) l = l ? unia(l, s) : find(s);
        if (!l) {
          if (n >= par.length) { const np = new Int32Array(par.length * 2); np.set(par); par = np; }
          par[n] = n; l = n++;
        }
        lab[p] = l;
      }
    }
    for (let i = 1; i < n; i++) par[i] = find(i);
    return { lab, par, n };
  }

  function czysc(rgba, W, H, o) {
    o = o || {};
    const sk = o.skala || 1, s = clamp((o.sila == null ? 50 : o.sila) / 100, 0, 1), N = W * H;
    const Y = new Uint8Array(N);
    for (let i = 0, p = 0; i < N; i++, p += 4) Y[i] = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2] + 128) >> 8;
    // tło: blok ~0,7 mm; jasność papieru może spadać najwyżej o SPADEK na milimetr
    const blok = Math.max(2, Math.round(8 * sk)), mmKom = blok * 25.4 / (300 * sk), SPADEK = 0.025;
    const R = SPADEK * mmKom;
    const ST = siatkaTla(Y, 1, 0, W, H, blok, R);
    const wx = wagiSiatki(W, ST.gw, blok), wy = wagiSiatki(H, ST.gh, blok);
    const I = new Uint8Array(N), wiersz = new Float32Array(W);
    for (let y = 0; y < H; y++) {
      tloWiersz(ST, wx, y, wy, W, wiersz);
      const b = y * W;
      for (let x = 0; x < W; x++) { const v = 255 * (1 - Y[b + x] / wiersz[x]); I[b + x] = v <= 0 ? 0 : v >= 255 ? 255 : v; }
    }
    // lekkie wygładzenie szumu przy pełnej rozdzielczości
    let J = I;
    if (sk > 0.6) {
      const T = new Uint8Array(N); J = new Uint8Array(N);
      for (let y = 0; y < H; y++) { const b = y * W; for (let x = 0; x < W; x++) { const l = I[b + (x ? x - 1 : x)], r = I[b + (x < W - 1 ? x + 1 : x)]; T[b + x] = (l + 2 * I[b + x] + r + 2) >> 2; } }
      for (let y = 0; y < H; y++) { const g = (y ? y - 1 : y) * W, sr = y * W, d = (y < H - 1 ? y + 1 : y) * W; for (let x = 0; x < W; x++) J[sr + x] = (T[g + x] + 2 * T[sr + x] + T[d + x] + 2) >> 2; }
    }
    // szum papieru: mediana + 3 MAD
    const hist = new Float64Array(256);
    for (let i = 0; i < N; i++) hist[J[i]]++;
    const kwantyl = (hst, q) => { const cel = q * hst.reduce((a, b) => a + b, 0); let s = 0; for (let k = 0; k < 256; k++) { s += hst[k]; if (s >= cel) return k; } return 255; };
    const med = kwantyl(hist, 0.5);
    const hm = new Float64Array(256);
    for (let k = 0; k < 256; k++) hm[Math.abs(k - med)] += hist[k];
    const mad = Math.max(1, kwantyl(hm, 0.5));
    const szum = med + 3 * 1.4826 * mad;
    // próg: tuż nad szumem papieru; siła przesuwa go w górę
    const lo = szum * (0.95 + 0.9 * s) + 10 * s;
    const hu = new Float64Array(256);
    for (let k = Math.ceil(lo + 6); k < 256; k++) hu[k] = hist[k];
    const ciemne = hu.reduce((a, b) => a + b, 0) > N * 0.0005 ? kwantyl(hu, 0.9) : 200;
    const hi = Math.max(lo + 40, lo + (ciemne - lo) * 0.85);
    const A = new Uint8Array(N);
    const kreska = o.tryb === 'kreska';
    const T = lo + 0.3 * (hi - lo);   // próg kreski
    if (kreska) {
      const sz = 7;
      for (let i = 0; i < N; i++) { const t = clamp((J[i] - T + sz) / (2 * sz), 0, 1); A[i] = 255 * t * t * (3 - 2 * t); }
    } else {
      const LUT = new Uint8Array(256);
      for (let k = 0; k < 256; k++) { const t = clamp((k - lo) / (hi - lo), 0, 1); LUT[k] = Math.round(255 * Math.pow(t, 0.8)); }
      for (let i = 0; i < N; i++) A[i] = LUT[J[i]];
    }
    // drobinki: składowe spójne (8-sąsiedztwo) ponad progiem. Zostaje składowa duża albo dość ciemna;
    // długa blada kreska (linia konstrukcyjna) ma duże pole, więc zostaje, a ziarno i kurz znikają.
    const dr = clamp(o.drobinki == null ? 3 : o.drobinki, 0, 10);
    if (dr > 0) {
      const M = new Uint8Array(N);
      const prog = kreska ? T - 7 : lo;
      for (let i = 0; i < N; i++) M[i] = J[i] > prog ? 1 : 0;
      const { lab, par, n } = skladowe(M, W, H);
      const pole = new Int32Array(n), mx = new Uint8Array(n);
      for (let i = 0; i < N; i++) { const l = lab[i]; if (l) { const r = par[l]; pole[r]++; if (A[i] > mx[r]) mx[r] = A[i]; } }
      const Amin = Math.max(2, dr * dr * 3 * sk * sk);
      const zostaw = new Uint8Array(n);
      for (let r = 1; r < n; r++) {
        if (!pole[r]) continue;
        if (pole[r] >= 8 * Amin || (pole[r] >= Amin && mx[r] >= 110)) zostaw[r] = 1;
      }
      for (let i = 0; i < N; i++) { const l = lab[i]; if (!(l && zostaw[par[l]])) A[i] = 0; }
    }
    // grubość linii
    const gr = clamp(o.grubosc || 0, -1, 3) * sk;
    let B = A;
    if (Math.abs(gr) > 0.05) {
      const maks = gr > 0, n = Math.floor(Math.abs(gr)), f = Math.abs(gr) - n;
      for (let k = 0; k < n; k++) B = mm3(B, W, H, maks);
      if (f > 0.05) { const D = mm3(B, W, H, maks); for (let i = 0; i < N; i++) B[i] = B[i] + f * (D[i] - B[i]); }
    }
    // brzeg kartki: 0,4% wygaszone (pas stołu po nieco za dużych rogach)
    const mg = Math.max(2, Math.round(Math.min(W, H) * 0.004));
    for (let y = 0; y < H; y++) {
      const dy = Math.min(y, H - 1 - y);
      for (let x = 0; x < W; x++) {
        const d = Math.min(dy, x, W - 1 - x);
        if (d >= 2 * mg) { if (x === 2 * mg && W - 1 - 2 * mg > x) x = W - 1 - 2 * mg; continue; }
        const p = y * W + x;
        B[p] = d < mg ? 0 : B[p] * (d - mg) / mg;
      }
    }
    // kolor
    const out = new Uint8ClampedArray(N * 4);
    if (o.kolor) {
      const [r, g2, b] = o.kolor;
      for (let i = 0, p = 0; i < N; i++, p += 4) { out[p] = r; out[p + 1] = g2; out[p + 2] = b; out[p + 3] = B[i]; }
    } else {
      const SR = siatkaTla(rgba, 4, 0, W, H, blok, R), SG = siatkaTla(rgba, 4, 1, W, H, blok, R), SB = siatkaTla(rgba, 4, 2, W, H, blok, R);
      const tr = new Float32Array(W), tg = new Float32Array(W), tb = new Float32Array(W);
      for (let y = 0; y < H; y++) {
        tloWiersz(SR, wx, y, wy, W, tr); tloWiersz(SG, wx, y, wy, W, tg); tloWiersz(SB, wx, y, wy, W, tb);
        for (let x = 0; x < W; x++) {
          const i = y * W + x, p = i * 4, a = B[i] / 255;
          if (a <= 0) continue;
          const ia = 1 / Math.max(a, 0.05);
          out[p] = 255 * (1 - (1 - Math.min(1, rgba[p] / tr[x])) * ia);
          out[p + 1] = 255 * (1 - (1 - Math.min(1, rgba[p + 1] / tg[x])) * ia);
          out[p + 2] = 255 * (1 - (1 - Math.min(1, rgba[p + 2] / tb[x])) * ia);
          out[p + 3] = B[i];
        }
      }
    }
    return out;
  }

  /* ---------------- rozmiar wyjścia ---------------- */
  function rozmiar(mmW, mmH, dpi) {
    dpi = dpi || 300;
    let W = Math.round(mmW / 25.4 * dpi), H = Math.round(mmH / 25.4 * dpi), efekt = dpi;
    if (W * H > LIMIT_PX) { const f = Math.sqrt(LIMIT_PX / (W * H)); W = Math.floor(W * f); H = Math.floor(H * f); efekt = Math.round(dpi * f); }
    return { W, H, dpi: efekt, ograniczone: efekt < dpi };
  }

  /* ---------------- obsługa (strona i worker) ---------------- */
  const st = { zr: null, mip: [], klucz: '', przed: null };
  function poziom(L) {
    while (st.mip.length <= L) { const p = st.mip[st.mip.length - 1]; if (p.w < 64 || p.h < 64) break; st.mip.push(polowa(p)); }
    return Math.min(L, st.mip.length - 1);
  }
  // prostowanie z poziomu mip, żeby zmniejszenie było co najwyżej ~2×
  function prostujZ(rogi, W, H) {
    let bok = 0;
    for (let i = 0; i < 4; i++) { const a = rogi[i], b = rogi[(i + 1) % 4]; bok = Math.max(bok, Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const zm = bok / Math.max(W, H);
    const L = poziom(Math.max(0, Math.floor(Math.log2(Math.max(1, zm)))));
    const f = Math.pow(2, L), z = st.mip[L];
    return prostuj(z, rogi.map(p => [p[0] / f, p[1] / f]), W, H);
  }
  function obsluz(typ, d) {
    if (typ === 'zrodlo') {
      st.zr = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.buf) }; st.mip = [st.zr]; st.klucz = ''; st.przed = null;
      return { wynik: { ok: true } };
    }
    if (!st.zr) throw new Error('Brak zdjęcia.');
    if (typ === 'wykryj') return { wynik: wykryj(st.zr) };
    if (typ === 'podglad' || typ === 'pelny') {
      const klucz = JSON.stringify([d.rogi, d.W, d.H]);
      let przed = null, nowe = false;
      if (typ === 'podglad' && st.klucz === klucz && st.przed) przed = st.przed;
      else { przed = prostujZ(d.rogi, d.W, d.H); nowe = true; }
      if (typ === 'podglad') { st.klucz = klucz; st.przed = przed; }
      const po = czysc(przed, d.W, d.H, d.opcje);
      const wynik = { W: d.W, H: d.H, po: po.buffer };
      const transfer = [po.buffer];
      if (typ === 'podglad' && (nowe || d.zawszePrzed)) { const kopia = przed.slice(); wynik.przed = kopia.buffer; transfer.push(kopia.buffer); }
      if (typ === 'pelny' && d.zPrzed) { wynik.przed = przed.buffer; transfer.push(przed.buffer); }
      return { wynik, transfer };
    }
    throw new Error('Nieznane polecenie: ' + typ);
  }

  const Skan = { wykryj, homografia, prostuj, czysc, rozmiar, obsluz, zmniejsz, LIMIT_PX, _maksCzworokat: maksCzworokat };
  g.Skan = Skan;

  // Web Worker
  if (typeof document === 'undefined' && typeof g.postMessage === 'function' && typeof g.importScripts === 'function') {
    g.onmessage = (e) => {
      const { id, typ, dane } = e.data || {};
      try {
        const r = obsluz(typ, dane);
        g.postMessage({ id, ok: true, wynik: r.wynik }, r.transfer || []);
      } catch (err) {
        g.postMessage({ id, ok: false, blad: String(err && err.message || err) });
      }
    };
  }
})(typeof self !== 'undefined' ? self : window);
