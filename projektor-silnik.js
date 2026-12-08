/* Projektor: czysta geometria i analiza obrazu (moduł ES, bez DOM; działa też w Node).
   Jednostki: mm na macie i na stronie wykroju, y w dół. Ekran: piksele CSS.
   Używa: projektor.html. */

/* ------------------------------------------------------------------ */
/* Homografia: prostokąt na macie (mm) → cztery rogi na ekranie (px)    */
/* ------------------------------------------------------------------ */

/** Macierz 3 × 3 (wierszami, 9 liczb), która przenosi punkty zr[i] na do[i] (po 4 punkty [x, y]). null, gdy układ jest zdegenerowany. */
export function homografia(zr, dokad){
  const A = [], b = [];
  for (let i = 0; i < 4; i++){
    const [x, y] = zr[i], [u, v] = dokad[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = rozwiaz(A, b);
  return h ? [...h, 1] : null;
}
function rozwiaz(A, b){
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let k = 0; k < n; k++){
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    if (Math.abs(M[p][k]) < 1e-12) return null;
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = 0; i < n; i++){
      if (i === k) continue;
      const f = M[i][k] / M[k][k]; if (!f) continue;
      for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}
export function zastosuj(H, [x, y]){
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
/** w dla punktu: ujemne albo bliskie zeru znaczy „za horyzontem”. */
export const waga = (H, [x, y]) => H[6] * x + H[7] * y + H[8];
export function odwroc(H){
  const [a, b, c, d, e, f, g, h, i] = H;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) return null;
  const inv = [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d];
  return inv.map(v => v / det);
}
export function mnoz(P, Q){
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = P[i * 3] * Q[j] + P[i * 3 + 1] * Q[3 + j] + P[i * 3 + 2] * Q[6 + j];
  return r;
}
/** CSS matrix3d dla homografii (transform-origin: 0 0). */
export function macierz3d(H){
  const n = H.map(v => +v.toPrecision(12));
  return `matrix3d(${n[0]},${n[3]},0,${n[6]},${n[1]},${n[4]},0,${n[7]},0,0,1,0,${n[2]},${n[5]},0,${n[8]})`;
}
/** Ile pikseli ekranu przypada na 1 mm maty w punkcie p (średnia z obu osi). */
export function skalaW(H, p){
  const a = zastosuj(H, p), bx = zastosuj(H, [p[0] + 1, p[1]]), by = zastosuj(H, [p[0], p[1] + 1]);
  return (Math.hypot(bx[0] - a[0], bx[1] - a[1]) + Math.hypot(by[0] - a[0], by[1] - a[1])) / 2;
}
/** Czy cztery rogi (lg, pg, pd, ld) tworzą wypukły czworokąt w tej kolejności. */
export function wypukly(r){
  let znak = 0;
  for (let i = 0; i < 4; i++){
    const a = r[i], b = r[(i + 1) % 4], c = r[(i + 2) % 4];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-6) return false;
    if (!znak) znak = Math.sign(z); else if (Math.sign(z) !== znak) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Wielokąty                                                            */
/* ------------------------------------------------------------------ */

export function bbox(p){
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of p){ if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
  return {x1, y1, x2, y2, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2};
}
export function pole(p){ let s = 0; for (let i = 0; i < p.length; i++){ const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); }
export function wSrodku([x, y], p){
  let w = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++){
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) w = !w;
  }
  return w;
}
/** Uproszczenie łamanej (Douglas–Peucker), zamknięta = wielokąt. */
export function uprosc(p, tol){
  if (p.length < 4) return p.slice();
  const t2 = tol * tol;
  const odl2 = (q, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    let t = l ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    const x = a[0] + t * dx - q[0], y = a[1] + t * dy - q[1]; return x * x + y * y;
  };
  const zach = new Uint8Array(p.length); zach[0] = zach[p.length - 1] = 1;
  const stos = [[0, p.length - 1]];
  while (stos.length){
    const [i, j] = stos.pop(); let m = -1, mi = -1;
    for (let k = i + 1; k < j; k++){ const d = odl2(p[k], p[i], p[j]); if (d > m){ m = d; mi = k; } }
    if (m > t2){ zach[mi] = 1; stos.push([i, mi], [mi, j]); }
  }
  return p.filter((_, i) => zach[i]);
}
/** Odbicie punktu względem prostej przez a i b. */
export function odbij([x, y], a, b){
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1;
  const t = ((x - a[0]) * dx + (y - a[1]) * dy) / l, px = a[0] + t * dx, py = a[1] + t * dy;
  return [2 * px - x, 2 * py - y];
}
/** Po której stronie prostej a→b leży punkt (znak iloczynu wektorowego). */
export const strona = ([x, y], a, b) => Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
/** Prosta przez a i b przycięta do zasięgu wielokąta (rzut wierzchołków na kierunek prostej), z zapasem. */
export function rozciagnij(a, b, poly, zapas = 0){
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  let t1 = Infinity, t2 = -Infinity;
  for (const [x, y] of poly){ const t = (x - a[0]) * ux + (y - a[1]) * uy; if (t < t1) t1 = t; if (t > t2) t2 = t; }
  return [[a[0] + ux * (t1 - zapas), a[1] + uy * (t1 - zapas)], [a[0] + ux * (t2 + zapas), a[1] + uy * (t2 + zapas)]];
}
/** Łamana bez odcinków leżących na prostej a–b (krawędź złożenia): lista łamanych otwartych. */
export function bezKrawedzi(poly, a, b, tol = 0.8){
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const od = ([x, y]) => Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / l;
  const N = poly.length, na = poly.map(p => od(p) < tol);
  const odcinekNa = i => na[i] && na[(i + 1) % N];
  if (![...Array(N).keys()].some(odcinekNa)) return [poly.concat([poly[0]])];
  // zacznij od odcinka na złożeniu, potem zbieraj kawałki poza nim
  const s = [...Array(N).keys()].find(odcinekNa);
  const wynik = []; let biez = null;
  for (let k = 1; k <= N; k++){
    const i = (s + k) % N;
    if (odcinekNa(i)){ if (biez){ biez.push(poly[i]); if (biez.length > 1) wynik.push(biez); biez = null; } }
    else { if (!biez) biez = [poly[i]]; else biez.push(poly[i]); }
  }
  if (biez){ biez.push(poly[(s + 1) % N]); if (biez.length > 1) wynik.push(biez); }
  return wynik;
}

/* ------------------------------------------------------------------ */
/* Analiza strony PDF: linie, części, obrys                             */
/* ------------------------------------------------------------------ */

/**
 * Maska linii z obrazu RGBA (białe tło). f: ile pikseli obrazu na jedną komórkę maski (OR w bloku).
 * Linią jest piksel, którego najciemniejszy kanał < prog (czerń i nasycone kolory, bez jasnych szarości).
 */
export function maskaLinii(rgba, w, h, f = 1, prog = 200){
  const W = Math.ceil(w / f), H = Math.ceil(h / f), lin = new Uint8Array(W * H);
  for (let y = 0; y < h; y++){
    const wy = ((y / f) | 0) * W;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4){
      if (rgba[i + 3] < 128) continue;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      if ((r < g ? (r < b ? r : b) : (g < b ? g : b)) < prog) lin[wy + ((x / f) | 0)] = 1;
    }
  }
  return {lin, W, H};
}
/** Zdejmuje ramkę strony: rzędy i kolumny przy krawędziach (do pas komórek), w których linia biegnie przez ponad 80% szerokości. */
export function bezRamki(lin, W, H, pas){
  const out = lin.slice();
  for (let y = 0; y < H; y++){
    if (y > pas && y < H - 1 - pas) continue;
    let n = 0; for (let x = 0; x < W; x++) n += lin[y * W + x];
    if (n > 0.8 * W) out.fill(0, y * W, y * W + W);
  }
  for (let x = 0; x < W; x++){
    if (x > pas && x < W - 1 - pas) continue;
    let n = 0; for (let y = 0; y < H; y++) n += lin[y * W + x];
    if (n > 0.8 * H) for (let y = 0; y < H; y++) out[y * W + x] = 0;
  }
  return out;
}
/** Pogrubienie maski kwadratem o promieniu r komórek (dwa przebiegi sumami prefiksowymi). */
export function pogrub(m, W, H, r){
  if (r <= 0) return m.slice();
  const t = new Uint8Array(W * H), o = new Uint8Array(W * H), pre = new Int32Array(Math.max(W, H) + 1);
  for (let y = 0; y < H; y++){
    pre[0] = 0; for (let x = 0; x < W; x++) pre[x + 1] = pre[x] + m[y * W + x];
    for (let x = 0; x < W; x++) t[y * W + x] = pre[Math.min(W, x + r + 1)] - pre[Math.max(0, x - r)] > 0 ? 1 : 0;
  }
  for (let x = 0; x < W; x++){
    pre[0] = 0; for (let y = 0; y < H; y++) pre[y + 1] = pre[y] + t[y * W + x];
    for (let y = 0; y < H; y++) o[y * W + x] = pre[Math.min(H, y + r + 1)] - pre[Math.max(0, y - r)] > 0 ? 1 : 0;
  }
  return o;
}
/** Tło poza częściami: wszystko, do czego da się dojść od krawędzi strony bez przechodzenia przez linię. */
export function zewnatrz(L, W, H){
  const out = new Uint8Array(W * H), st = new Int32Array(W * H); let sp = 0;
  const push = i => { if (!L[i] && !out[i]){ out[i] = 1; st[sp++] = i; } };
  for (let x = 0; x < W; x++){ push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++){ push(y * W); push(y * W + W - 1); }
  while (sp){
    const i = st[--sp], x = i % W;
    if (x > 0) push(i - 1); if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W);
  }
  return out;
}
/** Etykiety spójnych obszarów poza tłem (każdy to jedna część z linią obrysu). → {etykiety: Int32Array, obszary:[{nr, n, x1,y1,x2,y2}]} */
export function obszary(out, W, H){
  const et = new Int32Array(W * H), st = new Int32Array(W * H), lista = [];
  let nr = 0;
  for (let s = 0; s < W * H; s++){
    if (out[s] || et[s]) continue;
    nr++; let sp = 0, n = 0, x1 = W, y1 = H, x2 = 0, y2 = 0;
    et[s] = nr; st[sp++] = s;
    while (sp){
      const i = st[--sp], x = i % W, y = (i - x) / W; n++;
      if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y;
      const sas = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (const j of sas) if (j >= 0 && !out[j] && !et[j]){ et[j] = nr; st[sp++] = j; }
    }
    lista.push({nr, n, x1, y1, x2, y2});
  }
  return {etykiety: et, obszary: lista};
}
const DX = [-1, -1, 0, 1, 1, 1, 0, -1], DY = [0, -1, -1, -1, 0, 1, 1, 1]; // zgodnie z ruchem wskazówek, od zachodu
/** Zewnętrzny obrys obszaru o etykiecie nr (śledzenie sąsiadów Moore’a). Punkty w komórkach maski (środki). */
export function obrys(et, W, H, o){
  const w = (x, y) => x >= 0 && y >= 0 && x < W && y < H && et[y * W + x] === o.nr;
  let sx = -1, sy = o.y1;
  for (let x = o.x1; x <= o.x2; x++) if (w(x, sy)){ sx = x; break; }
  if (sx < 0) return [];
  const pts = [[sx + 0.5, sy + 0.5]];
  let px = sx, py = sy, bx = sx - 1, by = sy;
  const limit = 8 * (o.x2 - o.x1 + o.y2 - o.y1 + 4);
  for (let krok = 0; krok < limit; krok++){
    let d = 0; for (; d < 8; d++) if (px + DX[d] === bx && py + DY[d] === by) break;
    let jest = false;
    for (let k = 1; k <= 8; k++){
      const nd = (d + k) % 8, nx = px + DX[nd], ny = py + DY[nd];
      if (w(nx, ny)){ const pd = (d + k + 7) % 8; bx = px + DX[pd]; by = py + DY[pd]; px = nx; py = ny; jest = true; break; }
    }
    if (!jest || (px === sx && py === sy)) break;
    pts.push([px + 0.5, py + 0.5]);
  }
  return pts;
}
/**
 * Pełna analiza: maska linii (komórki ra na mm) → części.
 * Zwraca {lin (bez pogrubienia), etykiety, W, H, ra, czesci:[{nr, kontur (mm), pole (mm²), bbox}]}; części od góry do dołu, od lewej.
 */
