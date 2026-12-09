// wykroj-3d.js — Wykrój 3D v1: forma z Form (FreeSewing) jako części gotowe do uszycia w 3D.
// Moduł ES obok formy-fs.js. Format opisuje ARCHITEKTURA.md (4.13a) i nota wykroj-3d-integracja.md.
//
// Użycie:
//   import * as Wykroj3D from './wykroj-3d.js'
//   const w = await Wykroj3D.zForm('penelope', wymiaryCm, {waistEase: 2})   // Wykrój 3D v1 (JSON)
//   const r = Wykroj3D.rozloz(w)                  // każda sztuka tkaniny osobno, bez „lustro”
//   Wykroj3D.rysuj2D(w, canvasAlboSvg, {zaznacz: 3})
//
// Układ: cm, y w górę, kontur = linia szycia bez zapasu, przeciwnie do wskazówek zegara, część oglądana
// od prawej strony tkaniny (z zewnątrz ubrania). Na ciele: kąt 0 = środek przodu (+Z), 90 = lewy bok
// osoby noszącej (+X), 180 = środek tyłu, 270 = prawy bok. Oś x konturu rośnie w stronę rosnącego kąta.
//
// Szwy wynikają z wiedzy o wzorze (nazwy punktów FreeSewing), nie z dopasowania geometrii.
// Zaszewki są szwami wewnątrz części: dwa ramiona zszyte od talii do czubka.

import * as FS from './formy-fs.js';

export const WERSJA = 1;
export const WZORY_3D = ['sandy', 'penelope'];
/** Dopuszczalna różnica długości zszywanych krawędzi i obwodu przypięcia (cm) */
export const TOLERANCJA = 0.2;
export const RODZAJE_SZWOW = {
  zwykly: 'szew', zaszewka: 'zaszewka', zlozenie: 'złożenie tkaniny (bez szwu)',
  zapiecie: 'zapięcie (zamknięte, gdy ubranie jest na sobie)', rozporek: 'rozporek (zamknięty, gdy stoisz)',
  marszczenie: 'marszczenie (dłuższa krawędź b wszyta w a)',
};

/* ------------------------------------------------------------------ */
/* Geometria 2D                                                        */
/* ------------------------------------------------------------------ */

