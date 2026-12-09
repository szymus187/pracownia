// Pracownia: szukanie w zasobach na ekranie startowym. Moduł ES, który index.html ładuje dopiero przy pierwszym
// użyciu pola szukania (import('./szukaj-zasoby.js')). Znajduje pliki Pakietu, tkaniny, szwy, hasła Słownika mody,
// obrazy Inspiracji i lekcje Ilustracji modowej, a każdy wynik to link prosto do pozycji w jej narzędziu
// (ARCHITEKTURA.md 2.4 i 4.16b). Nic nie zapisuje.
//
//   import * as Zasoby from './szukaj-zasoby.js';
//   Zasoby.wczytaj(fn)                → Promise<void>   źródła raz na stronę; fn() po każdym wczytanym (albo straconym) źródle
//   Zasoby.gotowe()                   → bool            każde źródło już wczytane albo odpadło
//   Zasoby.szukaj(tekst)              → [{id, nazwa, ile, pozycje:[{nazwa, opis, href, mini}]}]  tylko grupy z trafieniami
//   Zasoby.pokaz(el, tekst, {limit})  → liczba trafień; rysuje grupy w el (pusty tekst czyści el)
//   Zasoby.ile()                      → {pakiet: 98, …}  ile pozycji ma indeks w każdej grupie
//   Zasoby.normalizuj(tekst), Zasoby.GRUPY, Zasoby.LIMIT
//
// Szukanie: bez wielkości liter i polskich znaków, każde słowo zapytania musi być początkiem jakiegoś słowa pozycji
// („dresowka” znajduje „Dresówka”, „popel” Popelinę, „len” nie znajduje „zieleni”); słowo od 5 liter bez końcowej
// samogłoski, żeby odmiana nie gubiła trafień („tapeta” i „tapety”). Najpierw pozycje z trafieniem w nazwie, potem
// reszta, w kolejności z danych. Pola: te same, po których szuka samo narzędzie.
import { wczytajInspiracje } from './inspiracje-dnia.js';

export const GRUPY = [
  { id: 'pakiet', nazwa: 'Pakiet' },
  { id: 'tkaniny', nazwa: 'Tkaniny' },
  { id: 'szwy', nazwa: 'Szwy' },
  { id: 'slownik', nazwa: 'Słownik mody' },
  { id: 'inspiracje', nazwa: 'Inspiracje' },
  { id: 'ilustracja', nazwa: 'Ilustracja modowa' },
];
export const LIMIT = 3;             // tyle wierszy na grupę, zanim „Pokaż wszystkie N”
const CZEKAJ = 8000;                // źródło, które nie odpowie w tym czasie, odpada; reszta działa
const MB = 1024 * 1024;
// tekstury tkanin w PNG (reszta to JPG): ta sama lista co TEKST w tkaniny.html
const TEKSTURY_PNG = new Set(['tiul', 'koronka']);

export function normalizuj(t) {
  return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l').replace(/œ/g, 'oe').replace(/æ/g, 'ae');
}
const slowa = (t) => normalizuj(t).split(/[^a-z0-9]+/).filter(Boolean);
// ' słowo słowo …': początek słowa to ' ' + fragment, więc sprawdzenie to jedno indexOf
const doSzukania = (czesci) => ' ' + slowa(czesci.flat(Infinity).filter((x) => x != null).join(' ')).join(' ');
const url = (sciezka) => new URL(sciezka, import.meta.url).href;
const wielka = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

function pozycja(nazwa, opis, href, szukane, mini) {
  return { nazwa: String(nazwa), opis: String(opis || ''), href, mini: mini || null, wNazwie: doSzukania([nazwa]), wszedzie: doSzukania([nazwa, szukane]) };
}

/* ---------------- źródła: każde zwraca listę pozycji w kolejności z danych ---------------- */
async function json(sciezka) {
  const r = await fetch(url(sciezka));
  if (!r.ok) throw new Error(sciezka + ': HTTP ' + r.status);
  return r.json();
}