export function analizuj(lin, W, H, ra, {minPole = 1500, domkniecie = 1.2} = {}){
  const bez = bezRamki(lin, W, H, Math.round(40 * ra));
  const L = pogrub(bez, W, H, Math.max(1, Math.round(domkniecie * ra)));
  const out = zewnatrz(L, W, H);
  const {etykiety, obszary: ob} = obszary(out, W, H);
  const caly = W * H;
  const czesci = ob.filter(o => o.n / (ra * ra) >= minPole && o.n < 0.97 * caly).map(o => {
    const k = uprosc(obrys(etykiety, W, H, o), 0.6 * ra).map(([x, y]) => [x / ra, y / ra]);
    return {nr: o.nr, kontur: k, pole: o.n / (ra * ra), bbox: bbox(k)};
  }).filter(c => c.kontur.length >= 3);
  czesci.sort((a, b) => (Math.abs(a.bbox.y1 - b.bbox.y1) < 60 ? a.bbox.x1 - b.bbox.x1 : a.bbox.y1 - b.bbox.y1));
  return {lin: bez, etykiety, W, H, ra, czesci};
}
/** Część pod punktem (mm). null, gdy punkt leży poza zamkniętymi liniami. */
export function czescPod(a, [x, y]){
  const cx = Math.floor(x * a.ra), cy = Math.floor(y * a.ra);
  if (cx < 0 || cy < 0 || cx >= a.W || cy >= a.H) return null;
  const nr = a.etykiety[cy * a.W + cx];
  return nr ? (a.czesci.find(c => c.nr === nr) || null) : null;
}
/**
 * Linia złożenia przyciągnięta do najbliższej prostej linii wykroju: przesunięcie do ±zasieg mm, obrót do ±kat stopni.
 * → {a, b, trafienie: 0–1}. Gdy trafienie < 0,55, zwraca linię narysowaną palcem.
 */
