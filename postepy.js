/* =====================================================================
   Pracownia — wspólny postęp (window.Postepy)
   Punkty, seria dni, odznaki i poziomy dla całej Pracowni. Jeden klucz
   w localStorage: 'pracownia-postepy'. Opis integracji: pracownia-plany/gry-integracja.md
   Użycie:
     <script src="postepy.js"></script>
     Postepy.dodaj('sylwetka', 20, 'Pobrana sylwetka')  → zapisuje punkty, dzisiejszy dzień wlicza do serii
     Postepy.dodaj('gra-kolory', 96, 'Kolor po nazwie', {'trafienia-kolory': 8}) → z licznikami do odznak
     Postepy.policz('trafienia-kolory', 8)              → licznik bez punktów (do odznak)
     Postepy.stan()                                    → {punkty, seria, poziom, nastepny, odznaki, …}
     Postepy.subscribe(fn)                             → fn(stan) po każdej zmianie, zwraca funkcję wypisania
     Postepy.wstaw(el)                                 → mały widżet: seria, poziom, ostatnia odznaka
     Postepy.synchronizuj()                            → po zmianie w planie, słowniku, wyzwaniu, lekcji ilustracji
   Postęp z innych narzędzi jest tylko czytany, nigdy zmieniany:
     plan 30 dni ('pracownia-plan30'), słownik ('pracownia-slownik-umiem'),
     wyzwania ('pracownia-wyzwania'), lekcje ilustracji ('pracownia-ilustracja-v1').
   Ich punkty liczą się na żywo z ich liczników, więc dla nich nie wołaj dodaj()
   (byłoby podwójnie). Wystarczy, że strona podpina postepy.js albo woła synchronizuj().
   ===================================================================== */