// Pakiet: lista zapamiętana przez pakiet.js (start pobrał ją przy wczytaniu), inaczej świeży manifest
async function zPakietu() {
  const P = window.Pakiet;
  let lista = null;
  if (P) {
    try { const s = P.stan(); if (Array.isArray(s.manifest)) lista = s.manifest; } catch (e) { /* zapis nieczytelny */ }
    if (!lista) lista = (await P.manifest()).lista;
  } else lista = await json('pakiet/pakiet.json');
  const rozmiar = (b) => (P ? P.rozmiar(b) : b >= MB ? (b / MB).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' kB');
  return (Array.isArray(lista) ? lista : []).filter((p) => p && p.id && p.plik).map((p) => {
    const roz = (String(p.plik).split('/').pop().split('.').pop() || '').toLowerCase();
    const format = /^brush(set)?$/.test(roz) ? 'pędzel' : roz.toUpperCase();
    // miniatura tylko z prawdziwego obrazu: render modelu 3D (pole „podglad”) albo sam plik, gdy to obraz do 4 MB (tapety)
    let mini = null;
    if (p.podglad) mini = { obraz: p.podglad + '?v=' + p.wersja, kwadrat: true };
    else if (/^(jpe?g|png)$/.test(roz) && p.rozmiar <= 4 * MB) mini = { obraz: p.plik + '?v=' + p.wersja, kwadrat: true };
    return pozycja(p.nazwa, format + ', ' + rozmiar(p.rozmiar) + '. ' + (p.opis || ''), 'pakiet.html#p-' + encodeURIComponent(p.id),
      [p.opis, String(p.grupa || '').replace(/-/g, ' '), roz], mini);
  });
}

async function zTkanin() {
  const d = await json('tkaniny.json');
  return ((d && d.tkaniny) || []).filter((t) => t && t.id && t.pl).map((t) => {
    const g = Array.isArray(t.gramatura) ? t.gramatura[0] + '–' + t.gramatura[1] + ' g/m²' : '';
    const opis = [t.en, t.fr].filter(Boolean).join(', ') + '. ' + [wielka(t.rodzaj), g].filter(Boolean).join(', ');
    // próbka jak w Tkaninach: kolor tkaniny i jej tekstura (tylko tam, gdzie jest zdjęcie tekstury)
    const mini = t.tekstura ? { tkanina: { kolor: /^#[0-9a-f]{3,8}$/i.test(t.kolor || '') ? t.kolor : '#ffffff',
      obraz: url('tekstury/' + t.tekstura + (TEKSTURY_PNG.has(t.tekstura) ? '.png' : '.jpg')),
      tryb: t.tekstura === 'satyna-blask' ? 'ekran' : TEKSTURY_PNG.has(t.tekstura) ? '' : 'mnoz' } } : null;
    return pozycja(t.pl, opis, 'tkaniny.html#' + encodeURIComponent(t.id), [t.en, t.fr, t.sklad, t.splot_opis, t.zastosowania], mini);
  });
}

async function zeSzwow() {
  const d = await json('szwy.json'), G = (d && d.grupy) || {};
  // rodzaj („Podwinięcia”, „Zapięcia”) przed nazwami EN i FR; „Szwy” pomijam, bo tak nazywa się cała grupa wyników
  return ((d && d.szwy) || []).filter((s) => s && s.id && s.pl).map((s) => pozycja(s.pl,
    [G[s.grupa] === 'Szwy' ? '' : G[s.grupa], [s.en, s.fr].filter(Boolean).join(', ')].filter(Boolean).join('. '),
    'szwy.html#' + encodeURIComponent(s.id), [s.en, s.fr, s.kiedy, s.tkaniny]));
}

// Słownik mody trzyma hasła w kodzie strony (tablica S: [polski, english, français, kategoria]). CSP startu nie
// pozwala go wykonać, więc wiersze są czytane wzorcem; zmiana zapisu tablicy wymaga zmiany tutaj (ARCHITEKTURA.md 8).
export function hasla(kod) {
  const a = kod.indexOf('const S = ['), b = a < 0 ? -1 : kod.indexOf('\n];', a);
  if (b < 0) return [];
  const str = "'((?:[^'\\\\\\n]|\\\\.)*)'";
  const wiersz = new RegExp('^\\[' + [str, str, str, str].join(',') + '\\],?\\s*$', 'gm');
  const bez = (t) => t.replace(/\\(.)/g, '$1');
  return [...kod.slice(a, b).matchAll(wiersz)].map((m) => [bez(m[1]), bez(m[2]), bez(m[3]), bez(m[4])]);
}
async function zeSlownika() {
  const r = await fetch(url('slownik.html'));
  if (!r.ok) throw new Error('slownik.html: HTTP ' + r.status);
  return hasla(await r.text()).map((s) => pozycja(s[0], [s[1], s[2]].filter(Boolean).join(', ') + '. ' + s[3],
    'slownik.html#haslo=' + encodeURIComponent(s[0]), [s[1], s[2]]));
}