const EPS_MM = 0.01;
const rowne = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < EPS_MM;
const pt = (x, y) => ({x, y});
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;
const fmt = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
const mod360 = k => ((k % 360) + 360) % 360;
const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return pt(u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x, u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y); };
function dlugoscBeziera(s){ let L = 0, prev = s.p0; for (let i = 1; i <= 32; i++){ const q = bez(s.p0, s.c1, s.c2, s.p1, i / 32); L += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; } return L; }
/** Odbicie punktu względem prostej przez a i b */
function odbij(p, a, b){
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx*dx + dy*dy;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
  const rx = a.x + t * dx, ry = a.y + t * dy;
  return pt(2 * rx - p.x, 2 * ry - p.y);
}
/** Pole ze znakiem (y w górę: dodatnie = przeciwnie do wskazówek zegara) */
export function pole(k){ let s = 0; for (let i = 0; i < k.length; i++){ const a = k[i], b = k[(i + 1) % k.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function obwodLamanej(k){ let L = 0; for (let i = 1; i < k.length; i++) L += Math.hypot(k[i][0] - k[i-1][0], k[i][1] - k[i-1][1]); return L; }

/** Odcinki ścieżki FreeSewing między dwoma punktami (w dowolnym kierunku; przy powtórzeniach najkrótszy fragment). */
function odcinkiMiedzy(sciezka, A, B, nazwaSc){
  const konce = [], odc = [];
  let start = null;
  for (const op of sciezka.ops){
    if (op.type === 'move'){ if (konce.length) break; konce.push(op.to); start = op.to; }
    else if (op.type === 'line'){ odc.push({t: 'L', p0: konce[konce.length - 1], p1: op.to}); konce.push(op.to); }
    else if (op.type === 'curve'){ odc.push({t: 'C', p0: konce[konce.length - 1], c1: op.cp1, c2: op.cp2, p1: op.to}); konce.push(op.to); }
    else if (op.type === 'close' && start && !rowne(konce[konce.length - 1], start)){ odc.push({t: 'L', p0: konce[konce.length - 1], p1: start}); konce.push(start); }
  }
  const ia = [], ib = [];
  konce.forEach((p, i) => { if (rowne(p, A)) ia.push(i); if (rowne(p, B)) ib.push(i); });
  let best = null;
  for (const i of ia) for (const j of ib) if (i !== j && (!best || Math.abs(i - j) < Math.abs(best[0] - best[1]))) best = [i, j];
  if (!best) throw new Error(`Wykrój 3D: ścieżka „${nazwaSc}” nie łączy wskazanych punktów.`);
  const [i, j] = best;
  if (i < j) return odc.slice(i, j);
  return odc.slice(j, i).reverse().map(s => s.t === 'L' ? {t: 'L', p0: s.p1, p1: s.p0} : {t: 'C', p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0});
}
/** Punkty odcinków bez punktu początkowego, z końcowym. Krzywe co ok. krokMm. */
function splaszcz(odc, krokMm){
  const out = [];
  for (const s of odc){
    if (s.t === 'L'){ out.push(s.p1); continue; }
    const n = Math.max(2, Math.ceil(dlugoscBeziera(s) / krokMm));
    for (let i = 1; i <= n; i++) out.push(i === n ? s.p1 : bez(s.p0, s.c1, s.c2, s.p1, i / n));
  }
  return out;
}

/**
 * Kontur z planu: [{p: nazwa punktu, droga: 'linia' | nazwa ścieżki | {sciezka, z, do, os}}], zamknięty.
 * Droga prowadzi od p do następnego p (z/do: nazwy w ścieżce, gdy różnią się od p, os: odbicie [A, B]).
 * Zwraca kontur w cm, y w górę, przeciwnie do wskazówek zegara, i indeksy punktów kluczowych.
 */
function konturZPlanu(plan, pkt, czesc, krokMm){
  const mm = [], klucze = {};
  plan.forEach((e, i) => {
    const nast = plan[(i + 1) % plan.length];
    if (!pkt[e.p]) throw new Error(`Wykrój 3D: brak punktu „${e.p}”.`);
    klucze[e.p] = mm.length;
    mm.push(pkt[e.p]);
    let odc;
    if (e.droga === 'linia') odc = [{t: 'L', p0: pkt[e.p], p1: pkt[nast.p]}];
    else {
      const d = typeof e.droga === 'string' ? {sciezka: e.droga} : e.droga;
      const sc = czesc.paths[d.sciezka];
      if (!sc) throw new Error(`Wykrój 3D: brak ścieżki „${d.sciezka}”.`);
      odc = odcinkiMiedzy(sc, pkt[d.z || e.p], pkt[d.do || nast.p], d.sciezka);
      if (d.os) odc = odc.map(s => s.t === 'L' ? {t: 'L', p0: odbij(s.p0, ...d.os), p1: odbij(s.p1, ...d.os)}
        : {t: 'C', p0: odbij(s.p0, ...d.os), c1: odbij(s.c1, ...d.os), c2: odbij(s.c2, ...d.os), p1: odbij(s.p1, ...d.os)});
    }
    const p = splaszcz(odc, krokMm);
    if (!rowne(p[p.length - 1], pkt[nast.p])) throw new Error(`Wykrój 3D: droga z „${e.p}” nie kończy się w „${nast.p}”.`);
    p.pop();
    mm.push(...p);
  });
  return naCm(mm.map(p => [p.x / 10, -p.y / 10]), klucze);
}
/** Porządek przeciwny do wskazówek zegara, bez powtórzonych punktów, zaokrąglenie do 0,01 cm */
function naCm(k, klucze){
  let kontur = k.map(p => [r2(p[0]), r2(p[1])]);
  if (pole(kontur) < 0){
    const n = kontur.length;
    kontur = kontur.map((_, j) => kontur[(n - j) % n]);
    for (const nz in klucze) klucze[nz] = (n - klucze[nz]) % n;
  }
  // punkty sklejone po zaokrągleniu (nie kluczowe) wypadają
  const kl = new Set(Object.values(klucze)), zostaw = [];
  kontur.forEach((p, i) => {
    const q = kontur[(i - 1 + kontur.length) % kontur.length];
    if (i > 0 && !kl.has(i) && p[0] === q[0] && p[1] === q[1]) return;
    zostaw.push(i);
  });
  if (zostaw.length !== kontur.length){
    const nowy = new Map(zostaw.map((i, j) => [i, j]));
    for (const nz in klucze) klucze[nz] = nowy.get(klucze[nz]);
    kontur = zostaw.map(i => kontur[i]);
  }
  return {kontur, klucze};
}
const fsNaCm = p => [r2(p.x / 10), r2(-p.y / 10)];

/** Krawędź po nazwach punktów kluczowych: kolejne nazwy muszą być sąsiednie (bez innego klucza po drodze). */
function krawedz(cz, nazwy){
  const n = cz.kontur.length, kl = cz._klucze;
  const idx = nazwy.map(nz => { if (kl[nz] === undefined) throw new Error(`Wykrój 3D: część „${cz.id}” nie ma punktu „${nz}”.`); return kl[nz]; });
  const zajete = new Set(Object.values(kl));
  let kier = 0;
  for (let i = 1; i < idx.length; i++){
    const a = idx[i - 1], b = idx[i];
    const wolna = d => { for (let j = (a + d + n) % n; j !== b; j = (j + d + n) % n) if (zajete.has(j)) return false; return true; };
    const dl = d => { let L = 0; for (let j = a; j !== b; j = (j + d + n) % n){ const q = cz.kontur[(j + d + n) % n], p = cz.kontur[j]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); } return L; };
    const wP = wolna(1), wT = wolna(-1);
    const d = wP && wT ? (dl(1) <= dl(-1) ? 1 : -1) : wP ? 1 : wT ? -1 : 0;
    if (!d || (kier && d !== kier)) throw new Error(`Wykrój 3D: krawędź ${nazwy.join(' → ')} w części „${cz.id}” jest niejednoznaczna.`);
    kier = d;
  }
  return {czesc: cz.id, od: idx[0], do: idx[idx.length - 1], kierunek: kier, punkty: nazwy.slice()};
}

/** Wierzchołki krawędzi {od, do, kierunek} w kolejności przejścia */
export function wierzcholkiKrawedzi(cz, k){
  const n = cz.kontur.length, d = k.kierunek === -1 ? -1 : 1, out = [cz.kontur[k.od]];
  for (let j = k.od, s = 0; j !== k.do && s <= n; s++){ j = (j + d + n) % n; out.push(cz.kontur[j]); }
  return out;
}
/** Długość krawędzi w cm (odbicie ma tę samą długość) */
export function dlugoscKrawedzi(cz, k){ return obwodLamanej(wierzcholkiKrawedzi(cz, k)); }

/* ------------------------------------------------------------------ */
/* Wiedza o wzorach                                                    */
/* ------------------------------------------------------------------ */

const PUNKTY_TALII = ['rWaist', 'dart2End', 'dart2Middle', 'dart2Start', 'dart1End', 'dart1Middle', 'dart1Start', 'lWaist'];

/** Penelope: przód (na złożeniu) i tył (para albo na złożeniu) z ich ścieżek, bez zapasu podłożenia i bez zakładki rozporka. */
function penelopeCzesc(cz, id, nazwa, krokMm, zRozporkiem){
  const P = cz.points;
  // punkty talii z rzeczywistej ścieżki „waist” (zaszewek może być 0, 1 albo 2)
  const konce = [];
  for (const op of cz.paths.waist.ops) if (op.to) konce.push(op.to);
  const talia = konce.map(p => {
    const nz = PUNKTY_TALII.find(k => P[k] && rowne(P[k], p));
    if (!nz) throw new Error('Wykrój 3D: nieznany punkt na linii talii Penelope.');
    return nz;
  });
  if (talia[0] !== 'rWaist' || talia[talia.length - 1] !== 'lWaist') throw new Error('Wykrój 3D: linia talii Penelope ma nieoczekiwany kształt.');
  const plan = [{p: 'lWaist', droga: 'linia'}];
  if (zRozporkiem) plan.push({p: 'lVent', droga: 'linia'});
  plan.push({p: 'lLeg', droga: 'linia'}, {p: 'rLeg', droga: 'sideSeam'}, {p: 'rSeat', droga: 'sideSeam'});
  talia.slice(0, -1).forEach(nz => plan.push({p: nz, droga: 'waist'}));
  const {kontur, klucze} = konturZPlanu(plan, P, cz, krokMm);
  const zaszewki = [1, 2].filter(i => talia.includes(`dart${i}Middle`));
  return {id, nazwa, kontur, _klucze: klucze, _talia: talia, _zaszewki: zaszewki};
}

function wzorPenelope(w, ust){
  const krokMm = ust.krok * 10;
  const p = w.pattern, cz = p.parts[0], o = p.settings[0].options, m = w.wymiaryMm, st = p.setStores[0];
  const cut = st.cutlist || {};
  const zamekTyl = o.zipperLocation === 'backSeam';
  const tylNaZlozeniu = !!(cut['penelope.back'] && cut['penelope.back'].cutOnFold);
  const przod = penelopeCzesc(cz['penelope.front'], 'przod', 'Przód', krokMm, false);
  const tyl = penelopeCzesc(cz['penelope.back'], 'tyl', 'Tył', krokMm, !!o.backVent);
  const czesci = [przod, tyl], szwy = [], przypiecia = [];
  const fP = cz['penelope.front'].points, fT = cz['penelope.back'].points;

  // talia bez ramion zaszewek, pary punktów w kolejności rosnącego kąta; z długości przodu i tyłu wynika kąt boku
  const odcinkiTalii = (c, rosnaco) => {
    const pary = [];
    const t = c._talia.slice().reverse(); // od lWaist do rWaist (x rośnie)
    for (let i = 0; i < t.length - 1; i++){
      const a = t[i], b = t[i + 1];
      if (/Start$/.test(a) && /Middle$/.test(b)) continue; // ramię zaszewki
      if (/Middle$/.test(a)) continue;
      pary.push([a, b]);
    }
    return rosnaco ? pary : pary.reverse().map(([a, b]) => [b, a]);
  };
  const dlTalii = c => odcinkiTalii(c, true).reduce((s, pr) => s + dlugoscKrawedzi(c, krawedz(c, pr)), 0);
  const Lp = dlTalii(przod), Lt = dlTalii(tyl), bok = 180 * Lp / (Lp + Lt);

  // układ na ciele
  przod.uklad = {strona: 'przod', wysokosc: 'talia', ponizej: 0, kat: 0, zakres: [0, r2(bok)], punkt: fsNaCm(fP.lWaist)};
  tyl.uklad = {strona: 'tyl', wysokosc: 'talia', ponizej: 0, kat: 180, zakres: [180, r2(360 - bok)], punkt: fsNaCm(fT.lWaist)};
  przod.lustro = true; przod.os_lustra = [fsNaCm(fP.lWaist), fsNaCm(fP.lLeg)]; przod.kat_lustra = 0;
  tyl.lustro = true; tyl.os_lustra = [fsNaCm(fT.lWaist), fsNaCm(fT.lLeg)]; tyl.kat_lustra = 180;
  przod.nitka = [fsNaCm(fP.grainlineTop), fsNaCm(fP.grainlineBottom)];
  tyl.nitka = [fsNaCm(fT.grainlineTop), fsNaCm(fT.grainlineBottom)];
  przod.krojenie = '1× z tkaniny, na złożeniu';
  tyl.krojenie = tylNaZlozeniu ? '1× z tkaniny, na złożeniu' : '2× z tkaniny (lewy i prawy)';
  przod.warstwy = tyl.warstwy = 1;

  let nr = 0;
  const szew = (nazwa, rodzaj, a, b, wlasnyNr) => { const s = {nr: rodzaj === 'zlozenie' ? null : (wlasnyNr || ++nr), nazwa, rodzaj, a, b}; szwy.push(s); return s; };
  const L = (k, lustro) => lustro ? {...k, lustro: true} : k;
  const bokPrzod = ['rLeg', 'rSeat', 'rWaist'];
  // przód rysowany = lewa połowa przodu, tył rysowany = prawa połowa tyłu (oglądane z zewnątrz)
  szew(o.zipperLocation === 'sideSeam' ? 'Szew boczny lewy z zamkiem' : 'Szew boczny lewy', 'zwykly',
    krawedz(przod, bokPrzod), L(krawedz(tyl, bokPrzod), true));
  szew('Szew boczny prawy', 'zwykly', L(krawedz(przod, bokPrzod), true), krawedz(tyl, bokPrzod));
  szew('Złożenie przodu', 'zlozenie', krawedz(przod, ['lWaist', 'lLeg']), L(krawedz(przod, ['lWaist', 'lLeg']), true));
  if (tylNaZlozeniu) szew('Złożenie tyłu', 'zlozenie', krawedz(tyl, ['lWaist', 'lLeg']), L(krawedz(tyl, ['lWaist', 'lLeg']), true));
  else if (o.backVent){
    szew(zamekTyl ? 'Szew środkowy tyłu z zamkiem' : 'Szew środkowy tyłu', 'zwykly', krawedz(tyl, ['lWaist', 'lVent']), L(krawedz(tyl, ['lWaist', 'lVent']), true));
    szew('Rozporek', 'rozporek', krawedz(tyl, ['lVent', 'lLeg']), L(krawedz(tyl, ['lVent', 'lLeg']), true));
  } else szew(zamekTyl ? 'Szew środkowy tyłu z zamkiem' : 'Szew środkowy tyłu', 'zwykly', krawedz(tyl, ['lWaist', 'lLeg']), L(krawedz(tyl, ['lWaist', 'lLeg']), true));
  // zaszewki: ramię od talii do czubka zszyte z drugim ramieniem
  for (const [c, nzw] of [[przod, 'przodu'], [tyl, 'tyłu']]) for (const lustro of [false, true]) for (const i of c._zaszewki){
    const strona = (c === przod) !== lustro ? 'lewa' : 'prawa';
    const nazwaZ = c._zaszewki.length > 1 ? `Zaszewka ${nzw} ${strona}, ${i === 1 ? 'bliżej środka' : 'bliżej boku'}` : `Zaszewka ${nzw} ${strona}`;
    szew(nazwaZ, 'zaszewka', L(krawedz(c, [`dart${i}Start`, `dart${i}Middle`]), lustro), L(krawedz(c, [`dart${i}End`, `dart${i}Middle`]), lustro));
  }

  // ćwiartki talii w kolejności kąta, od miejsca zapięcia
  const cwiartki = [
    {c: tyl, lustro: false, zakres: tyl.uklad.zakres}, {c: przod, lustro: true, zakres: [360 - przod.uklad.zakres[1], 360]},
    {c: przod, lustro: false, zakres: [360, 360 + przod.uklad.zakres[1]]}, {c: tyl, lustro: true, zakres: [360 + 360 - tyl.uklad.zakres[1], 540]},
  ];
  const otwarcie = zamekTyl ? 180 : r2(bok);
  cwiartki.forEach(q => { q.od = mod360(q.zakres[0] - otwarcie); });
  cwiartki.sort((a, b) => a.od - b.od);
  const odcinki = []; // [{c, lustro, para: [nazwa, nazwa], dl}] w kolejności kąta
  for (const q of cwiartki) for (const pr of odcinkiTalii(q.c, !q.lustro)) odcinki.push({c: q.c, lustro: q.lustro, para: pr, dl: dlugoscKrawedzi(q.c, krawedz(q.c, pr))});
  const sumaTalii = odcinki.reduce((s, x) => s + x.dl, 0);
  const strona = q => (q.c === przod) !== q.lustro ? 'lewy' : 'prawy';
  const nazwaCw = q => `${q.c === przod ? 'przód' : 'tył'} ${strona(q)}`;

  const obwod = {wymiar: r3(m.waist / 10), luz: r3(m.waist * o.waistEase / 10)}; // z wymiaru i opcji, nie z wyniku FreeSewing
  if (o.waistband && cz['penelope.waistband'] && !cz['penelope.waistband'].hidden){
    const pp = cz['penelope.waistband'].points;
    const dlPol = Math.abs(pp.BL.y - pp.TL.y) / 10, H = Math.abs(pp.TR.x - pp.TL.x) / 10 / 2, Lb = 2 * dlPol;
    // dolna krawędź paska dzielona jak talia spódnicy (różnicę FreeSewing rozkładam proporcjonalnie)
    const skala = Lb / sumaTalii, kontur = [[0, 0]], klucze = {d0: 0};
    let x = 0;
    odcinki.forEach((s, i) => { x += s.dl * skala; if (i < odcinki.length - 1){ klucze['d' + (i + 1)] = kontur.length; kontur.push([r2(x), 0]); } });
    const M = odcinki.length;
    klucze['d' + M] = kontur.length; kontur.push([r2(Lb), 0]);
    klucze.gPrawy = kontur.length; kontur.push([r2(Lb), r2(H)]);
    klucze.gLewy = kontur.length; kontur.push([0, r2(H)]);
    const pasek = {id: 'pasek', nazwa: 'Pasek', kontur, _klucze: klucze, lustro: false, warstwy: 2,
      krojenie: '1× z tkaniny, na złożeniu; w 3D gotowy: złożony wzdłuż na pół i rozłożony na całą długość',
      nitka: [[r2(Lb / 4), r2(H * 0.15)], [r2(Lb / 4), r2(H * 0.85)]], // FreeSewing: nitka w poprzek paska
      uklad: {strona: 'przod', wysokosc: 'talia', ponizej: 0, kat: otwarcie, zakres: [otwarcie, otwarcie + 360], punkt: [0, 0]}};
    czesci.push(pasek);
    const nrCw = new Map();
    odcinki.forEach((s, i) => {
      const k = s.c.id + (s.lustro ? '~' : '');
      if (!nrCw.has(k)) nrCw.set(k, ++nr);
      szew(`Pasek z talią (${nazwaCw(s)})`, 'zwykly', krawedz(pasek, ['d' + i, 'd' + (i + 1)]), L(krawedz(s.c, s.para), s.lustro), nrCw.get(k));
    });
    szew(zamekTyl ? 'Zapięcie paska (środek tyłu)' : 'Zapięcie paska (lewy bok)', 'zapiecie', krawedz(pasek, ['d' + M, 'gPrawy']), krawedz(pasek, ['d0', 'gLewy']));
    przypiecia.push({...krawedz(pasek, Array.from({length: M + 1}, (_, i) => 'd' + i)), do_linii: 'talia', ponizej: 0, obwod});
  } else {
    for (const s of odcinki) przypiecia.push({...L(krawedz(s.c, s.para), s.lustro), do_linii: 'talia', ponizej: 0, obwod});
  }
  const dol = st.get('hem') / 10;
  const kontrola = {taliaSpodnicy: r3(sumaTalii)};
  if (czesci[2]) kontrola.dolPaska = r3(obwodLamanej([czesci[2].kontur[0], czesci[2].kontur[czesci[2]._klucze['d' + odcinki.length]]]));
  return {nazwa: 'Penelope, spódnica ołówkowa', czesci, szwy, przypiecia, zapasy: {dol: r2(dol)}, kontrola};
}

function wzorSandy(w, ust){
  const krokMm = ust.krok * 10;
  const p = w.pattern, cz = p.parts[0], o = p.settings[0].options, m = w.wymiaryMm, st = p.setStores[0];
  const sk = cz['sandy.skirt'], P = sk.points;
  const bezSzwu = !!o.seamlessFullCircle, N = bezSzwu ? 1 : Math.max(1, Math.round(o.panels));
  const top = st.get('topCircumference'), bottom = st.get('bottomCircumference'), spodn = st.get('skirtCircumference');
  const wb = p.settings[0].absoluteOptions.waistbandWidth; // mm, gotowa wysokość paska
  const ponizej = r3(m.waistToHips * o.waistbandPosition / 10);
  const czesci = [], szwy = [], przypiecia = [];
  let nr = 0;
  const szew = (nazwa, rodzaj, a, b, wlasnyNr, extra) => { const s = {nr: rodzaj === 'zlozenie' ? null : (wlasnyNr || ++nr), nazwa, rodzaj, a, b, ...extra}; szwy.push(s); return s; };
  const L = (k, lustro) => lustro ? {...k, lustro: true} : k;
  const marszczenie = o.gathering > 0;
  const pon = r3(ponizej + wb / 10);
  const grain = (A, B, kontur) => { // nitka wzdłuż złożenia, trochę w głąb części
    const a = fsNaCm(A), b = fsNaCm(B), dx = b[0] - a[0], dy = b[1] - a[1], Ld = Math.hypot(dx, dy);
    let nx = -dy / Ld, ny = dx / Ld; // lewa normalna; w głąb części sprawdzam środkiem konturu
    const sx = kontur.reduce((s, q) => s + q[0], 0) / kontur.length, sy = kontur.reduce((s, q) => s + q[1], 0) / kontur.length;
    if ((sx - a[0]) * nx + (sy - a[1]) * ny < 0){ nx = -nx; ny = -ny; }
    const d = Math.min(3, Ld * 0.05);
    return [[r2(a[0] + dx * 0.15 + nx * d), r2(a[1] + dy * 0.15 + ny * d)], [r2(a[0] + dx * 0.85 + nx * d), r2(a[1] + dy * 0.85 + ny * d)]];
  };

  let odcinkiTalii = []; // [{c, lustro, nazwy, dl}] w kolejności kąta od zapięcia (lewy bok, 90°)
  if (bezSzwu){
    // pełne koło bez szwu (podwójne złożenie): połowa = ćwiartka + jej odbicie przez pierwsze złożenie
    const os = [P.in2Flipped, P.ex2Flipped], pkt = {...P};
    for (const k of ['in1', 'in2', 'ex1', 'ex2']) pkt[k + 'L'] = odbij(P[k], ...os);
    const plan = [
      {p: 'in2', droga: 'seam'}, {p: 'in1', droga: 'seam'},
      {p: 'in2Flipped', droga: {sciezka: 'seam', z: 'in2Flipped', do: 'in1', os}}, {p: 'in1L', droga: {sciezka: 'seam', z: 'in1', do: 'in2', os}},
      {p: 'in2L', droga: 'linia'}, {p: 'ex2L', droga: {sciezka: 'seam', z: 'ex2', do: 'ex1', os}},
      {p: 'ex1L', droga: {sciezka: 'seam', z: 'ex1', do: 'ex2Flipped', os}}, {p: 'ex2Flipped', droga: 'seam'}, {p: 'ex1', droga: 'seam'}, {p: 'ex2', droga: 'linia'},
    ];
    const {kontur, klucze} = konturZPlanu(plan, pkt, sk, krokMm);
    const c = {id: 'spodnica', nazwa: 'Spódnica', kontur, _klucze: klucze, lustro: true, warstwy: 1,
      os_lustra: [fsNaCm(P.in2), fsNaCm(P.ex2)], kat_lustra: 90,
      krojenie: '1× z tkaniny, na podwójnym złożeniu (pełne koło bez szwu); tu połowa koła',
      nitka: grain(P.in2Flipped, P.ex2Flipped, kontur),
      uklad: {strona: 'przod', wysokosc: 'talia', ponizej: pon, kat: 0, zakres: [270, 450], punkt: fsNaCm(P.in2Flipped)}};
    czesci.push(c);
    szew('Złożenie, lewy bok', 'zlozenie', krawedz(c, ['in2', 'ex2']), L(krawedz(c, ['in2', 'ex2']), true));
    szew('Złożenie, prawy bok', 'zlozenie', krawedz(c, ['in2L', 'ex2L']), L(krawedz(c, ['in2L', 'ex2L']), true));
    // od lewego boku (90°) rośnie kąt: odbicie (tył) od in2 do in2L, potem połowa od in2L do in2
    odcinkiTalii = [
      {c, lustro: true, nazwy: ['in2', 'in1', 'in2Flipped', 'in1L', 'in2L'], opis: 'tył'},
      {c, lustro: false, nazwy: ['in2L', 'in1L', 'in2Flipped', 'in1', 'in2'], opis: 'przód'},
    ];
  } else {
    const plan = [{p: 'in2Flipped', droga: 'linia'}, {p: 'ex2Flipped', droga: 'seam'}, {p: 'ex1', droga: 'seam'},
      {p: 'ex2', droga: 'linia'}, {p: 'in2', droga: 'seam'}, {p: 'in1', droga: 'seam'}];
    const {kontur, klucze} = konturZPlanu(plan, P, sk, krokMm);
    // kliny wokół ciała: złożenie (środek klina) pod kątem 90 + 180/N + k·360/N, szwy pod 90 + k·360/N
    // (szew z zapięciem na lewym boku, jak w instrukcji Sandy: jeden szew boczny); Klin 1 to ten najbliżej środka przodu
    const katy = Array.from({length: N}, (_, k) => mod360(90 + 180 / N + k * 360 / N));
    const odSrodka = k => Math.min(katy[k], 360 - katy[k]);
    let s0 = 0; katy.forEach((_, k) => { if (odSrodka(k) < odSrodka(s0) - 1e-9) s0 = k; });
    const kliny = []; // w kolejności kąta od zapięcia (k), numer = kolejność od przodu
    for (let k = 0; k < N; k++){
      const theta = katy[k], nrK = (k - s0 + N) % N + 1;
      kliny[k] = {id: N === 1 ? 'spodnica' : `klin-${nrK}`, nazwa: N === 1 ? 'Spódnica' : `Klin ${nrK}`,
        kontur: kontur.map(q => q.slice()), _klucze: {...klucze}, lustro: true, warstwy: 1,
        os_lustra: [fsNaCm(P.in2Flipped), fsNaCm(P.ex2Flipped)], kat_lustra: r3(theta),
        krojenie: '1× z tkaniny, na złożeniu',
        nitka: grain(P.in2Flipped, P.ex2Flipped, kontur),
        uklad: {strona: stronaZKata(theta), wysokosc: 'talia', ponizej: pon, kat: r3(theta), zakres: [r3(theta), r3(theta + 180 / N)], punkt: fsNaCm(P.in2Flipped)}};
    }
    for (let j = 0; j < N; j++) czesci.push(kliny[(s0 + j) % N]);
    czesci.forEach(c => szew(`Złożenie: ${c.nazwa.toLowerCase()}`, 'zlozenie', krawedz(c, ['in2Flipped', 'ex2Flipped']), L(krawedz(c, ['in2Flipped', 'ex2Flipped']), true)));
    // rysowana połowa klina k (krawędź in2–ex2 pod kątem θk + 180/N) z odbiciem następnego klina
    for (let j = 0; j < N; j++){
      const k = (s0 + j) % N, a = kliny[k], b = kliny[(k + 1) % N];
      const katSzwu = mod360(katy[k] + 180 / N), zap = Math.abs(katSzwu - 90) < 1e-6 ? ', z zapięciem' : '';
      const nazwa = N === 1 ? 'Szew boczny lewy z zapięciem' : `Szew klinów ${a.nazwa.slice(5)} i ${b.nazwa.slice(5)} (${opisKata(katSzwu)}${zap})`;
      szew(nazwa, 'zwykly', krawedz(a, ['in2', 'ex2']), L(krawedz(b, ['in2', 'ex2']), true));
    }
    for (let k = 0; k < N; k++){
      const c = kliny[k];
      odcinkiTalii.push({c, lustro: true, nazwy: ['in2', 'in1', 'in2Flipped'], opis: N === 1 ? 'tył' : `${c.nazwa.toLowerCase()}, ${opisKata(katy[k] - 90 / N)}`});
      odcinkiTalii.push({c, lustro: false, nazwy: ['in2Flipped', 'in1', 'in2'], opis: N === 1 ? 'przód' : `${c.nazwa.toLowerCase()}, ${opisKata(katy[k] + 90 / N)}`});
    }
  }

  // pasek: gotowy (prosty złożony wzdłuż albo wyprofilowany z dwóch warstw), bez zakładki na guzik;
  // lewy koniec przy zapięciu (lewy bok, 90°), x rośnie z kątem
  const S = odcinkiTalii.length, krzywy = o.waistbandShape === 'curved' && bottom - top > 0.5;
  let pasek;
  if (krzywy){
    const kat = (bottom - top) / wb, R = top / kat, Rz = R + wb; // kąt w radianach, promienie w mm
    const a0 = -Math.PI / 2 - kat / 2, kontur = [], klucze = {};
    const luk = (r, t0, t1) => { const n = Math.max(1, Math.ceil(r * Math.abs(t1 - t0) / krokMm)); const out = []; for (let i = 0; i < n; i++){ const t = t0 + (t1 - t0) * i / n; out.push([r * Math.cos(t) / 10, r * Math.sin(t) / 10]); } return out; };
    for (let j = 0; j < S; j++){ klucze['d' + j] = kontur.length; kontur.push(...luk(Rz, a0 + kat * j / S, a0 + kat * (j + 1) / S)); }
    klucze['d' + S] = kontur.length; kontur.push([Rz * Math.cos(a0 + kat) / 10, Rz * Math.sin(a0 + kat) / 10]);
    klucze.gPrawy = kontur.length; const gora = luk(R, a0 + kat, a0); kontur.push(...gora);
    klucze.gLewy = kontur.length; kontur.push([R * Math.cos(a0) / 10, R * Math.sin(a0) / 10]);
    const n = naCm(kontur, klucze), Rs = (R + wb / 2) / 10;
    pasek = {id: 'pasek', nazwa: 'Pasek wyprofilowany', kontur: n.kontur, _klucze: n.klucze, warstwy: 2,
      krojenie: '1× z tkaniny i 1× odszycie (FreeSewing podaje 1×); w 3D bez zakładki na guzik',
      nitka: [[r2(Rs * Math.cos(a0 + kat * 0.3)), r2(Rs * Math.sin(a0 + kat * 0.3))], [r2(Rs * Math.cos(a0 + kat * 0.7)), r2(Rs * Math.sin(a0 + kat * 0.7))]],
      punkt: [r2(R * Math.cos(a0) / 10), r2(R * Math.sin(a0) / 10)]};
  } else {
    const Lb = top / 10, H = wb / 10, kontur = [], klucze = {};
    for (let j = 0; j <= S; j++){ klucze['d' + j] = kontur.length; kontur.push([r2(Lb * j / S), 0]); }
    klucze.gPrawy = kontur.length; kontur.push([r2(Lb), r2(H)]);
    klucze.gLewy = kontur.length; kontur.push([0, r2(H)]);
    pasek = {id: 'pasek', nazwa: 'Pasek', kontur, _klucze: klucze, warstwy: 2,
      krojenie: '1× z tkaniny; w 3D gotowy: złożony wzdłuż na pół, bez zakładki na guzik',
      nitka: [[r2(Lb * 0.1), r2(H / 2)], [r2(Lb * 0.9), r2(H / 2)]], punkt: [0, r2(H)]};
  }
  pasek.lustro = false;
  pasek.uklad = {strona: 'przod', wysokosc: 'talia', ponizej, kat: 90, zakres: [90, 450], punkt: pasek.punkt};
  delete pasek.punkt;
  czesci.push(pasek);
  const nrPol = [];
  odcinkiTalii.forEach((t, j) => {
    nrPol[j] = ++nr;
    szew(`Pasek z talią (${t.opis})`, marszczenie ? 'marszczenie' : 'zwykly', krawedz(pasek, ['d' + j, 'd' + (j + 1)]), L(krawedz(t.c, t.nazwy), t.lustro), nrPol[j],
      marszczenie ? {proporcja: r3(1 + o.gathering)} : {});
  });
  if (bezSzwu) szew('Szew paska (lewy bok)', 'zwykly', krawedz(pasek, ['d' + S, 'gPrawy']), krawedz(pasek, ['d0', 'gLewy']));
  else szew('Zapięcie paska (lewy bok)', 'zapiecie', krawedz(pasek, ['d' + S, 'gPrawy']), krawedz(pasek, ['d0', 'gLewy']));
  // obwód z wymiarów: pasek leży między talią (0%) a biodrami górnymi (100%), FreeSewing nie dodaje luzu
  const wymiar = (o.waistbandPosition * m.hips + (1 - o.waistbandPosition) * m.waist) / 10;
  przypiecia.push({...krawedz(pasek, ['gPrawy', 'gLewy']), do_linii: 'talia', ponizej,
    obwod: {wymiar: r3(wymiar), luz: 0, linia2: 'biodraGorne', udzial: r3(o.waistbandPosition)}});
  const fullLength = st.get('fullLength');
  return {nazwa: 'Sandy, spódnica z koła', czesci, szwy, przypiecia, zapasy: {dol: r2(fullLength * o.lengthBonus * o.hemWidth / 10)},
    kontrola: {taliaSpodnicy: r3(spodn / 10), dolPaska: r3(bottom / 10)}};
}

const STRONY = [[0, 'przod'], [90, 'lewy'], [180, 'tyl'], [270, 'prawy'], [360, 'przod']];
function stronaZKata(k){ k = mod360(k); return STRONY.reduce((b, s) => Math.abs(s[0] - k) < Math.abs(b[0] - k) ? s : b)[1]; }
function opisKata(k){
  k = mod360(k);
  const t = [[0, 'środek przodu'], [45, 'lewy przód'], [90, 'lewy bok'], [135, 'lewy tył'], [180, 'środek tyłu'], [225, 'prawy tył'], [270, 'prawy bok'], [315, 'prawy przód'], [360, 'środek przodu']];
  return t.reduce((b, s) => Math.abs(s[0] - k) < Math.abs(b[0] - k) ? s : b)[1];
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Wykrój 3D v1 z formy FreeSewing (Formy). Rysuje formę bez zapasu (linia szycia), bierze części ze ścieżek
 * draftu, dodaje szwy, zaszewki, złożenia, przypięcia i układ na ciele, sprawdza długości.
 * @param {string} id        'sandy' | 'penelope'
 * @param {object} wymiary   cm, klucze FreeSewing (jak FS.draft i PomiaryStore)
 * @param {object} [opcje]   opcje wzoru jak w Formach (procenty jako liczby, np. 10 = 10%)
 * @param {object} [ust]     {krok: 1 (cm, co ile punkt na krzywych), zapas: 1 (cm, tylko informacyjnie)}
 * @returns {Promise<object>} Wykrój 3D v1. Rzuca Error (pole .bledy, .wykroj), gdy szwy nie pasują.
 */
export async function zForm(id, wymiary, opcje = {}, ust = {}){
  if (!WZORY_3D.includes(id)) throw new Error(`Wykrój 3D v1 obsługuje tylko: ${WZORY_3D.join(', ')}.`);
  const u = {krok: Math.min(5, Math.max(0.2, +ust.krok || 1)), zapas: ust.zapas ?? 1};
  const w = await FS.draft(id, wymiary, opcje, 0);
  const wz = id === 'penelope' ? wzorPenelope(w, u) : wzorSandy(w, u);
  const wykroj = {
    wersja: WERSJA, nazwa: wz.nazwa, zrodlo: 'formy:' + id, jednostka: 'cm',
    czesci: wz.czesci.map(c => {
      const o = {id: c.id, nazwa: c.nazwa, kontur: c.kontur, nitka: c.nitka, lustro: !!c.lustro, uklad: c.uklad};
      if (c.lustro){ o.os_lustra = c.os_lustra; o.kat_lustra = c.kat_lustra; }
      o.warstwy = c.warstwy || 1; o.krojenie = c.krojenie; o.punkty = c._klucze;
      return o;
    }),
    szwy: wz.szwy,
    przypiecia: wz.przypiecia,
    zapasy: {szew: u.zapas, dol: wz.zapasy.dol},
    wymiary: w.wymiaryCm, opcje: {...opcje}, krok: u.krok,
    kontrola: wz.kontrola, ostrzezenia: w.warnings.slice(),
  };
  const s = sprawdz(wykroj);
  if (s.bledy.length) throw Object.assign(new Error('Wykrój 3D nie pasuje: ' + s.bledy.join(' ')), {bledy: s.bledy, wykroj});
  return wykroj;
}

/**
 * Sprawdzenie Wykroju 3D (też po rozloz): poprawność indeksów, kierunek konturów,
 * długości zszywanych krawędzi (TOLERANCJA) i obwody przypięć (wymiar + luz).
 * @returns {{bledy: string[], szwy: [{nr, nazwa, rodzaj, a, b, roznica}], obwody: [{linia, ponizej, dlugosc, cel, roznica}]}}
 */
export function sprawdz(W, tol = TOLERANCJA){
  const bledy = [], szwy = [], obwody = [];
  const cz = new Map(W.czesci.map(c => [c.id, c]));
  for (const c of W.czesci){
    if (!Array.isArray(c.kontur) || c.kontur.length < 3 || c.kontur.some(p => !isFinite(p[0]) || !isFinite(p[1]))) bledy.push(`Część „${c.nazwa}”: zły kontur.`);
    else if (pole(c.kontur) <= 0) bledy.push(`Część „${c.nazwa}”: kontur nie biegnie przeciwnie do wskazówek zegara.`);
    if (c.lustro && !c.os_lustra) bledy.push(`Część „${c.nazwa}”: lustro bez osi.`);
  }
  const krawedzOk = (k, gdzie) => {
    const c = cz.get(k.czesc);
    if (!c){ bledy.push(`${gdzie}: nie ma części „${k.czesc}”.`); return null; }
    const n = c.kontur.length;
    if (![k.od, k.do].every(i => Number.isInteger(i) && i >= 0 && i < n) || k.od === k.do || Math.abs(k.kierunek) !== 1){ bledy.push(`${gdzie}: zła krawędź w części „${c.nazwa}”.`); return null; }
    return dlugoscKrawedzi(c, k);
  };
  for (const s of W.szwy){
    const La = krawedzOk(s.a, `Szew „${s.nazwa}”`), Lb = krawedzOk(s.b, `Szew „${s.nazwa}”`);
    if (La === null || Lb === null) continue;
    const prop = s.rodzaj === 'marszczenie' ? (s.proporcja || 1) : 1;
    const roznica = Lb - La * prop;
    szwy.push({nr: s.nr, nazwa: s.nazwa, rodzaj: s.rodzaj, a: r3(La), b: r3(Lb), roznica: r3(roznica)});
    if (Math.abs(roznica) > tol) bledy.push(`Szew „${s.nazwa}”: krawędzie mają ${fmt(La)} i ${fmt(Lb)} cm${prop !== 1 ? ` (marszczenie ×${fmt(prop)})` : ''}, różnica ${fmt(Math.abs(roznica))} cm.`);
  }
  const grupy = new Map();
  for (const p of W.przypiecia){
    const L = krawedzOk(p, `Przypięcie do linii „${p.do_linii}”`);
    if (L === null) continue;
    const k = p.do_linii + '|' + (p.ponizej || 0);
    if (!grupy.has(k)) grupy.set(k, {linia: p.do_linii, ponizej: p.ponizej || 0, dlugosc: 0, cel: p.obwod ? p.obwod.wymiar + p.obwod.luz : null, czesci: new Set()});
    grupy.get(k).dlugosc += L;
    grupy.get(k).czesci.add(p.czesc + (p.lustro ? '~' : ''));
  }
  for (const g of grupy.values()){
    // każda przypięta sztuka tkaniny to osobno narysowana część z własną dokładnością: tolerancja na sztukę
    const tolO = tol * g.czesci.size;
    const o = {linia: g.linia, ponizej: g.ponizej, dlugosc: r3(g.dlugosc), cel: g.cel === null ? null : r3(g.cel), roznica: g.cel === null ? null : r3(g.dlugosc - g.cel), tolerancja: r3(tolO)};
    obwody.push(o);
    if (g.cel !== null && Math.abs(o.roznica) > tolO) bledy.push(`Przypięcie do linii „${g.linia}”: obwód ${fmt(g.dlugosc)} cm zamiast ${fmt(g.cel)} cm (wymiar z luzem).`);
  }
  return {bledy, szwy, obwody};
}

/**
 * Każda sztuka tkaniny osobno: części z „lustro” dostają odbicie `<id>-lustro` (kontur odbity względem os_lustra,
 * znów przeciwnie do wskazówek zegara), szwy i przypięcia z „lustro: true” wskazują odbicie (indeksy przeliczone,
 * kierunek odwrócony). Złożenia zostają szwami rodzaju „zlozenie” (generator zgrzewa je jak szew).
 * Odbicie względem poziomej osi (pełne koło bez szwu) jest dodatkowo obrócone o 180° wokół punktu odniesienia,
 * żeby i tam talia była u góry (y w górę), a x rósł z kątem. Opcja {obroc: false}: samo odbicie (podgląd 2D).
 * Wynik ma ten sam format, wszystkie części z lustro: false, i pole zrodlo {czesc, odbicie, nazwa}.
 */
export function rozloz(W, opcje = {}){
  const czesci = [], mapa = new Map();
  const zlozone = new Set(W.szwy.filter(s => s.rodzaj === 'zlozenie' && s.a.czesc === s.b.czesc && !!s.a.lustro !== !!s.b.lustro).map(s => s.a.czesc));
  const nazwaStrony = (c, zakres, odb) => {
    const sr = mod360((zakres[0] + zakres[1]) / 2);
    if (c.id === 'pasek' || !c.lustro) return c.nazwa;
    if (zlozone.has(c.id)){
      const s = Math.abs(sr) < 1 || Math.abs(sr - 360) < 1 ? 'przednia' : Math.abs(sr - 180) < 1 ? 'tylna' : sr < 180 ? 'lewa' : 'prawa';
      return `${c.nazwa}, ${s} połowa`;
    }
    return `${c.nazwa} ${sr > 0 && sr < 180 ? 'lewy' : 'prawy'}`;
  };
  for (const c of W.czesci){
    const kopia = JSON.parse(JSON.stringify(c));
    kopia.lustro = false; kopia.zrodlo = {czesc: c.id, odbicie: false, nazwa: c.nazwa};
    if (c.lustro){ kopia.nazwa = nazwaStrony(c, c.uklad.zakres, false); }
    czesci.push(kopia);
    mapa.set(c.id, {n: c.kontur.length});
    if (!c.lustro) continue;
    const [A, B] = c.os_lustra.map(p => pt(p[0], p[1])), n = c.kontur.length, K = c.kat_lustra;
    const P0 = odbij({x: c.uklad.punkt[0], y: c.uklad.punkt[1]}, A, B), P1 = odbij({x: c.uklad.punkt[0], y: c.uklad.punkt[1] + 1}, A, B);
    const obrot = opcje.obroc !== false && P1.y - P0.y < 0; // po odbiciu talia wypadłaby u dołu
    const o = pt => { let q = odbij({x: pt[0], y: pt[1]}, A, B); if (obrot) q = {x: 2 * P0.x - q.x, y: 2 * P0.y - q.y}; return [r2(q.x), r2(q.y)]; };
    const zakres = [r3(2 * K - c.uklad.zakres[1]), r3(2 * K - c.uklad.zakres[0])];
    while (zakres[0] < 0){ zakres[0] += 360; zakres[1] += 360; }
    const odb = {
      ...JSON.parse(JSON.stringify(c)), id: c.id + '-lustro', lustro: false,
      kontur: c.kontur.map((_, j) => o(c.kontur[(n - j) % n])),
      nitka: c.nitka.map(o),
      uklad: {...c.uklad, kat: r3(mod360(2 * K - c.uklad.kat)), zakres, punkt: o(c.uklad.punkt), strona: stronaZKata((zakres[0] + zakres[1]) / 2)},
      zrodlo: {czesc: c.id, odbicie: true, nazwa: c.nazwa},
    };
    odb.nazwa = nazwaStrony(c, zakres, true);
    if (c.punkty) odb.punkty = Object.fromEntries(Object.entries(c.punkty).map(([k, i]) => [k, (n - i) % n]));
    delete odb.os_lustra; delete odb.kat_lustra;
    czesci.push(odb);
  }
  const przemapuj = k => {
    if (!k.lustro) return {...k};
    const n = mapa.get(k.czesc).n, out = {...k, czesc: k.czesc + '-lustro', od: (n - k.od) % n, do: (n - k.do) % n, kierunek: -k.kierunek};
    delete out.lustro;
    return out;
  };
  return {...W, czesci, szwy: W.szwy.map(s => ({...s, a: przemapuj(s.a), b: przemapuj(s.b)})), przypiecia: W.przypiecia.map(przemapuj), rozlozony: true};
}

/* ------------------------------------------------------------------ */
/* Podgląd 2D (jak okno wykroju w CLO)                                 */
/* ------------------------------------------------------------------ */

const ATRAMENT = '#141414', ATRAMENT_2 = '#5B5B5B', BIALY = '#FFFFFF';
const ROZ = {linia: '#FF2E93', fuksja: '#D6006E', tiul: '#FFE1EF', jasny: '#FFB0D3'};
const tuszCanvas = () => (globalThis.Kolor && globalThis.Kolor.plotno) ? globalThis.Kolor.plotno() : ROZ;
const TUSZ_SVG = {linia: 'var(--plotno-linia, #FF2E93)', fuksja: 'var(--plotno-fuksja, #D6006E)', tiul: 'var(--plotno-tiul, #FFE1EF)', jasny: 'var(--plotno-jasny, #FFB0D3)'};
const PISMO = '"Sofia Sans", -apple-system, Helvetica, sans-serif';

function wnetrze(k, p){ let w = false; for (let i = 0, j = k.length - 1; i < k.length; j = i++){ const a = k[i], b = k[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w; }
function odlOdKrawedzi(k, p, pomin){ let d = Infinity; for (let i = 0; i < k.length; i++){ if (pomin && pomin.has(i)) continue; const a = k[i], b = k[(i + 1) % k.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx*dx + dy*dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); d = Math.min(d, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return d; }
/** Punkt w głębi grupy części na podpis (siatka, najdalej od krawędzi; złożenia nie są krawędzią).
    ksztalty: [{k: kontur w układzie wspólnym, pomin: Set indeksów odcinków złożenia}] → {p, d} */
function miejsceNaNazwe(ksztalty){
  const xs = ksztalty.flatMap(s => s.k.map(p => p[0])), ys = ksztalty.flatMap(s => s.k.map(p => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = null, bd = -1;
  for (let i = 1; i < 32; i++) for (let j = 1; j < 32; j++){
    const p = [x0 + (x1 - x0) * i / 32, y0 + (y1 - y0) * j / 32];
    if (!ksztalty.some(s => wnetrze(s.k, p))) continue;
    const d = Math.min(...ksztalty.map(s => odlOdKrawedzi(s.k, p, s.pomin)));
    if (d > bd){ bd = d; best = p; }
  }
  return {p: best || [(x0 + x1) / 2, (y0 + y1) / 2], d: Math.max(0, bd)};
}
/** Indeksy odcinków konturu (i → i+1) leżących na krawędzi k */
function odcinkiKrawedzi(cz, k){
  const n = cz.kontur.length, d = k.kierunek === -1 ? -1 : 1, out = new Set();
  for (let j = k.od, s = 0; j !== k.do && s <= n; s++){ const nj = (j + d + n) % n; out.add(d === 1 ? j : nj); j = nj; }
  return out;
}
/** Punkt w połowie długości krawędzi i normalna do środka części */
function srodekKrawedzi(c, k){
  const v = wierzcholkiKrawedzi(c, k), L = obwodLamanej(v);
  let acc = 0;
  for (let i = 1; i < v.length; i++){
    const a = v[i - 1], b = v[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + l >= L / 2 || i === v.length - 1){
      const t = l ? (L / 2 - acc) / l : 0, dx = (b[0] - a[0]) / (l || 1), dy = (b[1] - a[1]) / (l || 1);
      const s = k.kierunek === -1 ? -1 : 1; // w porządku konturu (CCW) wnętrze jest po lewej
      return {p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], n: [-dy * s, dx * s], L};
    }
    acc += l;
  }
  return {p: v[0], n: [0, 0], L: 0};
}

/**
 * Podgląd części na białym płótnie: kontury, numery szwów (ten sam numer na obu zszywanych krawędziach),
 * złożenia linią przerywaną, kierunek nitki strzałką. Domyślnie pokazuje każdą sztukę tkaniny (rozloz).
 * @param {object} wykroj   Wykrój 3D v1 (zForm albo rozloz)
 * @param {HTMLCanvasElement|SVGSVGElement} cel
 * @param {object} [o]  {zaznacz: nr szwu | id części | lista, rozloz: true, nazwy: true, dpr}
 * @returns {{skala, czesci: [{id, x, y, w, h}], etykiety: [{nr, x, y}]}}  piksele CSS celu
 */
export function rysuj2D(wykroj, cel, o = {}){
  const W = o.rozloz === false || wykroj.rozlozony ? wykroj : rozloz(wykroj, {obroc: false});
  const zazn = new Set([].concat(o.zaznacz ?? []).map(String));
  const svg = typeof SVGSVGElement !== 'undefined' && cel instanceof SVGSVGElement;
  const dpr = svg ? 1 : (o.dpr || (cel.clientWidth ? cel.width / cel.clientWidth : 1));
  const szer = svg ? (cel.viewBox.baseVal && cel.viewBox.baseVal.width) || cel.clientWidth || 800 : cel.width / dpr;
  const wys = svg ? (cel.viewBox.baseVal && cel.viewBox.baseVal.height) || cel.clientHeight || 600 : cel.height / dpr;

  // grupy: część i jej odbicie; para (bez złożenia) odsunięta o 4 cm
  const zl = new Set(W.szwy.filter(s => s.rodzaj === 'zlozenie').flatMap(s => [s.a.czesc + '|' + s.b.czesc, s.b.czesc + '|' + s.a.czesc]));
  const grupy = [], wg = new Map();
  for (const c of W.czesci){
    const zr = c.zrodlo ? c.zrodlo.czesc : c.id;
    let g = wg.get(zr); if (!g){ g = {czesci: []}; wg.set(zr, g); grupy.push(g); }
    g.czesci.push({c, dx: 0, dy: 0});
  }
  for (const g of grupy){
    if (g.czesci.length !== 2) continue;
    const [a, b] = g.czesci;
    if (zl.has(a.c.id + '|' + b.c.id)) continue;
    const sa = a.c.kontur.reduce((s, p) => s + p[0], 0) / a.c.kontur.length, sb = b.c.kontur.reduce((s, p) => s + p[0], 0) / b.c.kontur.length;
    b.dx = sb >= sa ? 4 : -4;
  }
  for (const g of grupy){
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of g.czesci) for (const p of e.c.kontur){ x0 = Math.min(x0, p[0] + e.dx); x1 = Math.max(x1, p[0] + e.dx); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    Object.assign(g, {x0, y0, w: x1 - x0, h: y1 - y0});
  }
  // rzędy: najlepsza skala dla 1..n rzędów
  const marg = 16, odstep = 6; // px, cm
  let plan = null;
  for (let r = 1; r <= grupy.length; r++){
    const rzedy = [[]], cel1 = grupy.reduce((s, g) => s + g.w, 0) / r;
    let sz = 0;
    for (const g of grupy){ if (sz > 0 && sz + g.w / 2 > cel1 && rzedy.length < r){ rzedy.push([]); sz = 0; } rzedy[rzedy.length - 1].push(g); sz += g.w + odstep; }
    const wCm = Math.max(...rzedy.map(rz => rz.reduce((s, g) => s + g.w, 0) + odstep * (rz.length - 1)));
    const hCm = rzedy.reduce((s, rz) => s + Math.max(...rz.map(g => g.h)), 0) + odstep * (rzedy.length - 1);
    const sk = Math.min((szer - 2 * marg) / wCm, (wys - 2 * marg) / hCm);
    if (!plan || sk > plan.sk) plan = {sk, rzedy, wCm, hCm};
  }
  const sk = plan.sk;
  let y = marg + (wys - 2 * marg - plan.hCm * sk) / 2;
  for (const rz of plan.rzedy){
    const hR = Math.max(...rz.map(g => g.h)), wR = rz.reduce((s, g) => s + g.w, 0) + odstep * (rz.length - 1);
    let x = marg + (szer - 2 * marg - wR * sk) / 2;
    for (const g of rz){ g.px = x; g.py = y + (hR - g.h) * sk / 2; x += (g.w + odstep) * sk; }
    y += (hR + odstep) * sk;
  }
  const poz = new Map();
  for (const g of grupy) for (const e of g.czesci) poz.set(e.c.id, {c: e.c, X: p => g.px + (p[0] + e.dx - g.x0) * sk, Y: p => g.py + (g.y0 + g.h - p[1]) * sk});
  const XY = (id, p) => { const q = poz.get(id); return [q.X(p), q.Y(p)]; };

  // prymitywy
  const rys = [];
  const czZazn = id => zazn.has(id) || zazn.has(String((W.czesci.find(c => c.id === id) || {}).zrodlo && W.czesci.find(c => c.id === id).zrodlo.czesc));
  for (const c of W.czesci) rys.push({t: 'poly', p: c.kontur.map(q => XY(c.id, q)), fill: czZazn(c.id) ? 'tiul' : 'bialy', stroke: 'atrament', w: 1.5});
  const etykiety = [], dlaNr = new Map();
  for (const s of W.szwy){
    const wyroz = zazn.size && (zazn.has(String(s.nr)) || zazn.has(s.nazwa));
    for (const k of [s.a, s.b]){
      const c = poz.get(k.czesc).c, v = wierzcholkiKrawedzi(c, k).map(q => XY(c.id, q));
      if (s.rodzaj === 'zlozenie'){ rys.push({t: 'line', p: v, stroke: 'bialy', w: 3}, {t: 'line', p: v, stroke: 'atrament2', w: 1.5, dash: [6, 5]}); continue; }
      rys.push({t: 'line', p: v, stroke: zazn.size && !wyroz ? 'jasny' : 'linia', w: wyroz ? 5 : 3});
      // numer raz na krawędź części (odcinki jednego szwu dzielą numer)
      const m = srodekKrawedzi(c, k), klucz = s.nr + '|' + k.czesc;
      if (!dlaNr.has(klucz) || dlaNr.get(klucz).L < m.L) dlaNr.set(klucz, {...m, c, nr: s.nr, wyroz});
    }
  }
  for (const e of dlaNr.values()){
    const [px, py] = XY(e.c.id, e.p), nx = e.n[0], ny = -e.n[1], d = 13;
    rys.push({t: 'text', x: px + nx * d, y: py + ny * d, s: String(e.nr), size: e.wyroz ? 17 : 15, bold: true, fill: 'fuksja', halo: true});
    etykiety.push({nr: e.nr, x: px + nx * d, y: py + ny * d});
  }
  for (const c of W.czesci){
    // przy złożeniu wystarczy jedna strzałka nitki (na części rysowanej), para ma ją na obu sztukach
    const odbicieZlozenia = c.zrodlo && c.zrodlo.odbicie && zl.has(c.id + '|' + c.zrodlo.czesc);
    if (c.nitka && !odbicieZlozenia){
      const [a, b] = c.nitka.map(q => XY(c.id, q)), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 12){
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, gr = 6, sz = 3.5;
        rys.push({t: 'line', p: [a, b], stroke: 'atrament2', w: 1.5});
        for (const [q, s] of [[a, 1], [b, -1]]) rys.push({t: 'line', p: [[q[0] + s * ux * gr - uy * sz, q[1] + s * uy * gr + ux * sz], q, [q[0] + s * ux * gr + uy * sz, q[1] + s * uy * gr - ux * sz]], stroke: 'atrament2', w: 1.5});
      }
    }
  }
  if (o.nazwy !== false) for (const g of grupy){
    const razem = g.czesci.length === 2 && zl.has(g.czesci[0].c.id + '|' + g.czesci[1].c.id);
    for (const zbior of razem ? [g.czesci] : g.czesci.map(e => [e])){
      const ks = zbior.map(e => {
        const pomin = new Set();
        for (const s of W.szwy) if (s.rodzaj === 'zlozenie') for (const k of [s.a, s.b]) if (k.czesc === e.c.id) odcinkiKrawedzi(e.c, k).forEach(i => pomin.add(i));
        return {k: e.c.kontur.map(q => XY(e.c.id, q)), pomin};
      });
      const m = miejsceNaNazwe(ks), c = zbior[0].c;
      const nazwa = razem ? (c.zrodlo && c.zrodlo.nazwa) || c.nazwa : c.nazwa;
      if (m.d >= 12) rys.push({t: 'text', x: m.p[0], y: m.p[1], s: nazwa, size: 15, fill: 'atrament', halo: true});
      else { // cienka część (pasek): podpis nad nią, od lewej
        const x0 = Math.min(...ks.flatMap(s => s.k.map(q => q[0]))), y0 = Math.min(...ks.flatMap(s => s.k.map(q => q[1])));
        rys.push({t: 'text', x: x0, y: y0 - 12, s: nazwa, size: 15, fill: 'atrament', halo: true, a: 'start'});
      }
    }
  }

  // malowanie
  const t = tuszCanvas();
  const kolorC = r => ({atrament: ATRAMENT, atrament2: ATRAMENT_2, bialy: BIALY, linia: t.linia, fuksja: t.fuksja, tiul: t.tiul, jasny: t.jasny})[r];
  const kolorS = r => ({atrament: ATRAMENT, atrament2: ATRAMENT_2, bialy: BIALY, ...TUSZ_SVG})[r];
  if (svg){
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const pts = p => p.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
    const o2 = [`<rect width="${szer}" height="${wys}" fill="#FFFFFF"/>`];
    for (const e of rys){
      if (e.t === 'poly') o2.push(`<polygon points="${pts(e.p)}" style="fill:${kolorS(e.fill)};stroke:${kolorS(e.stroke)};stroke-width:${e.w};stroke-linejoin:round"/>`);
      else if (e.t === 'line') o2.push(`<polyline points="${pts(e.p)}" style="fill:none;stroke:${kolorS(e.stroke)};stroke-width:${e.w};stroke-linejoin:round;stroke-linecap:round${e.dash ? ';stroke-dasharray:' + e.dash.join(' ') : ''}"/>`);
      else o2.push(`<text x="${e.x.toFixed(1)}" y="${e.y.toFixed(1)}" text-anchor="${e.a === 'start' ? 'start' : 'middle'}" dominant-baseline="central" style="font:${e.bold ? 700 : 400} ${e.size}px ${PISMO.replace(/"/g, "'")};fill:${kolorS(e.fill)}${e.halo ? ';paint-order:stroke;stroke:#FFFFFF;stroke-width:4px;stroke-linejoin:round' : ''}">${esc(e.s)}</text>`);
    }
    if (!cel.getAttribute('viewBox')) cel.setAttribute('viewBox', `0 0 ${szer} ${wys}`);
    cel.innerHTML = o2.join('');
  } else {
    const g = cel.getContext('2d');
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = BIALY; g.fillRect(0, 0, szer, wys);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const font = e => `${e.bold ? 700 : 400} ${e.size}px ${PISMO}`;
    for (const e of rys){
      if (e.t === 'text'){
        g.font = font(e); g.textAlign = e.a === 'start' ? 'left' : 'center'; g.textBaseline = 'middle';
        if (e.halo){ g.strokeStyle = BIALY; g.lineWidth = 4; g.strokeText(e.s, e.x, e.y); }
        g.fillStyle = kolorC(e.fill); g.fillText(e.s, e.x, e.y);
        continue;
      }
      g.beginPath(); e.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
      g.setLineDash(e.dash || []);
      if (e.t === 'poly'){ g.closePath(); g.fillStyle = kolorC(e.fill); g.fill(); }
      g.strokeStyle = kolorC(e.stroke); g.lineWidth = e.w; g.stroke();
    }
    g.setLineDash([]); g.restore();
    // pismo jeszcze się nie wczytało: narysuj raz jeszcze po wczytaniu
    const f = `700 15px ${PISMO}`;
    if (!o._ponownie && globalThis.document && document.fonts && !document.fonts.check(f)) document.fonts.load(f).then(() => rysuj2D(wykroj, cel, {...o, _ponownie: true})).catch(() => {});
  }
  return {skala: sk, czesci: grupy.flatMap(g => g.czesci.map(e => { const q = e.c.kontur.map(p => XY(e.c.id, p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]); return {id: e.c.id, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)}; })), etykiety};
}

export default {WERSJA, WZORY_3D, TOLERANCJA, RODZAJE_SZWOW, zForm, sprawdz, rozloz, rysuj2D, pole, dlugoscKrawedzi, wierzcholkiKrawedzi};