(function (g) {
  'use strict';
  const KLUCZ = 'pracownia-postepy';
  const WERSJA = 1;

  // ---- źródła zewnętrzne: tylko odczyt
  const czytaj = (k, dom) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? dom : v; } catch (e) { return dom; } };
  const ZEWNETRZNE = {
    plan30: { nazwa: 'Plan na 30 dni', za: 20, ile: () => { const z = czytaj('pracownia-plan30', {}); return z && typeof z === 'object' ? Object.keys(z).filter(k => z[k]).length : 0; } },
    slownik: { nazwa: 'Słownik mody', za: 2, ile: () => { const u = czytaj('pracownia-slownik-umiem', []); return Array.isArray(u) ? u.length : 0; } },
    wyzwania: { nazwa: 'Wyzwanie dnia', za: 15, ile: () => { const h = czytaj('pracownia-wyzwania', []); return Array.isArray(h) ? h.length : 0; } },
    ilustracja: { nazwa: 'Lekcje ilustracji', za: 20, ile: () => { const s = czytaj('pracownia-ilustracja-v1', {}); const z = s && s.zrobione; return z && typeof z === 'object' ? Object.keys(z).filter(k => z[k]).length : 0; } },
  };
  const dniWyzwan = () => { const h = czytaj('pracownia-wyzwania', []); return Array.isArray(h) ? h.map(x => x && x.data).filter(Boolean) : []; };

  // ---- poziomy (próg w punktach): etapy powstawania ubrania, bez rodzaju gramatycznego osoby
  const POZIOMY = [
    { nazwa: 'Szkic', od: 0 },
    { nazwa: 'Wykrój', od: 250 },
    { nazwa: 'Fastryga', od: 800 },
    { nazwa: 'Toile', od: 2000 },
    { nazwa: 'Przymiarka', od: 4500 },
    { nazwa: 'Kolekcja', od: 8000 },
    { nazwa: 'Pokaz', od: 13000 },
  ];

  // ---- odznaki: warunek liczony ze stanu; raz zdobyta zostaje na zawsze
  const L = (s, k) => s.liczniki[k] || 0;
  const ODZNAKI = [
    { id: 'pierwszy-krok', nazwa: 'Pierwszy krok', opis: 'Pierwsze punkty w Pracowni.', warunek: s => s.punkty > 0 },
    { id: 'pierwsza-sylwetka', nazwa: 'Pierwsza sylwetka', opis: 'Pierwsza sylwetka z generatora albo pierwsza lekcja ilustracji.', warunek: s => L(s, 'sylwetka') + s.zewnetrzne.ilustracja >= 1 },
    { id: 'pierwsza-gra', nazwa: 'Pierwsza gra', opis: 'Skończona pierwsza gra.', warunek: s => L(s, 'gry') >= 1 },
    { id: 'seria-3', nazwa: '3 dni z rzędu', opis: 'Praca w Pracowni przez trzy dni z rzędu.', warunek: s => s.najdluzszaSeria >= 3 },
    { id: 'seria-7', nazwa: '7 dni z rzędu', opis: 'Tydzień codziennej pracy.', warunek: s => s.najdluzszaSeria >= 7 },
    { id: 'seria-30', nazwa: '30 dni z rzędu', opis: 'Miesiąc bez przerwy.', warunek: s => s.najdluzszaSeria >= 30 },
    { id: 'slowka-100', nazwa: '100 haseł', opis: 'Hasła opanowane w słowniku i pary dopasowane w grze, razem 100.', warunek: s => s.zewnetrzne.slownik + L(s, 'pary-slowka') >= 100 },
    { id: 'znawczyni-tkanin', nazwa: 'Znawczyni tkanin', opis: '50 rozpoznanych tkanin.', warunek: s => L(s, 'trafienia-tkaniny') >= 50 },
    { id: 'historyczka-mody', nazwa: 'Historyczka mody', opis: '50 trafionych epok.', warunek: s => L(s, 'trafienia-epoki') >= 50 },
    { id: 'kolorystka', nazwa: 'Kolorystka', opis: '50 trafionych kolorów.', warunek: s => L(s, 'trafienia-kolory') >= 50 },
    { id: 'mistrzyni-szwu', nazwa: 'Mistrzyni szwu', opis: '30 nazwanych szwów.', warunek: s => L(s, 'trafienia-szwy') >= 30 },
    { id: 'bez-pudla', nazwa: 'Bez pudła', opis: 'Gra bez jednego błędu.', warunek: s => L(s, 'gry-bez-bledu') >= 1 },
    { id: 'wyzwania-10', nazwa: '10 wyzwań', opis: 'Dziesięć zrobionych wyzwań dnia.', warunek: s => s.zewnetrzne.wyzwania >= 10 },
    { id: 'plan-30', nazwa: 'Plan ukończony', opis: 'Wszystkie 30 dni planu.', warunek: s => s.zewnetrzne.plan30 >= 30 },
  ];

  // ---- daty
  const klucz = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const zKlucza = k => { const [r, m, d] = k.split('-').map(Number); return new Date(r, m - 1, d, 12); };

  // ---- zapis własny
  const pusty = () => ({ v: WERSJA, punkty: 0, dni: {}, liczniki: {}, wpisy: [], odznaki: {}, zew: null, najdluzsza: 0 });
  // zapis z kopii albo z innej wersji: każde pole sprowadzone do swojego typu (liczby jako liczby, słowniki jako obiekty)
  const obiekt = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const liczba = v => { const n = +v; return isFinite(n) && n > 0 ? Math.round(n) : 0; };
  const liczby = o => { const r = {}; for (const k of Object.keys(obiekt(o))) { const n = liczba(o[k]); if (n || o[k] === 0) r[String(k).slice(0, 60)] = n; } return r; };
  function wczytaj() {
    const s = czytaj(KLUCZ, null);
    if (!s || typeof s !== 'object' || Array.isArray(s)) return pusty();
    const dni = {}; for (const k of Object.keys(obiekt(s.dni))) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) dni[k] = liczba(s.dni[k]);
    const wpisy = (Array.isArray(s.wpisy) ? s.wpisy : []).filter(x => x && typeof x === 'object').slice(0, 300)
      .map(x => ({ t: liczba(x.t), d: /^\d{4}-\d{2}-\d{2}$/.test(x.d) ? x.d : '', zrodlo: String(x.zrodlo || '').slice(0, 40), punkty: liczba(x.punkty), opis: String(x.opis || '').slice(0, 120) }));
    const zew = s.zew && typeof s.zew === 'object' ? liczby(s.zew) : null;
    return { v: WERSJA, punkty: liczba(s.punkty), dni, liczniki: liczby(s.liczniki), wpisy, odznaki: liczby(s.odznaki), zew, najdluzsza: liczba(s.najdluzsza) };
  }
  let dane = wczytaj();
  function zapisz() {
    try {
      const t = JSON.stringify(dane);
      // pusty stan bez żadnej aktywności nie jest zapisywany: samo otwarcie Pracowni nie zakłada klucza (przypomnienie o kopii)
      if (localStorage.getItem(KLUCZ) == null && !dane.punkty && !Object.keys(dane.dni).length && !Object.keys(dane.liczniki).length && !Object.keys(dane.odznaki).length
        && !(dane.zew && Object.values(dane.zew).some(Boolean))) return;
      if (localStorage.getItem(KLUCZ) !== t) localStorage.setItem(KLUCZ, t);
    } catch (e) { /* tryb prywatny: postęp tylko w tej sesji */ }
  }

  // ---- seria: każdy dzień z jakąkolwiek aktywnością
  function dniAktywne() {
    const zb = new Set(Object.keys(dane.dni));
    dniWyzwan().forEach(d => zb.add(d));
    return zb;
  }
  function seria(dni) {
    const dz = new Date(); dz.setHours(12, 0, 0, 0);
    if (!dni.has(klucz(dz))) dz.setDate(dz.getDate() - 1); // dziś jeszcze jest czas
    let n = 0;
    while (dni.has(klucz(dz))) { n++; dz.setDate(dz.getDate() - 1); }
    return n;
  }
  function najdluzsza(dni) {
    const lista = [...dni].sort();
    let best = 0, cur = 0, prev = null;
    for (const k of lista) {
      const d = zKlucza(k);
      cur = prev && Math.round((d - prev) / 864e5) === 1 ? cur + 1 : 1;
      best = Math.max(best, cur); prev = d;
    }
    return best;
  }

  // ---- stan zbiorczy
  function zewnetrzne() { const o = {}; for (const k in ZEWNETRZNE) o[k] = ZEWNETRZNE[k].ile(); return o; }
  function policzStan() {
    const zew = zewnetrzne();
    let pktZew = 0; for (const k in zew) pktZew += zew[k] * ZEWNETRZNE[k].za;
    const punkty = dane.punkty + pktZew;
    const dni = dniAktywne();
    const s = {
      punkty, punktyWlasne: dane.punkty, punktyZewnetrzne: pktZew, zewnetrzne: zew,
      liczniki: Object.assign({}, dane.liczniki), dzis: dane.dni[klucz()] || 0, aktywnyDzis: dni.has(klucz()),
      seria: seria(dni), najdluzszaSeria: Math.max(najdluzsza(dni), dane.najdluzsza || 0), dni: dni.size,
    };
    let i = 0; while (i + 1 < POZIOMY.length && punkty >= POZIOMY[i + 1].od) i++;
    const nast = POZIOMY[i + 1] || null;
    s.poziom = { nr: i + 1, nazwa: POZIOMY[i].nazwa, od: POZIOMY[i].od };
    s.nastepny = nast ? { nazwa: nast.nazwa, od: nast.od, brakuje: nast.od - punkty } : null;
    s.postepPoziomu = nast ? (punkty - POZIOMY[i].od) / (nast.od - POZIOMY[i].od) : 1;
    return s;
  }
  // odznaki: dopisuje nowe do zapisu, zwraca listę nowo zdobytych
  function sprawdzOdznaki(s) {
    const nowe = [];
    for (const o of ODZNAKI) if (!dane.odznaki[o.id]) { let ok = false; try { ok = o.warunek(s); } catch (e) { /* zły warunek */ } if (ok) { dane.odznaki[o.id] = Date.now(); nowe.push(o); } }
    return nowe;
  }
  function stan() {
    const s = policzStan();
    s.odznaki = ODZNAKI.map(o => ({ id: o.id, nazwa: o.nazwa, opis: o.opis, zdobyta: dane.odznaki[o.id] || 0 }));
    // przy remisie (kilka odznak naraz) wygrywa późniejsza na liście, czyli trudniejsza
    const zdobyte = s.odznaki.map((o, i) => Object.assign({}, o, {i})).filter(o => o.zdobyta).sort((a, b) => b.zdobyta - a.zdobyta || b.i - a.i);
    s.ostatniaOdznaka = zdobyte[0] || null;
    s.wpisy = dane.wpisy.slice(0, 50);
    return s;
  }

  // ---- powiadomienia
  const sluchacze = new Set();
  let ostatnieNowe = [];
  function oglos(nowe) {
    ostatnieNowe = nowe || [];
    const s = stan(); s.noweOdznaki = ostatnieNowe;
    sluchacze.forEach(fn => { try { fn(s); } catch (e) { console.warn('Postepy: błąd słuchacza', e); } });
    return s;
  }
  function subscribe(fn) { sluchacze.add(fn); return () => sluchacze.delete(fn); }

  function zatwierdz() {
    const s = policzStan();
    dane.najdluzsza = Math.max(dane.najdluzsza || 0, s.najdluzszaSeria);
    const nowe = sprawdzOdznaki(s);
    zapisz();
    return oglos(nowe);
  }

  // ---- API zapisu
  // liczniki (opcjonalnie): {nazwa: ile}, np. {'trafienia-kolory': 8}; wszystko w jednym zapisie
  function dodaj(zrodlo, punkty, opis, liczniki) {
    zrodlo = String(zrodlo || 'inne').slice(0, 40);
    punkty = Math.max(0, Math.round(+punkty || 0));
    dane = wczytaj(); // inna karta mogła coś dopisać
    const d = klucz();
    dane.punkty += punkty;
    dane.dni[d] = (dane.dni[d] || 0) + punkty;
    dane.liczniki[zrodlo] = (dane.liczniki[zrodlo] || 0) + 1;
    if (liczniki && typeof liczniki === 'object') for (const k in liczniki) { const n = Math.round(+liczniki[k] || 0); if (n) dane.liczniki[k] = (dane.liczniki[k] || 0) + n; }
    dane.wpisy.unshift({ t: Date.now(), d, zrodlo, punkty, opis: String(opis || '').slice(0, 120) });
    dane.wpisy = dane.wpisy.slice(0, 300);
    return zatwierdz();
  }
  function policz(nazwa, n) {
    n = n == null ? 1 : Math.round(+n || 0);
    if (!n) return stan();
    dane = wczytaj();
    dane.liczniki[nazwa] = (dane.liczniki[nazwa] || 0) + n;
    return zatwierdz();
  }
  // Odczyt liczników z innych narzędzi. Wzrost od ostatniego odczytu = aktywność dziś (seria).
  // Pierwszy odczyt to tylko import: punkty się liczą, ale dzień nie.
  function synchronizuj() {
    dane = wczytaj();
    const zew = zewnetrzne();
    if (dane.zew) {
      let wzrost = false;
      for (const k in zew) if (zew[k] > (dane.zew[k] || 0)) wzrost = true;
      if (wzrost) { const d = klucz(); dane.dni[d] = dane.dni[d] || 0; }
    }
    dane.zew = zew;
    return zatwierdz();
  }
  function wyczysc() { dane = pusty(); dane.zew = zewnetrzne(); zapisz(); return oglos([]); }

  // ---- widżet na ekran startowy
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dni = n => n === 1 ? 'dzień' : 'dni';
  function stylWidzetu() {
    if (document.getElementById('postepy-styl')) return;
    const st = document.createElement('style'); st.id = 'postepy-styl';
    st.textContent = `
.postepy-w{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 14px;align-items:end;color:inherit;text-decoration:none}
.postepy-w .pw-seria{grid-row:1/3;display:grid;justify-items:start;align-self:start}
.postepy-w .pw-seria b{font:800 44px/.8 var(--szeryf);color:var(--roz-linia);font-variant-numeric:tabular-nums lining-nums}
.postepy-w .pw-seria small{font:600 var(--t-xs, 14px)/1.068 var(--bezszeryf);color:var(--atrament-2);margin-top:4px}
.postepy-w .pw-poziom{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 8px;min-width:0}
.postepy-w .pw-poziom b{font:700 20px/1 var(--waski);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.postepy-w .pw-poziom small{font:600 var(--t-xs, 14px)/1 var(--bezszeryf);color:var(--atrament-2);white-space:nowrap;font-variant-numeric:tabular-nums}
.postepy-w .pw-miarka{position:relative;display:block;height:9px;border-top:1.5px solid var(--atrament);margin-top:3px;
  background:linear-gradient(to right,var(--atrament) 1.5px,transparent 1.5px) 0 0/10% 6px repeat-x}
.postepy-w .pw-miarka i{position:absolute;left:0;top:-1.5px;height:5px;background:var(--roz-linia)}
.postepy-w .pw-odznaka{grid-column:1/-1;display:flex;align-items:center;gap:7px;margin-top:6px;font:600 var(--t-xs, 14px)/1.115 var(--bezszeryf);color:var(--atrament-2);min-width:0}
.postepy-w .pw-odznaka span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.postepy-w .pw-odznaka b{color:var(--atrament)}
.postepy-w .pw-odznaka svg{flex:none;width:22px;height:13px;fill:none;stroke:var(--roz-linia);stroke-width:1.5}
@media (hover:hover){.postepy-w:hover .pw-poziom b{color:var(--fuksja)}}`;
    document.head.appendChild(st);
  }
  const METKA = '<svg viewBox="0 0 22 13" aria-hidden="true" focusable="false"><path d="M5 1h16v11H5L1 6.5z"/><circle cx="5.5" cy="6.5" r="1.3"/></svg>';
  function wstaw(el, opcje) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return null;
    stylWidzetu();
    const href = (opcje && opcje.href) || 'gry.html';
    const rysuj = s => {
      const seriaTxt = s.seria ? (s.aktywnyDzis ? `${dni(s.seria)} z rzędu` : `${dni(s.seria)}, zrób coś dziś`) : 'zacznij serię';
      const doNast = s.nastepny ? `${s.nastepny.brakuje} pkt do następnego` : `${s.punkty} pkt`;
      const odz = s.ostatniaOdznaka ? `Odznaka: <b>${esc(s.ostatniaOdznaka.nazwa)}</b>` : 'Pierwsza odznaka za pierwsze punkty';
      el.innerHTML = `<a class="postepy-w" href="${esc(href)}" aria-label="Postęp: seria ${+s.seria || 0} ${dni(s.seria)}, poziom ${esc(s.poziom.nazwa)}, ${+s.punkty || 0} pkt. Otwórz gry">
<span class="pw-seria"><b>${+s.seria || 0}</b><small>${esc(seriaTxt)}</small></span>
<span class="pw-poziom"><b>${esc(s.poziom.nazwa)}</b><small>${esc(doNast)}</small></span>
<span class="pw-miarka" aria-hidden="true"><i style="width:${Math.round(Math.min(1, Math.max(0, s.postepPoziomu)) * 100)}%"></i></span>
<span class="pw-odznaka">${METKA}<span>${odz}</span></span></a>`;
    };
    rysuj(stan());
    const wypisz = subscribe(rysuj);
    return { odswiez: () => rysuj(stan()), usun: () => { wypisz(); el.innerHTML = ''; } };
  }

  // zmiany z innych kart (np. słownik otwarty obok)
  if (typeof addEventListener === 'function') addEventListener('storage', e => {
    if (!e.key) return;
    if (e.key === KLUCZ) { dane = wczytaj(); oglos([]); }
    else if (/^pracownia-(plan30|slownik-umiem|wyzwania|ilustracja-v1)$/.test(e.key)) synchronizuj();
  });

  g.Postepy = { dodaj, policz, stan, subscribe, wstaw, synchronizuj, wyczysc, klucz, POZIOMY, ODZNAKI, ZEWNETRZNE, KLUCZ };
  try { synchronizuj(); } catch (e) { /* bez localStorage */ }
})(typeof window !== 'undefined' ? window : globalThis);