async function zInspiracji() {
  const d = await wczytajInspiracje();
  const M = new Map(((d && d.motywy) || []).map((m) => [m.id, m.nazwa]));
  const E = new Map(((d && d.epoki) || []).map((e) => [e.id, e.nazwa]));
  return ((d && d.obrazy) || []).filter((o) => o && o.id && o.tytul).map((o) => {
    const mini = o.miniatura ? { obraz: o.miniatura, w: Number(o.mw) || 0, h: Number(o.mh) || 0 } : null;
    return pozycja(o.tytul, [o.data, o.muzeum_krotko || o.muzeum].filter(Boolean).join(', ') + (M.get(o.motyw) ? '. ' + M.get(o.motyw) : ''),
      'inspiracje.html#obraz=' + encodeURIComponent(o.id), [o.tytul_oryg, o.data, o.tworca, o.muzeum, M.get(o.motyw), E.get(o.epoka), o.slowa || []], mini);
  });
}

// lekcje: ilustracja-rysunki.js (jest w pamięci offline) wystawia window.IlustracjaRysunki.LEKCJE
function skrypt(sciezka, nazwa) {
  if (window[nazwa]) return Promise.resolve(window[nazwa]);
  return new Promise((ok, blad) => {
    const s = document.createElement('script');
    s.src = url(sciezka); s.async = true;
    s.onload = () => (window[nazwa] ? ok(window[nazwa]) : blad(new Error(sciezka + ': brak ' + nazwa)));
    s.onerror = () => blad(new Error(sciezka + ': nie wczytano'));
    document.head.appendChild(s);
  });
}
async function zIlustracji() {
  const R = await skrypt('ilustracja-rysunki.js', 'IlustracjaRysunki');
  const L = (R && R.LEKCJE) || [];
  return L.map((l, i) => pozycja(l.tytul, 'Lekcja ' + (i + 1) + ' z ' + L.length + '. ' + (l.krotko || ''),
    'ilustracja.html#lekcja-' + (i + 1), [l.krotko, (l.kroki || []).map((k) => k && k.t)]));
}

const ZRODLA = { pakiet: zPakietu, tkaniny: zTkanin, szwy: zeSzwow, slownik: zeSlownika, inspiracje: zInspiracji, ilustracja: zIlustracji };

/* ---------------- indeks: raz na stronę ---------------- */
const indeks = new Map();        // id grupy → pozycje
const sluchacze = new Set();
let ladowanie = null, zostalo = GRUPY.length;

function zCzasem(obietnica, ms) {
  return new Promise((ok, blad) => {
    const t = setTimeout(() => blad(new Error('za długo')), ms);
    obietnica.then((w) => { clearTimeout(t); ok(w); }, (e) => { clearTimeout(t); blad(e); });
  });
}
export function wczytaj(fn) {
  if (typeof fn === 'function') sluchacze.add(fn);
  if (!ladowanie) {
    ladowanie = Promise.all(GRUPY.map((g) => zCzasem(Promise.resolve().then(ZRODLA[g.id]), CZEKAJ)
      .then((pozycje) => { indeks.set(g.id, pozycje); }, (e) => { try { console.warn('Szukanie: ' + g.nazwa, e); } catch (_) { /* bez konsoli */ } })
      .then(() => { zostalo--; sluchacze.forEach((f) => { try { f(); } catch (e) { try { console.warn(e); } catch (_) { /* bez konsoli */ } } }); })))
      .then(() => {});
  }
  return ladowanie;
}
export const gotowe = () => zostalo === 0;
export function ile() { const w = {}; GRUPY.forEach((g) => { w[g.id] = (indeks.get(g.id) || []).length; }); return w; }

/* ---------------- szukanie ---------------- */
// odmiana: słowo od 5 liter traci ostatnią samogłoskę, więc „tapeta” znajduje „tapety”, a „suknia” „suknie”
export const rdzen = (s) => (s.length >= 5 && /[aeiouy]$/.test(s) ? s.slice(0, -1) : s);
function waga(p, q) {
  for (const s of q) if (p.wszedzie.indexOf(' ' + s) < 0) return 0;
  if (!q.every((s) => p.wNazwie.indexOf(' ' + s) >= 0)) return 1;
  return p.wNazwie.indexOf(' ' + q[0]) === 0 ? 3 : 2;  // nazwa zaczyna się od pierwszego słowa
}
export function szukaj(tekst) {
  const q = slowa(tekst).map(rdzen);
  if (!q.length) return [];
  const wynik = [];
  for (const g of GRUPY) {
    const lista = indeks.get(g.id);
    if (!lista) continue;
    const traf = [];
    lista.forEach((p, i) => { const w = waga(p, q); if (w) traf.push({ p, w, i }); });
    if (!traf.length) continue;
    traf.sort((a, b) => b.w - a.w || a.i - b.i);
    wynik.push({ id: g.id, nazwa: g.nazwa, ile: traf.length, pozycje: traf.map((t) => t.p) });
  }
  return wynik;
}