export function przyciagnijZgiecie(a, b, an, {zasieg = 6, kat = 3} = {}){
  const {lin, W, H, ra} = an;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dl = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (dl < 5) return {a, b, trafienie: 0};
  const k0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const jest = (x, y) => { const cx = Math.floor(x * ra), cy = Math.floor(y * ra); return cx >= 0 && cy >= 0 && cx < W && cy < H && lin[cy * W + cx]; };
  let best = {a, b, trafienie: 0};
  const krokL = 0.5, n = Math.max(8, Math.floor(dl / krokL));
  for (let dk = -kat; dk <= kat + 1e-9; dk += 0.25){
    const k = k0 + dk * Math.PI / 180, ux = Math.cos(k), uy = Math.sin(k), nx = -uy, ny = ux;
    for (let off = -zasieg; off <= zasieg + 1e-9; off += 0.25){
      const ox = mx + nx * off, oy = my + ny * off;
      let traf = 0;
      for (let i = 0; i <= n; i++){ const t = -dl / 2 + i * dl / n; if (jest(ox + ux * t, oy + uy * t)) traf++; }
      const tr = traf / (n + 1);
      // przy równym wyniku wygrywa mniejsza zmiana względem palca
      if (tr > best.trafienie + 1e-9 || (Math.abs(tr - best.trafienie) < 1e-9 && tr > 0 && Math.abs(off) + Math.abs(dk) < best.zmiana)){
        best = {a: [ox - ux * dl / 2, oy - uy * dl / 2], b: [ox + ux * dl / 2, oy + uy * dl / 2], trafienie: tr, zmiana: Math.abs(off) + Math.abs(dk)};
      }
    }
  }
  if (best.trafienie < 0.55) return {a, b, trafienie: best.trafienie};
  // drugi przebieg: wśród prawie tak samo dobrych (do 3% mniej trafień) wygrywa kąt najbliższy palcu, potem dokładniej co 0,05° i 0,05 mm
  const k1 = Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]), m1 = [(best.a[0] + best.b[0]) / 2, (best.a[1] + best.b[1]) / 2];
  let wynik = best;
  for (let dk = -0.5; dk <= 0.5 + 1e-9; dk += 0.05){
    const k = k1 + dk * Math.PI / 180, ux = Math.cos(k), uy = Math.sin(k), nx = -uy, ny = ux;
    for (let off = -1; off <= 1 + 1e-9; off += 0.05){
      const ox = m1[0] + nx * off, oy = m1[1] + ny * off;
      let traf = 0;
      for (let i = 0; i <= n; i++){ const t = -dl / 2 + i * dl / n; if (jest(ox + ux * t, oy + uy * t)) traf++; }
      const tr = traf / (n + 1);
      // liczy się wyrównanie do osi strony: kąt bliski 0° lub 90° jest częsty (proste brzegi), więc mała premia
      const kat = ((k * 180 / Math.PI) % 90 + 90) % 90, doOsi = Math.min(kat, 90 - kat);
      const ocena = tr - 0.004 * doOsi;
      if (ocena > (wynik.ocena ?? -1) + 1e-9) wynik = {a: [ox - ux * dl / 2, oy - uy * dl / 2], b: [ox + ux * dl / 2, oy + uy * dl / 2], trafienie: tr, ocena};
    }
  }
  // środek „płaskowyżu”: linia ma grubość, więc kilka przesunięć trafia tak samo; bierzemy środek między skrajnymi
  const k2 = Math.atan2(wynik.b[1] - wynik.a[1], wynik.b[0] - wynik.a[0]), m2 = [(wynik.a[0] + wynik.b[0]) / 2, (wynik.a[1] + wynik.b[1]) / 2];
  const ux = Math.cos(k2), uy = Math.sin(k2), nx = -uy, ny = ux;
  let pierwszy = null, ostatni = null;
  for (let off = -1.5; off <= 1.5 + 1e-9; off += 0.05){
    const ox = m2[0] + nx * off, oy = m2[1] + ny * off; let traf = 0;
    for (let i = 0; i <= n; i++){ const t = -dl / 2 + i * dl / n; if (jest(ox + ux * t, oy + uy * t)) traf++; }
    if (traf / (n + 1) >= wynik.trafienie - 0.01){ if (pierwszy == null) pierwszy = off; ostatni = off; }
  }
  const sr = pierwszy == null ? 0 : (pierwszy + ostatni) / 2, ox = m2[0] + nx * sr, oy = m2[1] + ny * sr;
  return {a: [ox - ux * dl / 2, oy - uy * dl / 2], b: [ox + ux * dl / 2, oy + uy * dl / 2], trafienie: Math.max(wynik.trafienie, 0)};
}

/* ------------------------------------------------------------------ */
/* Atrament: biały arkusz z czarnymi liniami → świecące linie na czerni  */
/* ------------------------------------------------------------------ */

/**
 * Zmienia RGBA w miejscu: krycie = ciemność piksela, kolor = kolor wybrany albo (zPdf) nasycony kolor linii z wykroju, rozjaśniony do pełnej jasności.
 * kolor: [r, g, b].
 */
export function atrament(d, kolor, zPdf){
  const [kr, kg, kb] = kolor;
  for (let i = 0; i < d.length; i += 4){
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b), mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    let a = 255 - mn; a = a < 28 ? 0 : Math.min(255, Math.round(a * 1.35));
    if (zPdf && mx - mn > 70 && mx > 0){ const s = 255 / mx; d[i] = r * s; d[i + 1] = g * s; d[i + 2] = b * s; }
    else { d[i] = kr; d[i + 1] = kg; d[i + 2] = kb; }
    d[i + 3] = a;
  }
  return d;
}
