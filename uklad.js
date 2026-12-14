// uklad.js — układ elementów formy na tkaninie (uklad.html).
// Moduł ES. Część geometryczna (eksporty) działa też bez przeglądarki, np. w node do testów.
//
// Układ współrzędnych tkaniny (mm): x w poprzek belki (0 = złożenie albo krajka po lewej), y wzdłuż belki (w dół).
// Nitka prosta biegnie wzdłuż y. Elementy z FreeSewing mają nitkę pionowo (90°/270°), więc w położeniu 0°
// talia jest u góry, jak na formie.

import * as FS from './formy-fs.js';

export const RASTER = 5; // mm: krok siatki przy automatycznym układaniu (zachowawczy, elementy nigdy nie nachodzą)
const EPS = 0.05;

/* ------------------------------------------------------------------ */
/* Geometria                                                           */
/* ------------------------------------------------------------------ */

export const pole = p => { let s = 0; for (let i = 0; i < p.length; i++){ const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export function bbox(p){
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of p){ if (x < x1) x1 = x; if (y < y1) y1 = y; if (x > x2) x2 = x; if (y > y2) y2 = y; }
  return {x1, y1, x2, y2};
}
const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function przeciecie(a, b, c, d){ // właściwe przecięcie odcinków ab i cd → punkt albo null
  const d1 = orient(c, d, a), d2 = orient(c, d, b), d3 = orient(a, b, c), d4 = orient(a, b, d);
  const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(d[0] - c[0], d[1] - c[1]);
  const e1 = EPS * lc, e2 = EPS * la;
  if (((d1 > e1 && d2 < -e1) || (d1 < -e1 && d2 > e1)) && ((d3 > e2 && d4 < -e2) || (d3 < -e2 && d4 > e2))){
    const t = d1 / (d1 - d2);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  return null;
}
/** Usuwa pętelki (zapas na szwy przy ostrych narożnikach zachodzi sam na siebie). */
export function bezPetli(p){
  p = p.slice();
  for (let iter = 0; iter < 200; iter++){
    const n = p.length; let zm = false;
    szukaj: for (let i = 0; i < n; i++){
      for (let j = i + 2; j < n; j++){
        if (i === 0 && j === n - 1) continue;
        const X = przeciecie(p[i], p[i + 1], p[j], p[(j + 1) % n]);
        if (!X) continue;
        const wew = [X, ...p.slice(i + 1, j + 1)];
        const zew = [...p.slice(0, i + 1), X, ...p.slice(j + 1)];
        p = Math.abs(pole(wew)) > Math.abs(pole(zew)) ? wew : zew;
        zm = true; break szukaj;
      }
    }
    if (!zm || p.length < 4) break;
  }
  return p;
}
function odlOdcinka(p, a, b){
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function dp(pts, tol){ // Douglas–Peucker dla linii otwartej
  if (pts.length < 3) return pts.slice();
  let max = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++){ const d = odlOdcinka(pts[i], pts[0], pts[pts.length - 1]); if (d > max){ max = d; k = i; } }
  if (max <= tol) return [pts[0], pts[pts.length - 1]];
  const a = dp(pts.slice(0, k + 1), tol), b = dp(pts.slice(k), tol);
  return [...a.slice(0, -1), ...b];
}
/** Upraszcza zamknięty wielokąt (tolerancja w mm). */
export function uprosc(p, tol = 0.3){
  if (p.length < 8) return p.slice();
  let k = 0, max = -1; // dwa daleko leżące punkty dzielą obwód na dwie linie
  for (let i = 0; i < p.length; i++){ const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > max){ max = d; k = i; } }
  const a = dp(p.slice(0, k + 1), tol), b = dp([...p.slice(k), p[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
function wPunkcie(pt, poly){ // punkt wewnątrz (ray casting)
  let w = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) w = !w;
  }
  return w;
}
function odlBrzegu(pt, poly){ let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, odlOdcinka(pt, poly[i], poly[(i + 1) % poly.length])); return m; }
/** Czy dwa wielokąty (współrzędne tkaniny) na siebie nachodzą. Stykanie się krawędzią nie jest nachodzeniem. */
export function nachodza(A, B, bA = bbox(A), bB = bbox(B)){
  if (bA.x2 <= bB.x1 + EPS || bB.x2 <= bA.x1 + EPS || bA.y2 <= bB.y1 + EPS || bB.y2 <= bA.y1 + EPS) return false;
  for (let i = 0; i < A.length; i++){
    const a = A[i], b = A[(i + 1) % A.length];
    const ex1 = Math.min(a[0], b[0]), ex2 = Math.max(a[0], b[0]), ey1 = Math.min(a[1], b[1]), ey2 = Math.max(a[1], b[1]);
    if (ex2 < bB.x1 || ex1 > bB.x2 || ey2 < bB.y1 || ey1 > bB.y2) continue;
    for (let j = 0; j < B.length; j++){
      const c = B[j], d = B[(j + 1) % B.length];
      if (Math.max(c[0], d[0]) < ex1 || Math.min(c[0], d[0]) > ex2 || Math.max(c[1], d[1]) < ey1 || Math.min(c[1], d[1]) > ey2) continue;
      if (przeciecie(a, b, c, d)) return true;
    }
  }
  // jeden w drugim (bez przecięć krawędzi): wierzchołek wyraźnie wewnątrz
  const wew = (P, Q) => P.some(pt => wPunkcie(pt, Q) && odlBrzegu(pt, Q) > 0.2);
  return wew(A, B) || wew(B, A);
}
const obroc = (pts, deg) => {
  const r = deg * Math.PI / 180, c = Math.round(Math.cos(r) * 1e12) / 1e12, s = Math.round(Math.sin(r) * 1e12) / 1e12;
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
};
const lustro = pts => pts.map(([x, y]) => [-x, y]);
function normuj(poly, linie){
  const b = bbox(poly), m = p => p.map(([x, y]) => [x - b.x1, y - b.y1]);
  return {poly: m(poly), linie: linie.map(m), w: b.x2 - b.x1, h: b.y2 - b.y1};
}

/* ------------------------------------------------------------------ */
/* Elementy: z FreeSewing albo prostokąty                              */
/* ------------------------------------------------------------------ */

/**
 * Element do układu. kontur w mm (dowolny układ, y w dół), nitka w stopniach (90/270 pionowo), zagiecie: 2 punkty albo null.
 * Zwraca {…, polowa?, caly, naZlozeniu}: kształty z nitką pionowo; polowa ma linię złożenia na x = 0.
 */
export function przygotujElement(e){
  const g = e.nitka == null ? 90 : e.nitka;
  let a = ((90 - g) % 180 + 180) % 180; if (a > 90) a -= 180; // obrót, po którym nitka jest pionowa
  let poly = obroc(e.kontur, a), linie = (e.linie || []).map(l => obroc(l, a));
  let zag = e.zagiecie ? obroc(e.zagiecie, a) : null;
  if (zag && Math.abs(zag[1][0] - zag[0][0]) > Math.abs(zag[1][1] - zag[0][1]) * 0.05) zag = null; // złożenie nie wzdłuż nitki: kroimy w całości
  poly = uprosc(bezPetli(poly), 0.3);
  const wynik = {...e, naZlozeniu: false, pole1: Math.abs(pole(poly))};
  if (zag){
    const xf = (zag[0][0] + zag[1][0]) / 2, b = bbox(poly), sx = (b.x1 + b.x2) / 2;
    if (sx < xf){ poly = lustro(poly); linie = linie.map(lustro); }
    const n = normuj(poly, linie);
    const naLinii = n.poly.map(([x]) => x < 1);
    const N = n.poly.length;
    // łańcuch od punktu na złożeniu przez resztę obrysu do następnego punktu na złożeniu
    const s = naLinii.findIndex((v, i) => v && !naLinii[(i + 1) % N]);
    const lan = [];
    if (s >= 0){ lan.push(n.poly[s]); for (let k = 1; k <= N; k++){ const i = (s + k) % N; lan.push(n.poly[i]); if (naLinii[i]) break; } }
    // obrys musi dotykać złożenia jednym odcinkiem, inaczej kroimy w całości
    if (s >= 0 && lan.length - 2 === naLinii.filter(v => !v).length){
      const pol = lan.map(([x, y], i) => [i === 0 || i === lan.length - 1 ? 0 : x, y]);
      const lustr = pol.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
      const caly = normuj([...pol, ...lustr], [...n.linie, ...n.linie.map(lustro)]);
      wynik.naZlozeniu = true;
      wynik.polowa = {poly: pol, linie: n.linie, w: n.w, h: n.h};
      wynik.caly = caly;
      wynik.pole1 = Math.abs(pole(caly.poly));
    }
  }
  if (!wynik.caly) wynik.caly = normuj(poly, linie);
  return wynik;
}

/** Elementy z wyniku FS.draft(): tylko krojone z tkaniny wierzchniej. Zwraca {elementy, pominiete}. */
export function elementyZFormy(wynik){
  const k = FS.konturyCzesci(wynik);
  const elementy = [], pominiete = [];
  k.forEach(c => {
    const tk = c.krojenie.find(x => x.material === 'fabric');
    if (!tk){ pominiete.push({nazwa: c.nazwa, material: c.krojenie.map(x => x.material).join(', ')}); return; }
    const ile = Math.max(1, tk.ile || 1);
    const el = przygotujElement({
      id: c.id, nr: c.nr, nazwa: c.nazwa, ile, para: !!tk.para || (!c.zagiecie && tk.naZlozeniu && ile % 2 === 0),
      kontur: c.kontur, linie: [c.szew, ...c.linie].filter(Boolean), nitka: c.nitka, zagiecie: c.zagiecie,
      zrodlo: 'forma', flagaZlozenia: !!tk.naZlozeniu,
    });
    elementy.push(el);
  });
  return {elementy, pominiete};
}

/** Prostokąt w cm (wymiar do krojenia). naZlozeniu: szer to połowa szerokości, złożenie wzdłuż długości. */
export function prostokat(p, i){
  const w = Math.max(1, +p.w || 0) * 10, l = Math.max(1, +p.l || 0) * 10;
  return przygotujElement({
    id: 'prost-' + i, nr: 'P' + (i + 1), nazwa: p.n || 'Prostokąt', ile: Math.max(1, Math.round(+p.q || 1)), para: false,
    kontur: [[0, 0], [w, 0], [w, l], [0, l]], linie: [], nitka: 90, zagiecie: p.f ? [[0, 0], [0, l]] : null, zrodlo: 'prostokat',
  });
}

/* ------------------------------------------------------------------ */
/* Sztuki do ułożenia i orientacje                                     */
/* ------------------------------------------------------------------ */

/**
 * @param ust {szer (cm), zlozona, kierunek (jednokierunkowa), obrot90, raport (cm), brzeg (cm), zapas (%)}
 * Zwraca sztuki: {k, el, ksztalt: 'polowa'|'caly', przyZlozeniu, orient:[{rot, flip}], opis, daje (ile elementów wycina), zbedne}
 */
export function sztuki(elementy, ust){
  const rots = [0]; if (!ust.kierunek) rots.push(180); if (ust.obrot90 && !ust.kierunek) rots.push(90, 270);
  const out = [];
  elementy.forEach(el => {
    if (el.wylaczony) return;
    const dodaj = (i, o) => out.push({k: `${el.id}#${i}`, el, ...o});
    if (ust.zlozona){
      if (el.naZlozeniu){
        for (let i = 0; i < el.ile; i++) dodaj(i, {ksztalt: 'polowa', przyZlozeniu: true, daje: 1, opis: 'na złożeniu',
          orient: ust.kierunek ? [{rot: 0, flip: false}] : [{rot: 0, flip: false}, {rot: 180, flip: true}]});
      } else {
        const n = Math.ceil(el.ile / 2);
        for (let i = 0; i < n; i++){
          const daje = Math.min(2, el.ile - 2 * i);
          dodaj(i, {ksztalt: 'caly', przyZlozeniu: false, daje: 2, zbedne: daje < 2 ? 1 : 0, opis: el.para ? 'para z dwóch warstw' : '2 warstwy',
            orient: rots.flatMap(rot => [{rot, flip: false}, {rot, flip: true}])});
        }
      }
    } else {
      if (el.naZlozeniu){
        for (let i = 0; i < el.ile; i++) dodaj(i, {ksztalt: 'caly', przyZlozeniu: false, daje: 1, opis: 'rozłożony', orient: rots.map(rot => ({rot, flip: false}))});
      } else {
        const odbite = el.para ? Math.floor(el.ile / 2) : 0;
        for (let i = 0; i < el.ile; i++){
          const flip = i >= el.ile - odbite;
          dodaj(i, {ksztalt: 'caly', przyZlozeniu: false, daje: 1, opis: flip ? 'odbity' : (el.para ? 'para' : ''), orient: rots.map(rot => ({rot, flip}))});
        }
      }
    }
  });
  return out;
}

/** Kształt sztuki w danej orientacji, znormalizowany do (0,0), z profilem kolumn do układania. */
export function ksztalt(s, o){
  const c = s.el._cache || (s.el._cache = {});
  const klucz = `${s.ksztalt}|${o.rot}|${o.flip ? 1 : 0}`;
  if (c[klucz]) return c[klucz];
  const baza = s.el[s.ksztalt];
  let poly = baza.poly, linie = baza.linie;
  if (o.flip){ poly = lustro(poly); linie = linie.map(lustro); }
  if (o.rot){ poly = obroc(poly, o.rot); linie = linie.map(l => obroc(l, o.rot)); }
  const n = normuj(poly, linie);
  n.pole = Math.abs(pole(n.poly));
  n.nitkaPionowo = o.rot % 180 === 0;
  n.prof = profil(n.poly, n.w);
  return (c[klucz] = n);
}

/** Dla każdej kolumny szerokości RASTER: zakres wierszy [g, d) zajęty przez wielokąt (zachowawczo). */
function profil(poly, w){
  const R = RASTER, nc = Math.max(1, Math.ceil(w / R - 1e-9));
  const g = new Float64Array(nc).fill(Infinity), d = new Float64Array(nc).fill(-Infinity);
  for (let i = 0; i < poly.length; i++){
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const x1 = Math.min(p[0], q[0]), x2 = Math.max(p[0], q[0]);
    const c0 = Math.max(0, Math.ceil(x1 / R) - 1), c1 = Math.min(nc - 1, Math.floor(x2 / R));
    for (let c = c0; c <= c1; c++){
      const a = c * R, b = (c + 1) * R;
      let ya, yb;
      if (Math.abs(q[0] - p[0]) < 1e-9){ if (p[0] < a - 1e-9 || p[0] > b + 1e-9) continue; ya = p[1]; yb = q[1]; }
      else {
        const t0 = Math.max(0, Math.min(1, (a - p[0]) / (q[0] - p[0]))), t1 = Math.max(0, Math.min(1, (b - p[0]) / (q[0] - p[0])));
        ya = p[1] + (q[1] - p[1]) * t0; yb = p[1] + (q[1] - p[1]) * t1;
      }
      const lo = Math.min(ya, yb), hi = Math.max(ya, yb);
      if (lo < g[c]) g[c] = lo; if (hi > d[c]) d[c] = hi;
    }
  }
  const top = new Int32Array(nc), bot = new Int32Array(nc);
  for (let c = 0; c < nc; c++){
    if (!isFinite(g[c])){ g[c] = 0; d[c] = 0; }
    top[c] = Math.floor(g[c] / R + 1e-9); bot[c] = Math.ceil(d[c] / R - 1e-9);
    if (bot[c] <= top[c]) bot[c] = top[c] + 1;
  }
  return {nc, top, bot};
}

/* ------------------------------------------------------------------ */
/* Tkanina                                                             */
/* ------------------------------------------------------------------ */

/** Pas do krojenia (mm): x od xMin do xMax. Na złożeniu złożenie jest na x = 0, krajki na x = szer/2. */
export function pas(ust){
  const W = ust.szer * 10, br = Math.max(0, +ust.brzeg || 0) * 10;
  return ust.zlozona ? {xMin: 0, xMax: W / 2 - br, szer: W / 2, W} : {xMin: br, xMax: W - br, szer: W, W};
}

/* ------------------------------------------------------------------ */
/* Automatyczne układanie: zachłanne „najniżej, potem najbliżej złożenia” na siatce kolumn,
   kilka kolejności i dwa kryteria, zostaje najkrótszy układ                                   */
/* ------------------------------------------------------------------ */

function jedenUklad(lista, ust, kryterium){
  const R = RASTER, P = pas(ust);
  const kolumn = Math.ceil(P.szer / R) + 2;
  const zaj = Array.from({length: kolumn}, () => []); // [a, b) wiersze zajęte, posortowane
  const rap = ust.raport > 0 ? Math.max(1, Math.round(ust.raport * 10 / R)) : 0;
  const pozycje = [];
  let dl = 0;
  for (const s of lista){
    let best = null;
    for (const o of s.orient){
      const K = ksztalt(s, o), {nc, top, bot} = K.prof;
      if (K.w > P.xMax - (s.przyZlozeniu ? 0 : P.xMin) + 1e-6) continue; // za szeroki
      const X0 = s.przyZlozeniu ? 0 : Math.ceil(P.xMin / R - 1e-9);
      const X1 = s.przyZlozeniu ? 0 : Math.floor((P.xMax - K.w) / R + 1e-9);
      for (let X = X0; X <= X1; X++){
        let Y = 0, zmiana = true, n = 0;
        while (zmiana && n++ < 10000){
          zmiana = false;
          if (rap) Y = Math.ceil(Y / rap) * rap;
          for (let c = 0; c < nc; c++){
            const kol = zaj[X + c]; if (!kol || !kol.length) continue;
            const g = Y + top[c], d = Y + bot[c];
            for (let i = 0; i < kol.length; i++){
              const iv = kol[i];
              if (iv[0] >= d) break;
              if (iv[1] > g){ Y = iv[1] - top[c]; zmiana = true; break; }
            }
            if (zmiana) break;
          }
          if (best && (kryterium === 'gora' ? Y > best.Y : (Y * R + K.h) * 1e3 > best.ocena + 1)) break;
        }
        const ocena = kryterium === 'gora' ? Y * 1e6 + X : (Y * R + K.h) * 1e3 + Y + X * 1e-3;
        if (!best || ocena < best.ocena) best = {ocena, X, Y, o, K};
      }
    }
    if (!best){ pozycje.push({k: s.k, rot: s.orient[0].rot, flip: s.orient[0].flip, x: 0, y: 0, poza: true}); continue; }
    const {X, Y, o, K} = best, {nc, top, bot} = K.prof;
    for (let c = 0; c < nc; c++){
      const kol = zaj[X + c]; kol.push([Y + top[c], Y + bot[c]]); kol.sort((a, b) => a[0] - b[0]);
    }
    pozycje.push({k: s.k, rot: o.rot, flip: o.flip, x: X * R, y: Y * R});
    dl = Math.max(dl, Y * R + K.h);
  }
  // elementy, które się nie zmieściły: odłożone pod układem (poza liczeniem)
  let yp = dl + 50;
  pozycje.filter(p => p.poza).forEach(p => {
    const s = lista.find(x => x.k === p.k), K = ksztalt(s, p);
    p.x = 0; p.y = yp; yp += K.h + 30;
  });
  return {pozycje, dl};
}

function losowa(ziarno){ let s = ziarno >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Automatyczny układ. Zwraca {pozycje, dl (mm), proby}. */
export function ulozAuto(lista, ust){
  if (!lista.length) return {pozycje: [], dl: 0, proby: 0};
  const m = s => { const K = ksztalt(s, s.orient[0]); return {pole: K.pole, h: K.h, w: K.w, maks: Math.max(K.w, K.h)}; };
  const dane = new Map(lista.map(s => [s.k, m(s)]));
  const D = s => dane.get(s.k);
  const zl = s => s.przyZlozeniu ? 1 : 0;
  const kolejnosci = [
    [...lista].sort((a, b) => D(b).pole - D(a).pole),
    [...lista].sort((a, b) => D(b).h - D(a).h),
    [...lista].sort((a, b) => D(b).w - D(a).w),
    [...lista].sort((a, b) => D(b).maks - D(a).maks),
    [...lista].sort((a, b) => zl(b) - zl(a) || D(b).pole - D(a).pole),
    [...lista].sort((a, b) => D(b).w * D(b).h - D(a).w * D(a).h),
  ];
  const rnd = losowa(lista.length * 7919 + Math.round(ust.szer));
  for (let r = 0; r < 6; r++){
    const k = [...kolejnosci[0]];
    for (let i = 0; i < k.length; i++){ const j = Math.min(k.length - 1, i + Math.floor(rnd() * 3)); [k[i], k[j]] = [k[j], k[i]]; }
    kolejnosci.push(k);
  }
  let best = null, proby = 0;
  for (const kol of kolejnosci) for (const kr of ['gora', 'dol']){
    const u = jedenUklad(kol, ust, kr); proby++;
    const poza = u.pozycje.filter(p => p.poza).length;
    if (!best || poza < best.poza || (poza === best.poza && u.dl < best.dl - 1e-6)) best = {...u, poza};
  }
  return {pozycje: best.pozycje, dl: best.dl, proby};
}

/* ------------------------------------------------------------------ */
/* Sprawdzenie układu                                                  */
/* ------------------------------------------------------------------ */

export function swiat(s, p){ const K = ksztalt(s, p); return K.poly.map(([x, y]) => [x + p.x, y + p.y]); }

/**
 * Sprawdza układ dokładnie, na wielokątach: nachodzenie, wyjście poza pas, złożenie.
 * Zwraca {bledy: Map(k → ['nachodzi', 'poza', 'zlozenie']), pary: [[k1, k2]], dl, polePlacone, wykorzystanie, metry, cm}
 */
export function sprawdz(lista, pozycje, ust){
  const P = pas(ust), bledy = new Map(), pary = [];
  const dodaj = (k, b) => { if (!bledy.has(k)) bledy.set(k, new Set()); bledy.get(k).add(b); };
  const byK = new Map(lista.map(s => [s.k, s]));
  const w = pozycje.filter(p => byK.has(p.k)).map(p => { const s = byK.get(p.k), W = swiat(s, p); return {p, s, W, b: bbox(W)}; });
  w.forEach(({p, s, b}) => {
    if (p.poza) return;
    if (b.x1 < P.xMin - 0.01 || b.x2 > P.xMax + 0.01 || b.y1 < -0.01) dodaj(p.k, 'poza');
    if (s.przyZlozeniu && Math.abs(b.x1) > 0.01) dodaj(p.k, 'zlozenie');
  });
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++){
    if (w[i].p.poza || w[j].p.poza) continue;
    if (nachodza(w[i].W, w[j].W, w[i].b, w[j].b)){ dodaj(w[i].p.k, 'nachodzi'); dodaj(w[j].p.k, 'nachodzi'); pary.push([w[i].p.k, w[j].p.k]); }
  }
  const ulozone = w.filter(x => !x.p.poza);
  const dl = ulozone.reduce((m, x) => Math.max(m, x.b.y2), 0);
  const warstwy = ust.zlozona ? 2 : 1;
  const poleEl = ulozone.reduce((s, x) => s + ksztalt(x.s, x.p).pole, 0) * warstwy;
  const wykorzystanie = dl > 0 ? poleEl / (dl * P.W) : 0;
  return {bledy, pary, dl, poleEl, wykorzystanie, ...metry(dl, ust.zapas)};
}
/** Długość w mm → metry do kupienia: + zapas %, w górę do 0,1 m. */
export function metry(dlMm, zapasPct){
  const cm = dlMm / 10 * (1 + (+zapasPct || 0) / 100);
  return {cm: dlMm / 10, metry: dlMm > 0 ? Math.ceil(cm / 10 - 1e-9) / 10 : 0};
}

/** Kalkulator prostokątów z formy.html (ta sama logika: półki, złożenie = podwójna szerokość). Do porównania. */
export function kalkulatorForm(el, {belka = 140, zapas = 1, raport = 0, kierunek = 0, bezp = 10} = {}){
  const prost = [];
  el.forEach(e => { for (let k = 0; k < e.q; k++) prost.push({n: e.n, w: (e.f ? 2 * e.w : e.w) + 2 * zapas, l: e.l + 2 * zapas}); });
  prost.sort((a, b) => b.l - a.l || b.w - a.w);
  const polki = [];
  prost.filter(p => p.w <= belka).forEach(p => {
    let pl = polki.find(q => q.zajete + p.w <= belka && p.l <= q.h);
    if (!pl){ pl = {h: p.l + raport, zajete: 0}; polki.push(pl); }
    pl.zajete += p.w;
  });
  const dl = polki.reduce((s, p) => s + p.h, 0);
  const cm = dl * (1 + kierunek / 100) * (1 + bezp / 100);
  return {dl, metry: Math.ceil(cm / 10) / 10, zaSzerokie: prost.filter(p => p.w > belka).map(p => p.n)};
}

/* ------------------------------------------------------------------ */
/* Forma z Form (ten sam stan co formy.html: localStorage „pracownia-formy-fs”)                 */
/* ------------------------------------------------------------------ */

export function stanForm(){
  let s = {id: 'penelope', zrodlo: null, zapas: 1, opcje: {}, reczne: {profil: {}, przyklad: {}}};
  try { const z = JSON.parse(localStorage.getItem('pracownia-formy-fs') || 'null'); if (z && typeof z === 'object') s = {...s, ...z, reczne: {profil: {}, przyklad: {}, ...(z.reczne && typeof z.reczne === 'object' ? z.reczne : {})}}; } catch (e) {}
  if (!FS.wzor(s.id)) s.id = 'penelope';
  if (s.zrodlo !== 'profil' && s.zrodlo !== 'przyklad') s.zrodlo = null;
  // domyślnie profil tylko wtedy, gdy ma wszystkie pomiary potrzebne do tej formy (tak samo jak w Formach)
  if (!s.zrodlo) { const p = FS.wymiaryZProfilu(); s.zrodlo = p && !FS.brakujacePomiary(s.id, p).length ? 'profil' : 'przyklad'; }
  ['profil', 'przyklad'].forEach(k => { if (!s.reczne[k] || typeof s.reczne[k] !== 'object') s.reczne[k] = {}; });
  if (!s.opcje || typeof s.opcje !== 'object') s.opcje = {};
  return s;
}
export function wymiaryForm(s){
  const baza = s.zrodlo === 'przyklad' ? {...FS.PRZYKLAD_EU38} : (FS.wymiaryZProfilu() || {});
  return {...baza, ...(s.reczne[s.zrodlo] || {})};
}

/* ------------------------------------------------------------------ */
/* Zużycie: ten sam rachunek w Formach i w Układzie                     */
/* ------------------------------------------------------------------ */

export const USTAWIENIA_UKLADU = {v: 1, wzor: '', szer: 140, szerInna: 110, inna: false, warstwa: 'zlozona', kierunek: false, obrot90: false, raport: 0, brzeg: 1, zapas: 10,
  prost: [], wyl: [], widok: 'caly', przyciagaj: true, uklad: null};
/** Zapisane ustawienia Układu (pracownia-uklad), sprawdzone, z domyślnymi w miejscu złych wartości. */
export function ustawieniaUkladu(){
  const d = {...USTAWIENIA_UKLADU, prost: [], wyl: []};
  let z = null; try { z = JSON.parse(localStorage.getItem('pracownia-uklad') || 'null'); } catch (e) { z = null; }
  if (!z || typeof z !== 'object' || z.v !== 1) return d;
  const n = (v, min, max, dom) => { const x = +v; return isFinite(x) && x >= min && x <= max ? x : dom; };
  return {...d, ...z,
    wzor: typeof z.wzor === 'string' && (z.wzor === '' || FS.wzor(z.wzor)) ? z.wzor : '',
    szer: [140, 150].includes(+z.szer) ? +z.szer : 140, szerInna: n(z.szerInna, 40, 320, 110), inna: !!z.inna,
    warstwa: z.warstwa === 'pojedyncza' ? 'pojedyncza' : 'zlozona', kierunek: !!z.kierunek, obrot90: !!z.obrot90,
    raport: n(z.raport, 0, 200, 0), brzeg: n(z.brzeg, 0, 20, 1), zapas: n(z.zapas, 0, 50, 10),
    prost: (Array.isArray(z.prost) ? z.prost : []).filter(p => p && typeof p === 'object').map(p => ({n: String(p.n || 'Prostokąt').slice(0, 60), w: n(p.w, 1, 1000, 30), l: n(p.l, 1, 1000, 50), q: Math.round(n(p.q, 1, 99, 1)), f: !!p.f})),
    wyl: (Array.isArray(z.wyl) ? z.wyl : []).filter(x => typeof x === 'string'),
    widok: z.widok === 'szer' ? 'szer' : 'caly', przyciagaj: z.przyciagaj !== false,
    uklad: z.uklad && typeof z.uklad === 'object' && Array.isArray(z.uklad.poz) ? z.uklad : null};
}
export const ustUkladu = st => ({szer: st.inna ? Math.max(40, Math.min(320, +st.szerInna || 140)) : st.szer, zlozona: st.warstwa === 'zlozona',
  kierunek: !!st.kierunek, obrot90: !!st.obrot90, raport: Math.max(0, +st.raport || 0), brzeg: Math.max(0, +st.brzeg || 0), zapas: +st.zapas || 0});

/**
 * Metry tkaniny dla formy z Form, liczone tak jak „Ułóż automatycznie” w Układzie na tkaninie: te same elementy
 * (kontury, nitka, złożenie z geometrii), ta sama tkanina i zapas z ustawień Układu, także jego prostokąty i wyłączone elementy.
 * → {metry, cm, ust, poza:[nazwy], pominiete:[{nazwa, material}], prostokaty, wylaczone, kompletne}
 */
export function zuzycieFormy(wynik){
  const st = ustawieniaUkladu(), u = ustUkladu(st);
  const {elementy: elF, pominiete} = elementyZFormy(wynik);
  const elementy = [...elF, ...st.prost.map(prostokat)];
  elementy.forEach(e => { e.wylaczony = st.wyl.includes(e.id); });
  const lista = sztuki(elementy, u);
  const r = ulozAuto(lista, u), s = sprawdz(lista, r.pozycje, u);
  const poza = [...new Set(r.pozycje.filter(p => p.poza).map(p => (lista.find(x => x.k === p.k) || {el: {nazwa: '?'}}).el.nazwa))];
  return {metry: s.metry, cm: s.cm, ust: u, poza, pominiete, prostokaty: st.prost.length, wylaczone: elementy.filter(e => e.wylaczony).map(e => e.nazwa), kompletne: !poza.length && lista.length > 0};
}
/** Zapis dla Wyceny: {m, opis, belka, kiedy, zrodlo:'formy'|'uklad'|'formy-prostokaty', kompletne:true}. False, gdy wynik niekompletny albo brak miejsca. */
export function zapiszZuzycie({m, opis, belka, zrodlo, kompletne = true}){
  if (!kompletne || !(m > 0)) return false;
  try { localStorage.setItem('pracownia-zuzycie', JSON.stringify({m, opis: String(opis || ''), belka, kiedy: Date.now(), zrodlo, kompletne: true})); return true; }
  catch (e){ return false; }
}

/* ------------------------------------------------------------------ */
/* Strona (tylko w przeglądarce)                                       */
/* ------------------------------------------------------------------ */

// Kolory podglądu: podgląd zostaje biały także w trybie ciemnym (DESIGN.md), więc bierzemy jasne wartości tokenów.
// Tusz, fuksja i tiul idą za kolorem Pracowni (Kolor.plotno() z kolor.js), czytane w chwili rysowania.
const KOL = {get tusz() { return Kolor.plotno().linia; }, get fuksja() { return Kolor.plotno().fuksja; }, get tiul() { return Kolor.plotno().tiul; }, atrament: '#141414', atrament2: '#5B5B5B', blad: '#C4001A', papier: '#FFFFFF', szary: '#F2F2F2'};
const fmt = (v, d = 1) => { const m = 10 ** d; return (Math.round(v * m) / m).toString().replace('.', ','); };
// odmiana liczebnika: [1, 2–4 i 22–24, 5–21]
const odmU = (n, j, d, w) => n === 1 ? j : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? d : w;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function start(){
  const $ = id => document.getElementById(id);
  const KLUCZ = 'pracownia-uklad';
  // zły albo nieznany zapis nie wywraca strony: ustawieniaUkladu() sprawdza każde pole
  let st = ustawieniaUkladu();
  const zapisz = () => { try { localStorage.setItem(KLUCZ, JSON.stringify(st)); } catch (e) {} };
  // adres stanu (Teczka, widok looku): uklad.html#forma=<id>&szer=<cm>&warstwa=zlozona|pojedyncza&kier=0|1&zapas=<%>.
  // Forma taka jak w Formach zostaje „Jak w Formach”; stan z adresu od razu jest zapisem, potem adres bez hasha.
  if (/^#forma=/.test(location.hash)){
    const h = new URLSearchParams(location.hash.slice(1)), id = h.get('forma'), sz = +h.get('szer'), zp = +h.get('zapas');
    if (id && FS.wzor(id)) st.wzor = id === stanForm().id ? '' : id;
    if (sz === 140 || sz === 150){ st.inna = false; st.szer = sz; }
    else if (isFinite(sz) && sz >= 40 && sz <= 320){ st.inna = true; st.szerInna = sz; }
    if (h.get('warstwa') === 'zlozona' || h.get('warstwa') === 'pojedyncza') st.warstwa = h.get('warstwa');
    if (h.has('kier')) st.kierunek = h.get('kier') === '1';
    if (h.has('zapas') && [0, 5, 10, 15].includes(zp)) st.zapas = zp;
    zapisz();
    history.replaceState(null, '', location.pathname + location.search);
  }
  addEventListener('hashchange', () => { if (/^#forma=/.test(location.hash)) location.reload(); });
  const adresStanu = () => {
    const u = ust();
    return 'uklad.html#' + new URLSearchParams({forma: st.wzor || stanForm().id, szer: String(u.szer), warstwa: st.warstwa, kier: st.kierunek ? '1' : '0', zapas: String(st.zapas)}).toString();
  };

  let forma = null, opisFormy = '', elF = [], pominiete = [], blad = '';
  let elementy = [], lista = [], poz = [], spr = null, zazn = null, podpis = '';
  const ust = () => ustUkladu(st);

  function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2400); }

  /* ----- forma z Form ----- */
  FS.WZORY.forEach(w => { const o = document.createElement('option'); o.value = w.id; o.textContent = `${w.nazwa} (${w.nazwaFs})`; $('tkWzor').appendChild(o); });
  $('tkWzor').value = st.wzor || '';
  $('tkWzor').onchange = () => { st.wzor = $('tkWzor').value; st.uklad = null; zapisz(); wczytajForme(); };

  async function wczytajForme(){
    const s = stanForm(), id = st.wzor || s.id, w = FS.wzor(id), m = wymiaryForm(s);
    forma = null; elF = []; pominiete = []; blad = '';
    const zr = s.zrodlo === 'przyklad' ? 'wymiary przykładowe EU 38' : (() => { const p = window.PomiaryStore && PomiaryStore.getActiveProfile(); return p ? `profil „${esc(p.nazwa)}”` : 'wymiary wpisane w Formach'; })();
    const brak = FS.brakujacePomiary(id, m);
    if (brak.length){
      blad = `${w.nazwa}: brakuje ${brak.length === 1 ? 'pomiaru' : 'pomiarów'} ${brak.map(k => FS.opisPomiaru(k).nazwa).join(', ')}. Uzupełnij ${brak.length === 1 ? 'go' : 'je'} w <a href="formy.html#wzory">Formach</a> albo wybierz inną formę.`;
      $('tkZrodlo').innerHTML = blad;
    } else {
      try {
        forma = await FS.draft(id, m, (s.opcje || {})[id] || {}, s.zapas);
        const r = elementyZFormy(forma); elF = r.elementy; pominiete = r.pominiete;
        opisFormy = `${w.nazwa} (${w.nazwaFs})`;
        $('tkZrodlo').innerHTML = `${esc(opisFormy)}, ${zr}, zapas na szwy ${forma.zapasCm ? fmt(forma.zapasCm) + ' cm' : 'zero'}${st.wzor && st.wzor !== s.id ? '' : ', tak jak w Formach'}.`;
      } catch (e){
        blad = `Nie da się narysować formy ${esc(w.nazwa)}: ${esc(e.message)}. Sprawdź wymiary w <a href="formy.html#wzory">Formach</a>.`;
        $('tkZrodlo').innerHTML = blad;
      }
    }
    przebuduj();
  }

  /* ----- prostokąty ----- */
  function rysujProst(){
    const c = $('tkProst'); c.innerHTML = '';
    st.prost.forEach((p, i) => {
      const w = document.createElement('div'); w.className = 'tk-prost';
      // wiersz 1: nazwa, na złożeniu, usuń; wiersz 2: szerokość, długość, ile (pola z podpisem, liczby się nie ucinają)
      w.innerHTML = `<div class="tk-prost-1"><input type="text" value="${esc(p.n)}" aria-label="Nazwa" data-p="n">` +
        `<label class="tk-check"><input type="checkbox" ${p.f ? 'checked' : ''} data-p="f"><span>Na złożeniu</span></label>` +
        `<button class="btn alt kwadrat" type="button" aria-label="Usuń prostokąt ${esc(p.n)}"></button></div>` +
        `<div class="tk-prost-2"><label class="pole"><span>Szer. (cm)</span><input type="number" inputmode="decimal" step="0.5" min="1" value="${+p.w || ''}" data-p="w"></label>` +
        `<label class="pole"><span>Dł. (cm)</span><input type="number" inputmode="decimal" step="0.5" min="1" value="${+p.l || ''}" data-p="l"></label>` +
        `<label class="pole"><span>Ile</span><input type="number" inputmode="numeric" step="1" min="1" value="${Math.max(1, Math.round(+p.q || 1))}" data-p="q"></label></div>`;
      const pp = k => w.querySelector(`[data-p="${k}"]`);
      const n = pp('n'), sw = pp('w'), dl = pp('l'), q = pp('q'), f = pp('f');
      const akt = () => { st.prost[i] = {n: n.value || 'Prostokąt', w: Math.max(1, +sw.value || 1), l: Math.max(1, +dl.value || 1), q: Math.max(1, Math.round(+q.value || 1)), f: f.checked}; zapisz(); odswiezZaChwile(); };
      [n, sw, dl, q].forEach(x => x.addEventListener('input', akt)); f.addEventListener('change', akt);
      w.querySelector('.kwadrat').onclick = () => { st.prost.splice(i, 1); zapisz(); rysujProst(); przebuduj(); };
      c.appendChild(w);
    });
  }
  $('tkDodaj').onclick = () => { st.prost.push({n: 'Pasek', w: 8, l: 74, q: 1, f: false}); zapisz(); rysujProst(); przebuduj(); };
  let tz = null; const odswiezZaChwile = () => { clearTimeout(tz); tz = setTimeout(przebuduj, 250); };

  /* ----- tkanina ----- */
  const seg = (id, attr, val, set) => {
    const bt = [...$(id).querySelectorAll('button')];
    const pokaz = () => bt.forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr]) === String(val())));
    bt.forEach(b => b.onclick = () => { set(b.dataset[attr]); pokaz(); zapisz(); przebuduj(); });
    pokaz(); return pokaz;
  };
  const pokSzer = seg('tkSzer', 'szer', () => st.inna ? 'inna' : st.szer, v => { if (v === 'inna') st.inna = true; else { st.inna = false; st.szer = +v; } $('tkSzerInnaPole').hidden = !st.inna; });
  $('tkSzerInnaPole').hidden = !st.inna;
  $('tkSzerInna').value = st.szerInna;
  $('tkSzerInna').addEventListener('input', () => { st.szerInna = +$('tkSzerInna').value || 0; zapisz(); odswiezZaChwile(); });
  seg('tkWarstwa', 'w', () => st.warstwa, v => { st.warstwa = v; });
  seg('tkKier', 'k', () => st.kierunek ? '1' : '0', v => { st.kierunek = v === '1'; });
  seg('tkZapas', 'z', () => st.zapas, v => { st.zapas = +v; });
  $('tkObrot90').checked = st.obrot90;
  $('tkObrot90').onchange = () => { st.obrot90 = $('tkObrot90').checked; zapisz(); przebuduj(); };
  [['tkRaport', 'raport'], ['tkBrzeg', 'brzeg']].forEach(([id, k]) => { $(id).value = st[k]; $(id).addEventListener('input', () => { st[k] = Math.max(0, +$(id).value || 0); zapisz(); odswiezZaChwile(); }); });
  $('tkPrzyciagaj').checked = st.przyciagaj;
  $('tkPrzyciagaj').onchange = () => { st.przyciagaj = $('tkPrzyciagaj').checked; zapisz(); };
  seg('tkWidok', 'v', () => st.widok, v => { st.widok = v; }); // przebuduj() i tak rysuje
  void pokSzer;

  /* ----- przebudowa: elementy → sztuki → układ ----- */
  function przebuduj(wymus){
    const u = ust();
    $('tkWarstwaOpis').textContent = u.zlozona
      ? `Tkanina złożona wzdłuż na pół, prawą stroną do środka: pas ${fmt(u.szer / 2)} cm, każdy element wycinasz od razu w parze.`
      : `Jedna warstwa, ${fmt(u.szer)} cm. Elementy na złożeniu leżą rozłożone, pary są osobno (jeden odbity).`;
    elementy = [...elF, ...st.prost.map(prostokat)];
    elementy.forEach(e => { e.wylaczony = st.wyl.includes(e.id); });
    lista = sztuki(elementy, u);
    podpis = JSON.stringify([u, lista.map(s => `${s.k}:${s.ksztalt}:${fmt(s.el.caly.w)}x${fmt(s.el.caly.h)}`)]);
    const zap = st.uklad;
    if (!wymus && zap && zap.podpis === podpis && zap.poz.length === lista.length && zap.poz.every(p => lista.some(s => s.k === p.k))){ poz = zap.poz.map(p => ({...p})); ostatniU = JSON.stringify({podpis, poz}); }
    else ulozTeraz();
    rysuj();
  }
  function ulozTeraz(){
    const r = ulozAuto(lista, ust());
    poz = r.pozycje;
    $('tkAutoInfo').textContent = lista.length ? `Sprawdzono ${r.proby} ${odmU(r.proby, 'układ', 'układy', 'układów')}, zostaje najkrótszy.` : '';
    zazn = null; zapiszUklad();
  }
  /* cofanie ułożenia: stuknięcie dwoma palcami, ⌘Z; trzy palce, ⇧⌘Z ponawiają. Tylko w obrębie tej samej tkaniny i listy elementów. */
  let histU = [], przyszU = [], ostatniU = null;
  function zapiszUklad(){
    const m = JSON.stringify({podpis, poz});
    if (ostatniU && ostatniU !== m){
      if (JSON.parse(ostatniU).podpis === podpis){ histU.push(ostatniU); if (histU.length > 60) histU.shift(); }
      else histU = [];
      przyszU = [];
    }
    ostatniU = m; st.uklad = {podpis, poz}; zapisz();
  }
  function przywrocU(m){
    const o = JSON.parse(m);
    if (o.podpis !== podpis){ histU = []; przyszU = []; return false; }
    poz = o.poz.map(p => ({...p})); st.uklad = {podpis, poz}; ostatniU = JSON.stringify({podpis, poz}); zapisz(); rysuj(); return true;
  }
  function cofnijU(){ if (!histU.length) return; const m = histU.pop(), teraz = ostatniU; if (przywrocU(m)){ przyszU.push(teraz); toast('Cofnięto'); } }
  function ponowU(){ if (!przyszU.length) return; const m = przyszU.pop(), teraz = ostatniU; if (przywrocU(m)){ histU.push(teraz); toast('Ponowiono'); } }
  if (globalThis.Dotyk) Dotyk.skroty({cofnij: cofnijU, ponow: ponowU});
  $('tkAuto').onclick = () => { ulozTeraz(); rysuj(); toast('Ułożono automatycznie'); };

  /* ----- rysowanie ----- */
  const sztuka = k => lista.find(s => s.k === k);
  const pozycja = k => poz.find(p => p.k === k);
  let skala = 1, vb = null; // px na mm

  function rysuj(){
    const u = ust(), P = pas(u);
    spr = sprawdz(lista, poz, u);
    const ile = lista.length, poza = poz.filter(p => p.poza).length;
    const ok = ile && !poza;
    // „Kup tkaniny”: wartość prosto z silnika (spr.metry); nowa liczba podmienia się kryciem 160 ms, bez odliczania (motion-plan.md)
    const mTxt = ok ? fmt(spr.metry) + ' m' : '–', mEl = $('tkMetry');
    if (mEl.textContent !== mTxt){
      const bylo = mEl.textContent; mEl.textContent = mTxt;
      if (bylo !== '–' && mEl.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) mEl.animate([{opacity: 0}, {opacity: 1}], {duration: 160, easing: 'cubic-bezier(.25,1,.5,1)'});
    }
    $('tkDl').textContent = ile ? fmt(spr.cm) + ' cm' : '–';
    $('tkWyk').textContent = ile && spr.dl ? Math.round(spr.wykorzystanie * 100) + '%' : '–';
    $('tkIle').textContent = ile ? String(lista.reduce((s, x) => s + (x.daje - (x.zbedne || 0)), 0)) : '–';
    $('tkOpis').textContent = ile ? `Belka ${fmt(u.szer)} cm, ${u.zlozona ? 'złożona na pół' : 'rozłożona'}${u.kierunek ? ', jednokierunkowa' : ''}${u.raport ? `, raport ${fmt(u.raport)} cm` : ''}. Długość ${fmt(spr.cm)} cm, + ${u.zapas}% zapasu, zaokrąglone w górę do 10 cm.` : 'Wczytaj formę albo dodaj prostokąt.';
    porownanie(u);
    ['tkWycena', 'tkPdf', 'tkPng'].forEach(i => $(i).disabled = !ile);
    $('tkWycena').disabled = !ok || spr.bledy.size > 0;
    const stanT = ile ? `${opisFormy || 'Własne elementy'}, belka ${fmt(u.szer)} cm${ok ? `, kup ${fmt(spr.metry)} m` : ''}` : '';
    if (window.Arkusz && Arkusz.stan) Arkusz.stan(stanT);
    if ($('tkStan')) $('tkStan').textContent = stanT; // nagłówek narzędzia (redesign) nie ma header.pasek
    uwagi(u);
    tabela();
    plotno(u, P);
    narzedzia();
  }

  function porownanie(u){
    if (!forma || !lista.length){ $('tkPorownanie').textContent = ''; return; }
    const el = FS.doKalkulatora(forma).filter(e => !elF.find(x => x.nazwa === e.n && x.wylaczony));
    const k = kalkulatorForm(el, {belka: u.szer, zapas: forma.zapasCm || 0, raport: u.raport, kierunek: u.kierunek ? 10 : 0, bezp: u.zapas});
    $('tkPorownanie').textContent = el.length ? `Kalkulator prostokątów w Formach dla tej formy: ${fmt(k.metry)} m (${fmt(k.dl)} cm${k.zaSzerokie.length ? ', bez elementów za szerokich' : ''}). Tu elementy leżą swoim kształtem i z nitką prostą.` : '';
  }

  function uwagi(u){
    const t = [];
    if (blad && !elF.length) t.push(blad);
    const P = pas(u);
    poz.filter(p => p.poza).forEach(p => {
      const s = sztuka(p.k), K = ksztalt(s, s.orient[0]);
      t.push(`<b>${esc(s.el.nazwa)} nie mieści się.</b> Ma ${fmt(K.w / 10)} cm szerokości, a pas do krojenia ${fmt((P.xMax - P.xMin) / 10)} cm. ${u.zlozona ? 'Rozłóż tkaninę w jednej warstwie albo wybierz szerszą.' : 'Wybierz szerszą tkaninę albo podziel element szwem.'} Leży pod układem i nie wchodzi do długości.`);
    });
    if (spr && spr.bledy.size){
      const n = [...spr.bledy.keys()].filter(k => !(pozycja(k) || {}).poza).length;
      if (n){
        const ileZ = b => [...spr.bledy.entries()].filter(([k, v]) => v.has(b) && !(pozycja(k) || {}).poza).length;
        const ZDANIA = {nachodzi: ['nachodzi na inny element', 'nachodzą na siebie', 'nachodzi na siebie'], poza: ['wychodzi poza tkaninę', 'wychodzą poza tkaninę', 'wychodzi poza tkaninę'], zlozenie: ['leży na złożeniu, ale go nie dotyka', 'leżą na złożeniu, ale go nie dotykają', 'leży na złożeniu, ale go nie dotyka']};
        const zd = Object.keys(ZDANIA).map(b => [b, ileZ(b)]).filter(([, c]) => c).map(([b, c]) => `${c === 1 ? 'Jeden element' : c + ' ' + odmU(c, 'element', 'elementy', 'elementów')} ${odmU(c, ZDANIA[b][0], ZDANIA[b][1], ZDANIA[b][2])}.`);
        t.push(`<b>Na czerwono: ${n === 1 ? 'jeden element' : n + ' ' + odmU(n, 'element', 'elementy', 'elementów')}.</b> ${zd.join(' ')} Przesuń ${n === 1 ? 'go' : 'je'} albo ułóż automatycznie.`);
      }
    }
    const zb = lista.filter(s => s.zbedne);
    if (zb.length) t.push(`Na złożonej tkaninie każdy element wycinasz w dwóch warstwach. ${zb.map(s => esc(s.el.nazwa)).join(', ')}: wychodzi o jedną sztukę więcej, niż trzeba. Zostaw ją na próbę albo przy krojeniu odegnij jedną warstwę.`);
    elF.filter(e => e.flagaZlozenia && !e.naZlozeniu).forEach(e => t.push(`${esc(e.nazwa)}: FreeSewing pisze „na złożeniu”, ale forma nie ma linii złożenia, środek jest szwem. Układam ${e.ile === 2 ? 'parę' : e.ile + ' ' + odmU(e.ile, 'sztukę', 'sztuki', 'sztuk')}.`));
    pominiete.forEach(p => t.push(`${esc(p.nazwa)} kroisz z ${p.material === 'lining' ? 'podszewki' : p.material === 'interfacing' ? 'flizeliny' : 'innego materiału'}, więc ten element nie wchodzi do układu.`));
    const poprzeczne = elF.filter(e => !e.wylaczony && e.nitka != null && Math.abs(Math.cos(e.nitka * Math.PI / 180)) > 0.7);
    if (poprzeczne.length && !u.obrot90) t.push(`${poprzeczne.map(e => esc(e.nazwa)).join(', ')}: FreeSewing ustawia nitkę prostą w poprzek długości, więc ${poprzeczne.length === 1 ? 'leży' : 'leżą'} w poprzek belki. Jeśli wolisz krój wzdłuż nitki, dodaj ${poprzeczne.length === 1 ? 'go' : 'je'} jako prostokąt i wyłącz w tabeli.`);
    if (u.raport) t.push(`Raport ${fmt(u.raport)} cm: górna krawędź każdego elementu zaczyna się na początku raportu, więc wzór wypada na nich w tym samym miejscu.`);
    $('tkUwagi').hidden = !t.length;
    $('tkUwagi').innerHTML = t.map(x => `<p>${x}</p>`).join('');
  }

  function opisKroju(e){
    if (e.zrodlo === 'prostokat') return `${e.ile}×${e.naZlozeniu ? ', na złożeniu' : ''}`;
    return `${e.ile}×${e.naZlozeniu ? ', na złożeniu' : ''}${e.para ? ', lewy i prawy' : ''}`;
  }
  // lista elementów: cały wiersz (etykieta, co najmniej 44 px) przełącza „Układaj”
  function tabela(){
    const tb = $('tkElementy');
    tb.innerHTML = elementy.map(e => {
      const sz = lista.filter(s => s.el === e);
      const na = e.wylaczony ? 'nie układasz' : st.warstwa === 'zlozona'
        ? (e.naZlozeniu ? `${sz.length} przy złożeniu` : `${sz.length} w dwóch warstwach`)
        : (e.naZlozeniu ? `${sz.length} rozłożony` : e.para ? `${sz.filter(s => !s.orient[0].flip).length} + ${sz.filter(s => s.orient[0].flip).length} odbity` : `${sz.length}`);
      const K = e.caly;
      return `<label${e.wylaczony ? ' class="wyl"' : ''}><input type="checkbox" data-id="${esc(e.id)}" ${e.wylaczony ? '' : 'checked'} aria-label="Układaj: ${esc(e.nazwa)}">` +
        `<span><b>${esc(e.nr)}. ${esc(e.nazwa)}</b><small>Kroisz ${esc(opisKroju(e))}. Na tkaninie: ${na}. ${fmt(K.w / 10)} × ${fmt(K.h / 10)} cm z zapasem.</small></span></label>`;
    }).join('') || '<p class="male">Brak elementów. Wybierz formę albo dodaj prostokąt niżej.</p>';
    tb.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = () => {
      const id = c.dataset.id; st.wyl = st.wyl.filter(x => x !== id); if (!c.checked) st.wyl.push(id); zapisz(); przebuduj();
    });
  }

  /* scena: prymitywy w mm. Używa jej SVG (podgląd), PNG i PDF */
  function scenaTkaniny(u, P, dlWidok){
    const o = [];
    const W = P.szer;
    o.push({t: 'rect', x: 0, y: 0, w: W, h: dlWidok, fill: KOL.papier});
    if (spr.dl > 0) o.push({t: 'rect', x: 0, y: spr.dl, w: W, h: dlWidok - spr.dl, fill: KOL.szary});
    if (P.xMin > 0) o.push({t: 'rect', x: 0, y: 0, w: P.xMin, h: dlWidok, fill: KOL.szary});
    if (P.xMax < W) o.push({t: 'rect', x: P.xMax, y: 0, w: W - P.xMax, h: dlWidok, fill: KOL.szary});
    if (u.raport > 0) for (let y = u.raport * 10; y < dlWidok; y += u.raport * 10) o.push({t: 'line', pts: [[0, y], [W, y]], stroke: KOL.tusz, w: 0.5, dash: [2, 4]});
    // krawędzie: złożenie (różowa kreska) albo krajka, krajka po prawej
    o.push({t: 'line', pts: [[0, 0], [W, 0]], stroke: KOL.atrament, w: 1});
    if (u.zlozona) o.push({t: 'line', pts: [[0, 0], [0, dlWidok]], stroke: KOL.tusz, w: 2.5, dash: [8, 4]});
    else o.push({t: 'line', pts: [[0, 0], [0, dlWidok]], stroke: KOL.atrament, w: 1.5});
    o.push({t: 'line', pts: [[W, 0], [W, dlWidok]], stroke: KOL.atrament, w: 1.5});
    o.push({t: 'text', x: u.zlozona ? 6 : 6, y: -8, s: u.zlozona ? 'złożenie' : 'krajka', a: 'start', size: 0.9, fill: u.zlozona ? KOL.fuksja : KOL.atrament2});
    o.push({t: 'text', x: W - 6, y: -8, s: u.zlozona ? 'krajki' : 'krajka', a: 'end', size: 0.9, fill: KOL.atrament2});
    // miarka wzdłuż belki: kreska co 10 cm, dłuższa co 50 cm
    for (let y = 0; y <= dlWidok + 0.1; y += 100){
      const dluga = y % 500 === 0;
      o.push({t: 'line', pts: [[-(dluga ? 22 : 12), y], [-2, y]], stroke: KOL.atrament, w: 1});
      if (dluga && y > 0) o.push({t: 'text', x: -26, y: y + 4, s: String(y / 10), a: 'end', size: 0.85, fill: KOL.atrament});
    }
    o.push({t: 'line', pts: [[-2, 0], [-2, dlWidok]], stroke: KOL.atrament, w: 1});
    if (spr.dl > 0){
      o.push({t: 'line', pts: [[-30, spr.dl], [W + 10, spr.dl]], stroke: KOL.atrament, w: 2});
      o.push({t: 'text', x: W / 2, y: spr.dl + 6, s: `${fmt(spr.cm)} cm`, a: 'middle', size: 1.1, bold: true, fill: KOL.atrament, base: 'hanging'});
    }
    return o;
  }
  function scenaSztuki(s, p, zle, f){ // f: wysokość tekstu w mm (przerwa w strzałce nitki na napis)
    const K = ksztalt(s, p), o = [];
    o.push({t: 'poly', pts: K.poly, fill: zle ? '#F7C9D0' : KOL.tiul, stroke: zle ? KOL.blad : KOL.tusz, w: zle ? 2 : 1.5, klasa: 'kontur'});
    K.linie.forEach(l => o.push({t: 'line', pts: l, stroke: KOL.atrament2, w: 0.6, dash: [3, 2]}));
    // nitka prosta: strzałka wzdłuż belki (albo w poprzek po obrocie o 90°), z przerwą na napis
    const cx = K.w / 2, cy = K.h / 2, pion = K.nitkaPionowo;
    const dim = pion ? K.h : K.w, L = Math.min(Math.max(Math.min(dim, 400) * 0.38, 2.2 * f), dim * 0.42);
    const grot = (q, r) => { const dx = r[0] - q[0], dy = r[1] - q[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; return [[q[0] + ux * 12 - uy * 5, q[1] + uy * 12 + ux * 5], q, [q[0] + ux * 12 + uy * 5, q[1] + uy * 12 - ux * 5]]; };
    if (pion){
      const a = [cx, cy - L], b = [cx, cy + L];
      if (L > 1.8 * f) o.push({t: 'line', pts: [a, [cx, cy - 1.3 * f]], stroke: KOL.atrament, w: 1}, {t: 'line', pts: [[cx, cy + 1.4 * f], b], stroke: KOL.atrament, w: 1});
      else o.push({t: 'line', pts: [a, b], stroke: KOL.atrament, w: 1});
      o.push({t: 'line', pts: grot(a, b), stroke: KOL.atrament, w: 1}, {t: 'line', pts: grot(b, a), stroke: KOL.atrament, w: 1});
    } else {
      const a = [cx - L, cy + 0.6 * f], b = [cx + L, cy + 0.6 * f];
      o.push({t: 'line', pts: [a, b], stroke: KOL.atrament, w: 1}, {t: 'line', pts: grot(a, b), stroke: KOL.atrament, w: 1}, {t: 'line', pts: grot(b, a), stroke: KOL.atrament, w: 1});
    }
    const yN = pion ? cy - 0.05 * f : cy - 1.4 * f;
    o.push({t: 'text', x: cx, y: yN, s: s.el.nazwa, a: 'middle', size: 1, bold: true, fill: KOL.atrament, tlo: true});
    if (s.opis) o.push({t: 'text', x: cx, y: yN + 0.95 * f, s: s.opis, a: 'middle', size: 0.8, fill: KOL.atrament2, tlo: true});
    return o;
  }

  function svgPrym(o, f){ // f: rozmiar bazowy tekstu (mm)
    const d = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    const dash = x => x.dash ? ` stroke-dasharray="${x.dash.join(' ')}"` : '';
    return o.map(x => {
      if (x.t === 'rect') return `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" fill="${x.fill}"/>`;
      if (x.t === 'poly') return `<path${x.klasa ? ` class="${x.klasa}"` : ''} d="${d(x.pts)}Z" fill="${x.fill}" stroke="${x.stroke}" stroke-width="${x.w}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
      if (x.t === 'line') return `<path d="${d(x.pts)}" fill="none" stroke="${x.stroke}" stroke-width="${x.w}" vector-effect="non-scaling-stroke"${dash(x)} stroke-linecap="round" stroke-linejoin="round"/>`;
      if (x.t === 'text') return `<text x="${x.x.toFixed(1)}" y="${x.y.toFixed(1)}" font-size="${(f * x.size).toFixed(1)}" text-anchor="${x.a}"${x.base ? ` dominant-baseline="${x.base}"` : ''} fill="${x.fill}"${x.bold ? ' font-weight="700"' : ''}${x.tlo ? ` paint-order="stroke" stroke="${KOL.tiul}" stroke-width="3" stroke-linejoin="round"` : ''}>${esc(x.s)}</text>`;
      return '';
    }).join('');
  }

  function widokDl(){
    let m = Math.max(spr.dl, 0);
    poz.forEach(p => { const s = sztuka(p.k); if (s) m = Math.max(m, p.y + ksztalt(s, p).h); });
    return Math.max(600, Math.ceil((m + 200) / 100) * 100);
  }

  function plotno(u, P){
    const c = $('tkPlotno');
    if (!lista.length){ c.innerHTML = '<div class="pusto"><strong>Tu pojawi się układ</strong>Wczytaj formę w Formach albo dodaj prostokąt.</div>'; return; }
    const dlW = widokDl();
    vb = {x: -75, y: -40, w: P.szer + 95, h: dlW + 60};
    c.classList.toggle('caly', st.widok === 'caly');
    // płótno wypełnia komórkę sceny; „Cały układ” mieści się w niej, „Na szerokość” przewija się w środku
    const cw = c.clientWidth || 600, ch = Math.max(120, (c.clientHeight || Math.min(innerHeight * 0.74, 860)) - 2);
    wymiarPlotna = c.clientWidth + 'x' + c.clientHeight;
    skala = st.widok === 'caly' ? Math.min(cw / vb.w, ch / vb.h) : cw / vb.w;
    const f = 13 / skala; // 13 px tekstu
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="xMidYMin meet" font-family="'Sofia Sans', Helvetica, Arial, sans-serif"` +
      ` style="height:${Math.round(vb.h * skala)}px"` + ` role="img" aria-label="Układ na tkaninie: ${lista.length} ${odmU(lista.length, 'element', 'elementy', 'elementów')}, ${fmt(spr.cm)} cm">`;
    s += `<g id="tkTlo">${svgPrym(scenaTkaniny(u, P, dlW), f)}</g>`;
    poz.forEach(p => {
      const sz = sztuka(p.k); if (!sz) return;
      const zle = spr.bledy.has(p.k) || p.poza;
      s += `<g class="tk-el${zle ? ' zle' : ''}" data-k="${esc(p.k)}" tabindex="0" role="button" aria-label="${esc(sz.el.nazwa)}${sz.opis ? ', ' + esc(sz.opis) : ''}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">` +
        svgPrym(scenaSztuki(sz, p, zle, f), f) + (zazn === p.k ? `<path d="M${ksztalt(sz, p).poly.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L')}Z" fill="none" stroke="${KOL.atrament}" stroke-width="3" vector-effect="non-scaling-stroke"/>` : '') + '</g>';
    });
    s += '</svg>';
    c.innerHTML = s;
    podepnij(c.querySelector('svg'));
  }

  /* ----- przeciąganie (palec, rysik, mysz) ----- */
  function mm(svg, e){ const m = svg.getScreenCTM().inverse(), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const r = pt.matrixTransform(m); return [r.x, r.y]; }
  function kolizjaJednego(k){
    const s = sztuka(k), p = pozycja(k), P = pas(ust());
    const W = swiat(s, p), b = bbox(W);
    if (b.x1 < P.xMin - 0.01 || b.x2 > P.xMax + 0.01 || b.y1 < -0.01) return true;
    if (s.przyZlozeniu && Math.abs(b.x1) > 0.01) return true;
    return poz.some(q => q.k !== k && !q.poza && nachodza(W, swiat(sztuka(q.k), q), b));
  }
  function podepnij(svg){
    if (globalThis.Dotyk) Dotyk.chron(svg, {cofnij: cofnijU, ponow: ponowU});   // dłoń przy rysiku nie przesuwa elementów; dwa palce cofają
    svg.addEventListener('touchstart', e => { if (e.target.closest('.tk-el')) e.preventDefault(); }, {passive: false});
    let drag = null;
    svg.addEventListener('pointerdown', e => {
      const g = e.target.closest('.tk-el');
      if (!g){ if (zazn){ zazn = null; rysuj(); } return; }
      const k = g.dataset.k, p = pozycja(k);
      if (zazn !== k){ zazn = k; narzedzia(); svg.querySelectorAll('.tk-sel').forEach(x => x.remove()); }
      drag = {k, g, start: mm(svg, e), x0: p.x, y0: p.y, ruch: false, id: e.pointerId};
      g.classList.add('ciagnie');
      try { svg.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault();
    });
    svg.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const [x, y] = mm(svg, e), dx = x - drag.start[0], dy = y - drag.start[1];
      if (!drag.ruch && Math.hypot(dx, dy) * skala < 4) return;
      drag.ruch = true;
      const p = pozycja(drag.k);
      p.x = drag.x0 + dx; p.y = Math.max(-200, drag.y0 + dy); p.poza = false;
      drag.g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      const zle = kolizjaJednego(drag.k), kon = drag.g.querySelector('.kontur');
      kon.setAttribute('fill', zle ? '#F7C9D0' : KOL.tiul); kon.setAttribute('stroke', zle ? KOL.blad : KOL.tusz);
    });
    const koniec = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (d.ruch){ przyciagnij(d.k); zapiszUklad(); }
      rysuj();
    };
    svg.addEventListener('pointerup', koniec);
    svg.addEventListener('pointercancel', koniec);
    svg.addEventListener('keydown', e => {
      const g = e.target.closest('.tk-el'); if (!g) return;
      const k = g.dataset.k, p = pozycja(k), krok = e.shiftKey ? 1 : 5;
      const ruch = {ArrowLeft: [-krok, 0], ArrowRight: [krok, 0], ArrowUp: [0, -krok], ArrowDown: [0, krok]}[e.key];
      zazn = k;
      if (ruch){ p.x += ruch[0]; p.y += ruch[1]; p.poza = false; }
      else if (e.key === 'r' || e.key === 'R') obroc1(k);
      else if (e.key === 'f' || e.key === 'F') odbij1(k);
      else return;
      e.preventDefault(); zapiszUklad(); rysuj();
      const n = $('tkPlotno').querySelector(`.tk-el[data-k="${CSS.escape(k)}"]`); if (n) n.focus();
    });
  }
  function przyciagnij(k){
    const s = sztuka(k), p = pozycja(k), K = ksztalt(s, p), u = ust(), P = pas(u);
    if (!st.przyciagaj) return;
    const R = RASTER;
    p.x = Math.round(p.x / R) * R; p.y = Math.round(p.y / R) * R;
    if (s.przyZlozeniu && p.x < 40) p.x = 0;
    if (Math.abs(p.x - P.xMin) < 20) p.x = P.xMin;
    if (Math.abs(p.x + K.w - P.xMax) < 20) p.x = P.xMax - K.w;
    if (p.y < 20) p.y = 0;
    if (u.raport > 0){ const r = u.raport * 10; p.y = Math.max(0, Math.round(p.y / r) * r); }
  }
  function obroc1(k){
    const s = sztuka(k), p = pozycja(k), K0 = ksztalt(s, p);
    const tak = s.orient.filter(o => o.flip === p.flip || s.przyZlozeniu);
    if (tak.length < 2) return toast(st.kierunek ? 'Tkanina jednokierunkowa: elementy się nie obracają.' : 'Ten element ma tylko jedno ułożenie.');
    const i = tak.findIndex(o => o.rot === p.rot && o.flip === p.flip), n = tak[(i + 1) % tak.length];
    const cx = p.x + K0.w / 2, cy = p.y + K0.h / 2;
    p.rot = n.rot; p.flip = n.flip;
    const K = ksztalt(s, p);
    p.x = s.przyZlozeniu ? 0 : cx - K.w / 2; p.y = Math.max(0, cy - K.h / 2);
  }
  function odbij1(k){
    const s = sztuka(k), p = pozycja(k);
    const o = s.orient.find(o => o.rot === p.rot && o.flip !== p.flip);
    if (!o || s.przyZlozeniu) return toast(st.warstwa === 'zlozona' ? 'Element na złożeniu zostaje przy złożeniu.' : 'W jednej warstwie para ma już element odbity.');
    p.flip = o.flip;
  }
  function dosun(k){
    const p = pozycja(k);
    const y0 = p.y;
    for (const krok of [5, 1]){
      while (p.y - krok >= 0){ p.y -= krok; if (kolizjaJednego(k)){ p.y += krok; break; } }
    }
    if (p.y === y0) toast('Wyżej się nie da');
  }
  function narzedzia(){
    const s = zazn && sztuka(zazn);
    $('tkObroc').disabled = !s; $('tkOdbij').disabled = !s || s.przyZlozeniu || !s.orient.some(o => o.flip); $('tkDosun').disabled = !s;
    $('tkPodpowiedz').textContent = s ? `Zaznaczony: ${s.el.nazwa}${s.opis ? ', ' + s.opis : ''}. Przeciągnij, obróć albo dosuń w górę.`
      : 'Przeciągnij element palcem albo rysikiem. Czerwony nachodzi na inny albo wychodzi poza tkaninę.';
  }
  $('tkObroc').onclick = () => { if (zazn){ obroc1(zazn); zapiszUklad(); rysuj(); } };
  $('tkOdbij').onclick = () => { if (zazn){ odbij1(zazn); zapiszUklad(); rysuj(); } };
  $('tkDosun').onclick = () => { if (zazn){ dosun(zazn); zapiszUklad(); rysuj(); } };
  // Scena poziomo sięga do dołu okna od miejsca, w którym zaczyna się przy otwarciu (pod notką albo pod paskiem),
  // żeby wynik pod płótnem był widoczny bez przewijania. Pionowo wysokość daje CSS (46% ekranu), a uwagi
  // schodzą spod wyniku na górę panelu, zaraz pod scenę, żeby nie zabierały miejsca płótnu.
  const scena = $('tkScena'), uklad = scena.parentElement, panel = uklad.querySelector('.tk-panel');
  function rozmiarSceny(){
    const uw = $('tkUwagi'), poziomo = matchMedia('(min-width:900px)').matches;
    if (poziomo && uw.parentElement !== scena) scena.appendChild(uw);
    if (!poziomo && uw.parentElement !== panel) panel.prepend(uw);
    if (!poziomo){ scena.style.removeProperty('--tk-h'); return; }
    const przyklejona = parseFloat(getComputedStyle(scena).top) || 68;
    const start = uklad.getBoundingClientRect().top + scrollY;
    scena.style.setProperty('--tk-h', Math.max(420, Math.round(innerHeight - Math.max(start, przyklejona) - 16)) + 'px');
  }
  rozmiarSceny();
  let tr = null; const poZmianie = () => { clearTimeout(tr); tr = setTimeout(() => { rozmiarSceny(); }, 120); };
  addEventListener('resize', poZmianie);
  const notka = document.querySelector('.wstep[data-wstep]');
  let wymiarPlotna = '';
  if (window.ResizeObserver){
    if (notka) new ResizeObserver(poZmianie).observe(notka);
    // płótno rysuje się od nowa, gdy zmieni się jego komórka (obrót iPada, schowana notka, uwagi pod wynikiem)
    let tp = null;
    new ResizeObserver(() => { const c = $('tkPlotno'), w = c.clientWidth + 'x' + c.clientHeight; if (w === wymiarPlotna) return; wymiarPlotna = w;
      clearTimeout(tp); tp = setTimeout(() => lista.length && rysuj(), 100); }).observe($('tkPlotno'));
  } else addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(() => { rozmiarSceny(); if (lista.length) rysuj(); }, 150); });

  /* ----- wycena ----- */
  $('tkWycena').onclick = () => {
    if (!spr || !lista.length) return;
    // do Wyceny idzie tylko kompletny układ: każdy element na tkaninie i bez nachodzenia
    const poza = poz.filter(p => p.poza).length, zle = [...spr.bledy.values()].some(b => b.has('nachodzi') || b.has('poza'));
    if (poza) return toast('Najpierw połóż na tkaninie wszystkie elementy (szersza tkanina albo jedna warstwa).');
    if (zle) return toast('Najpierw rozsuń elementy, które nachodzą na siebie albo wychodzą poza tkaninę.');
    const opis = (forma ? opisFormy : st.prost.map(p => p.n).join(', ') || 'Układ') + ', układ na tkaninie';
    if (!zapiszZuzycie({m: spr.metry, opis, belka: ust().szer, zrodlo: 'uklad'})){ toast('Nie udało się zapisać. Zwolnij miejsce w przeglądarce.'); return; }
    toast(`Przeniesiono do wyceny: ${fmt(spr.metry)} m`);
    const a = $('tkDoWyceny'); if (a) a.hidden = false;
  };

  /* ----- eksport ----- */
  const nazwaPliku = () => 'uklad-' + ((forma && forma.id) || 'prostokaty') + '-' + ust().szer + (ust().zlozona ? '-zlozona' : '-pojedyncza');
  // zapas na wypadek braku aplikacje.js (strona zawsze go ładuje): zwykłe pobranie
  function wyslij(blob, nazwa, co){
    FS.pobierz(blob, nazwa); toast(`Pobieram ${co}. Plik trafi do folderu Pobrane w Plikach.`);
    return Promise.resolve();
  }
  function wszystkiePrym(u, P, f){
    const dlW = Math.max(spr.dl, ...poz.map(p => { const s = sztuka(p.k); return s ? p.y + ksztalt(s, p).h : 0; })) + 40;
    const o = scenaTkaniny(u, P, dlW);
    poz.forEach(p => { const s = sztuka(p.k); if (!s) return; scenaSztuki(s, p, spr.bledy.has(p.k) || p.poza, f).forEach(x => o.push(przesunPrym(x, p.x, p.y))); });
    return {o, dlW};
  }
  const przesunPrym = (x, dx, dy) => x.t === 'text' ? {...x, x: x.x + dx, y: x.y + dy} : x.t === 'rect' ? {...x, x: x.x + dx, y: x.y + dy} : {...x, pts: x.pts.map(q => [q[0] + dx, q[1] + dy])};
  function podsumowanie(u){
    return [`${opisFormy || 'Prostokąty'}`,
      `Belka ${fmt(u.szer)} cm, ${u.zlozona ? 'złożona na pół' : 'rozłożona'}${u.kierunek ? ', jednokierunkowa' : ''}${u.raport ? ', raport ' + fmt(u.raport) + ' cm' : ''}, brzeg ${fmt(u.brzeg)} cm`,
      `Długość ${fmt(spr.cm)} cm, kup ${fmt(spr.metry)} m (z zapasem ${u.zapas}%), wykorzystanie ${Math.round(spr.wykorzystanie * 100)}%`];
  }

  let fonty = null;
  const zaladujFonty = () => fonty || (fonty = (window.FontFace && document.fonts) ? Promise.all([['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']]
    .map(([r, p]) => { const f = new FontFace(r, `url(fonty/${p}.woff2)`, {weight: '100 900'}); document.fonts.add(f); return f.load().catch(() => {}); })) : Promise.resolve());

  async function zrobPng(){
    if (!lista.length) return null;
    await zaladujFonty();
    const u = ust(), P = pas(u), dl0 = widokDl() - 160;
    const sw = P.szer + 120, sh = dl0 + 80, k = Math.min(3, 2400 / Math.max(sw, sh)), nag = 190, fPng = 24 / k;
    const {o, dlW} = wszystkiePrym(u, P, fPng);
    const cv = document.createElement('canvas'); cv.width = Math.round(Math.max(sw * k, 900)); cv.height = Math.round((dlW + 80) * k + nag);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = KOL.tusz; g.fillRect(0, 0, cv.width, 5);
    g.fillStyle = KOL.tusz; g.font = '800 64px "Sofia Sans Extra Condensed", sans-serif'; g.fillText('Układ na tkaninie', 32, 78);
    g.fillStyle = KOL.atrament; g.font = '400 24px "Sofia Sans", sans-serif';
    podsumowanie(u).forEach((t, i) => g.fillText(t, 32, 116 + i * 30));
    g.save(); g.translate(80 * k, nag + 40 * k); g.scale(k, k);
    rysujNaPlotnie(g, o, fPng);
    g.restore();
    const b = await new Promise(r => cv.toBlob(r, 'image/png'));
    cv.width = cv.height = 0;
    return b;
  }
  function rysujNaPlotnie(g, o, f){
    o.forEach(x => {
      g.setLineDash(x.dash || []);
      if (x.t === 'rect'){ g.fillStyle = x.fill; g.fillRect(x.x, x.y, x.w, x.h); return; }
      if (x.t === 'text'){
        g.font = `${x.bold ? 700 : 400} ${f * x.size}px "Sofia Sans", Helvetica, sans-serif`;
        g.textAlign = x.a === 'middle' ? 'center' : x.a === 'end' ? 'right' : 'left'; g.textBaseline = x.base === 'hanging' ? 'top' : 'alphabetic';
        if (x.tlo){ g.strokeStyle = KOL.tiul; g.lineWidth = f * 0.25; g.lineJoin = 'round'; g.strokeText(x.s, x.x, x.y); }
        g.fillStyle = x.fill; g.fillText(x.s, x.x, x.y); return;
      }
      g.beginPath(); x.pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
      if (x.t === 'poly'){ g.closePath(); g.fillStyle = x.fill; g.fill(); }
      g.strokeStyle = x.stroke; g.lineWidth = x.w * 1.2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    });
    g.setLineDash([]);
  }

  /* PDF: A4 pionowo, układ w skali, opis i lista elementów (pdf-lib, Helvetica z polskimi znakami) */
  const PL = {'ą': 0x81, 'ć': 0x83, 'ę': 0x88, 'ł': 0x89, 'ń': 0x8A, 'ś': 0x8B, 'ź': 0x8C, 'ż': 0x8D, 'Ą': 0x8E, 'Ć': 0x8F, 'Ę': 0x90, 'Ł': 0x98, 'Ń': 0x9A, 'Ś': 0x9B, 'Ź': 0x9C, 'Ż': 0x9D};
  const PL_BAZA = {'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ś': 's', 'ź': 'z', 'ż': 'z', 'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z'};
  const WINANSI = {'€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '×': 0xD7, '°': 0xB0};
  const ROZNICE = [0x81, 'aogonek', 0x83, 'cacute', 0x88, 'eogonek', 'lslash', 'nacute', 'sacute', 'zacute', 'zdotaccent', 'Aogonek', 'Cacute', 'Eogonek', 0x98, 'Lslash', 0x9A, 'Nacute', 'Sacute', 'Zacute', 'Zdotaccent'];
  const kod = ch => PL[ch] ?? WINANSI[ch] ?? ((c => (c >= 32 && c <= 126) || (c >= 0xA0 && c <= 0xFF) ? c : 63)(ch.charCodeAt(0)));
  const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

  async function zrobPdf(){
    if (!lista.length) return null;
    {
      const L = await FS.pdfLib();
      const u = ust(), P = pas(u), dl0 = widokDl() - 160;
      const doc = await L.PDFDocument.create();
      doc.setTitle('Układ na tkaninie'); doc.setCreator('Pracownia, Układ na tkaninie'); doc.setProducer('Pracownia'); doc.setAuthor('');
      const miary = {z: await doc.embedFont(L.StandardFonts.Helvetica), g: await doc.embedFont(L.StandardFonts.HelveticaBold)};
      const font = bz => doc.context.register(doc.context.obj({Type: 'Font', Subtype: 'Type1', BaseFont: bz, Encoding: doc.context.obj({Type: 'Encoding', BaseEncoding: 'WinAnsiEncoding', Differences: ROZNICE})}));
      const FZ = font('Helvetica'), FG = font('Helvetica-Bold');
      const PT = 72 / 25.4, A4W = 210, A4H = 297;
      const page = doc.addPage([A4W * PT, A4H * PT]);
      const kz = page.node.newFontDictionary('Helv', FZ), kg = page.node.newFontDictionary('HelvB', FG);
      const szer = (t, r, gr) => (gr ? miary.g : miary.z).widthOfTextAtSize(t.replace(/[ąćęłńśźżĄĆĘŁŃŚŹŻ]/g, z => PL_BAZA[z]).replace(/[^\x20-\x7E\xA0-\xFF]/g, 'x'), r);
      const tekst = (t, xMm, yMm, r, o2 = {}) => { // y od góry strony w mm
        const w = szer(t, r, o2.gruby), dx = o2.a === 'middle' ? -w / 2 : o2.a === 'end' ? -w : 0, c = rgb(o2.kolor || KOL.atrament);
        page.pushOperators(L.pushGraphicsState(), L.beginText(), L.setFillingRgbColor(...c), L.setFontAndSize(o2.gruby ? kg : kz, r),
          L.setTextMatrix(1, 0, 0, 1, xMm * PT + dx, (A4H - yMm) * PT), L.showText(L.PDFHexString.of(Array.from(t).map(ch => kod(ch).toString(16).padStart(2, '0')).join(''))), L.endText(), L.popGraphicsState());
      };
      const M = 12;
      page.pushOperators(L.setFillingRgbColor(...rgb(KOL.tusz)), L.rectangle(0, (A4H - 1.8) * PT, A4W * PT, 1.8 * PT), L.fill());
      tekst('Układ na tkaninie', M, M + 8, 20, {gruby: true, kolor: KOL.fuksja});
      podsumowanie(u).forEach((t, i) => tekst(t, M, M + 16 + i * 5.2, 9.5, {gruby: i === 2}));
      // rysunek w skali
      const gora = M + 34, wys = A4H - gora - 62, ramaW = A4W - 2 * M - 14;
      const sk = Math.min(ramaW / (P.szer + 70), wys / (dl0 + 70));
      const {o, dlW} = wszystkiePrym(u, P, 7 * 0.3528 / sk);
      void dlW;
      const ox = M + 14 + (ramaW - P.szer * sk) / 2 + 30 * sk, oy = gora + 20 * sk;
      const X = x => (ox + x * sk) * PT, Y = y => (A4H - (oy + y * sk)) * PT;
      o.forEach(x => {
        if (x.t === 'text'){ const r = 7 * x.size; tekst(x.s, ox + x.x * sk, oy + x.y * sk + (x.base === 'hanging' ? r * 0.36 : 0), r, {a: x.a, gruby: x.bold, kolor: x.fill}); return; }
        if (x.t === 'rect'){ page.pushOperators(L.pushGraphicsState(), L.setFillingRgbColor(...rgb(x.fill)), L.rectangle(X(x.x), Y(x.y + x.h), x.w * sk * PT, x.h * sk * PT), L.fill(), L.popGraphicsState()); return; }
        const ops = [L.pushGraphicsState(), L.setLineWidth(Math.max(0.3, x.w * 0.45)), L.setStrokingRgbColor(...rgb(x.stroke)), L.setDashPattern(x.dash ? x.dash.map(v => v * 0.6) : [], 0), L.setLineJoin(1), L.setLineCap(1)];
        x.pts.forEach((q, i) => ops.push((i ? L.lineTo : L.moveTo)(X(q[0]), Y(q[1]))));
        if (x.t === 'poly'){ ops.push(L.closePath(), L.setFillingRgbColor(...rgb(x.fill)), L.fillAndStroke()); } else ops.push(L.stroke());
        ops.push(L.popGraphicsState()); page.pushOperators(...ops);
      });
      // podziałka 10 cm
      const ys = A4H - 52, dl10 = 100 * sk;
      page.pushOperators(L.setStrokingRgbColor(0, 0, 0), L.setLineWidth(0.8), L.moveTo(M * PT, (A4H - ys) * PT), L.lineTo((M + dl10) * PT, (A4H - ys) * PT), L.stroke(),
        L.moveTo(M * PT, (A4H - ys + 1.5) * PT), L.lineTo(M * PT, (A4H - ys - 1.5) * PT), L.stroke(), L.moveTo((M + dl10) * PT, (A4H - ys + 1.5) * PT), L.lineTo((M + dl10) * PT, (A4H - ys - 1.5) * PT), L.stroke());
      tekst(`10 cm (skala 1:${Math.round(1 / sk)})`, M + dl10 + 3, ys + 1.2, 8);
      // lista elementów
      let y = ys + 9;
      tekst('Elementy', M, y, 9.5, {gruby: true}); y += 5;
      elementy.filter(e => !e.wylaczony).forEach(e => {
        if (y > A4H - 10) return;
        const sz = lista.filter(s => s.el === e).length;
        tekst(`${e.nr}. ${e.nazwa}: ${opisKroju(e)}, ${fmt(e.caly.w / 10)} × ${fmt(e.caly.h / 10)} cm z zapasem, na tkaninie ${sz} ${st.warstwa === 'zlozona' ? (e.naZlozeniu ? 'przy złożeniu' : 'w dwóch warstwach') : ''}`.trim(), M, y, 8.5); y += 4.3;
      });
      tekst('Pracownia. Kontury z FreeSewing 4.10.2 (MIT). Sprawdź układ na tkaninie przed krojeniem.', M, A4H - 6, 7, {kolor: KOL.atrament2});
      const bajty = await doc.save();
      return new Blob([bajty], {type: 'application/pdf'});
    }
  }
  // PNG i PDF powstają po await (fonty, pdf-lib), więc arkusz udostępniania otwiera drugie dotknięcie (ARCHITEKTURA.md, rozdział 7)
  const metaWysylki = () => ({wznow: new URL(adresStanu(), location.href).href, opis: `${opisFormy || 'Układ'}: ${fmt(spr.metry)} m`});
  // PDF w pasku, PNG w menu „Więcej formatów”. Menu zostaje otwarte, póki PNG się robi, żeby drugie dotknięcie
  // („Wyślij gotowy PNG”) trafiło w ten sam przycisk; zamyka się po wysłaniu albo po błędzie.
  const menuPng = $('tkPng').closest('details');
  const zamknijMenu = () => { if (menuPng) menuPng.open = false; };
  const poWysylce = (co, menu) => w => { if (menu) zamknijMenu(); const t = window.Aplikacje && Aplikacje.komunikat ? Aplikacje.komunikat(w, co) : ''; if (t) toast(t); };
  // skróty do aplikacji na iPadzie: pozycje menu (dawniej rząd przycisków pod wynikiem)
  if (window.Aplikacje && Aplikacje.LISTA && navigator.maxTouchPoints > 0){
    const p = $('tkMenu').querySelector('p');
    ['pliki', 'goodnotes'].forEach(id => { const a = Aplikacje.LISTA[id]; if (!a) return; const l = document.createElement('a'); l.href = a.url; l.textContent = 'Otwórz ' + a.nazwa; $('tkMenu').insertBefore(l, p); });
  }
  if (window.Aplikacje && Aplikacje.przyciskWysylki){
    Aplikacje.przyciskWysylki($('tkPng'), async () => {
      const b = await zrobPng(); if (!b){ zamknijMenu(); if (lista.length) toast('Brak pamięci na PNG. Zamknij inne karty i spróbuj jeszcze raz.'); return null; }
      return {blob: b, nazwa: nazwaPliku() + '.png', meta: metaWysylki()};
    }, {wyslij: 'Wyślij gotowy PNG', wynik: poWysylce('PNG', true), blad: e => { zamknijMenu(); console.error(e); toast('Nie udało się zrobić PNG. Spróbuj jeszcze raz.'); }});
    if (globalThis.Przenies) Przenies.kopiuj($('tkKopiuj'), () => zrobPng(), {toast: t => { zamknijMenu(); toast(t); }});
    Aplikacje.przyciskWysylki($('tkPdf'), async () => {
      const b = await zrobPdf(); if (!b) return null;
      return {blob: b, nazwa: nazwaPliku() + '.pdf', meta: metaWysylki()};
    }, {wyslij: 'Wyślij gotowy PDF', wynik: poWysylce('PDF'), blad: e => { console.error(e); toast('Nie udało się zrobić PDF. Spróbuj jeszcze raz.'); }});
  } else {
    $('tkPng').onclick = async () => { const b = await zrobPng(); if (b) wyslij(b, nazwaPliku() + '.png', 'PNG'); };
    $('tkPdf').onclick = async () => { try { const b = await zrobPdf(); if (b) await wyslij(b, nazwaPliku() + '.pdf', 'PDF'); } catch (e){ console.error(e); toast('Nie udało się zrobić PDF. Spróbuj jeszcze raz.'); } };
  }

  // przyszło z Form („Zużycie materiału” mieszka teraz tutaj): formy.html#zuzycie → uklad.html#zuzycie
  if (location.hash === '#zuzycie') $('zuzycie').hidden = false;

  // na zmianę wymiarów albo formy w innej karcie
  addEventListener('storage', e => { if (e.key === 'pracownia-formy-fs' || e.key === 'pracownia-pomiary') wczytajForme(); });
  // „Dodaj do looku”: adres tego układu (forma, tkanina), podpis z metrami policzonymi przez silnik (spr.metry)
  if (globalThis.LookDodaj && globalThis.Looki) LookDodaj.przycisk($('lookDodaj'), () => {
    if (!lista.length || !spr) return {blad: 'Najpierw wczytaj formę albo dodaj prostokąt.'};
    if (poz.some(p => p.poza)) return {blad: 'Najpierw zmieść wszystkie elementy na tkaninie: wybierz szerszą albo rozłóż ją.'};
    return Looki.odnosnik.adres('uklad', adresStanu(), `${opisFormy || 'Własne elementy'}, tkanina ${fmt(ust().szer)} cm, ${fmt(spr.metry)} m`);
  }, {toast});
  rysujProst();
  wczytajForme();
  window.__uklad = {get lista(){ return lista; }, get poz(){ return poz; }, get spr(){ return spr; }, get forma(){ return forma; }, ust, U: {sprawdz, swiat, ksztalt, nachodza, bbox, pas, pole}, przebuduj, ulozTeraz};
}

// strona Układu startuje tylko w uklad.html; Formy importują z tego modułu same funkcje
if (typeof document !== 'undefined' && document.getElementById('tkWzor')) start();