/* ---------------- widok: grupy pod wynikami narzędzi ---------------- */
const wiersze = new Map();       // pozycja → <a.zasob> (miniatura nie wczytuje się drugi raz przy kolejnej literze)
const rozwiniete = new Set();    // grupy po „Pokaż wszystkie”, do wyczyszczenia pola
function el(tag, klasa, tekst) { const e = document.createElement(tag); if (klasa) e.className = klasa; if (tekst != null) e.textContent = tekst; return e; }

function miniatura(m) {
  const s = el('span', 'zasob-mini');
  s.setAttribute('aria-hidden', 'true');
  if (m.tkanina) {
    const i = el('i', 'zasob-tkanina' + (m.tkanina.tryb ? ' ' + m.tkanina.tryb : ''));
    i.style.backgroundColor = m.tkanina.kolor;
    i.style.backgroundImage = 'url("' + m.tkanina.obraz + '")';
    s.appendChild(i);
    return s;
  }
  const img = new Image();
  img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
  const H = 40;
  img.height = H; img.width = m.kwadrat || !(m.w > 0 && m.h > 0) ? H : Math.max(28, Math.min(64, Math.round(H * m.w / m.h)));
  if (m.kwadrat) img.className = 'kwadrat';
  // bez sieci (obraz Inspiracji jeszcze nieobejrzany, plik z Pakietu niepobrany) wynik zostaje samym tekstem
  img.addEventListener('error', () => s.remove(), { once: true });
  img.src = m.obraz;
  s.appendChild(img);
  return s;
}
function wiersz(p) {
  let a = wiersze.get(p);
  if (a) return a;
  a = el('a', 'zasob');
  a.href = p.href;
  const t = el('span', 'zasob-tekst');
  t.append(el('b', '', p.nazwa), el('small', '', p.opis));
  a.appendChild(t);
  if (p.mini) a.appendChild(miniatura(p.mini));
  wiersze.set(p, a);
  return a;
}

let ostatni = '';
export function pokaz(cel, tekst, opcje) {
  const limit = Math.max(1, (opcje && opcje.limit) || LIMIT);
  ostatni = String(tekst || '');
  if (!slowa(ostatni).length) rozwiniete.clear();
  const grupy = szukaj(ostatni);
  const nowe = document.createDocumentFragment();
  let razem = 0;
  for (const g of grupy) {
    razem += g.ile;
    const sek = el('section', 'zasoby-grupa');
    sek.dataset.grupa = g.id;
    const h = el('h2', '', g.nazwa);
    h.id = 'zasoby-' + g.id;
    sek.setAttribute('aria-labelledby', h.id);
    const lista = el('div', 'zasoby-lista');
    // grupa o jedną pozycję dłuższa niż limit pokazuje wszystko: przycisk zamiast jednego wiersza to strata
    const wszystkie = rozwiniete.has(g.id) || g.ile <= limit + 1;
    (wszystkie ? g.pozycje : g.pozycje.slice(0, limit)).forEach((p) => lista.appendChild(wiersz(p)));
    if (!wszystkie) {
      const b = el('button', 'btn cichy mala zasoby-wiecej', 'Pokaż wszystkie ' + g.ile);
      b.type = 'button';
      b.setAttribute('aria-label', 'Pokaż wszystkie ' + g.ile + ': ' + g.nazwa);
      b.addEventListener('click', () => {
        rozwiniete.add(g.id);
        pokaz(cel, ostatni, opcje);
        const pierwszy = cel.querySelector('[data-grupa="' + g.id + '"] .zasob:nth-child(' + (limit + 1) + ')');
        if (pierwszy) pierwszy.focus();
      });
      lista.appendChild(b);
    }
    sek.append(h, lista);
    nowe.appendChild(sek);
  }
  cel.replaceChildren(nowe);
  return razem;
}
