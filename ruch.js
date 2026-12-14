/* =====================================================================
   Pracownia: ruch interfejsu (window.Ruch). Plan: ../pracownia-plany/redesign/motion-plan.md
   Klasyczny skrypt, bez bibliotek. Same transform i opacity (WAAPI), View Transitions tam, gdzie są.
   Ograniczony ruch (prefers-reduced-motion) czytany przy każdej animacji.

   Ścieg (M1): linia etapu przeszywana od lewej, igła na czubku. Odsłanianie przeciwnym
   przesunięciem dwóch warstw (okno w prawo, nitka w lewo), więc działa dla każdej z 6 linii etapów
   (.etap-1 … .etap-6 z kontraktu: ciągła, kreskowana, kropkowana, podwójna, krótka kreska, gruba).
     <div class="scieg etap-N" data-postep="0..1"></div>   odcinek (przygotuj() dokłada okno, nitkę, igłę)
     <div class="pasek-etapow" data-postep="0..6"> 6 × .scieg.etap-N </div>   pasek postępu looku, jedna igła
   Karb (M2): <span class="karb"> w kontenerze z position:relative; stan w --karb-x (CSS przesuwa go sprężyną).

   API (funkcje z ruchem zwracają Promise po końcu ruchu; stan końcowy jest ustawiony zawsze,
   także po przerwaniu nowym wywołaniem). Arkusz.malo / animuj / szyj / karb delegują tutaj.
     malo()                                  true przy ograniczonym ruchu
     T, K                                    czasy (ms) i krzywe z tokenów --t-* / --k-* (NAZWY), inaczej z planu
     animuj(el, klatki, opcje) → Animation   WAAPI z will-change na czas ruchu; ograniczony ruch: samo krycie 120 ms
     przygotuj(el)                           .scieg albo .pasek-etapow gotowe do szycia
     ustaw(el, u)                            bez ruchu: .scieg u∈[0,1], .pasek-etapow u∈[0,6] (liczba etapów)
     szyj(el, {od, doK, ms, opoznienie})     od = 0, doK: data-postep albo całość, ms = 320
     razDziennie(nazwa) → bool               true przy pierwszym wywołaniu dnia (klucz pracownia-ruch-<nazwa>-dzien)
     startScieg(paski, {nazwa, odstep})      paski looków na starcie raz dziennie (pracownia-ruch-scieg-dzien), co 60 ms → Promise<bool szyło>
     karb(kontener) | karb(karbAlboKontener, cel, {natychmiast}) | karb(kontener, {cel, karb})   pod zaznaczonym dzieckiem albo celem
     etapZaliczony({pasek, od, doK, karb, cel, etykieta, klasa})   jedyny mocny moment (ok. 1,3 s)
     otworzLook(wiersz, pokaz, {widok, miniatura, nazwa})          lista → widok looku (View Transitions)
     wrocDoListy(pokaz, {widok, wiersz, miniatura, nazwa})          widok looku → lista
     otworzArkusz(arkusz, tlo?); zamknijArkusz(arkusz, tlo?, wynik?)  dialog.arkusz-modal albo div z zasłoną
     postep(przycisk, {etap}) → {ustaw(u), nieokreslony(), koniec(), przerwij()}   ścieg w kapsule eksportu
     podbij(el)                              licznik 1 → 1,2 → 1 (Teczka)
   Bez ruchu z założenia: płótna i rysik, wszystko za palcem, długie listy, Projektor,
   liczby z pieniędzmi i wymiarami. Tego modułu tam nie wołamy.
   ===================================================================== */
(function (g) {
  'use strict';
  var doc = g.document;
  var PRZEDROSTEK = 'pracownia-ruch-';   // klucz: pracownia-ruch-<nazwa>-dzien = 'RRRR-MM-DD'

  // ---------- ograniczony ruch ----------
  var mq = null;
  try { mq = g.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) {}
  function malo() { return !!(mq && mq.matches); }

  // ---------- tokeny ----------
  // Nazwy tokenów CSS (do podmiany na nazwy z kontraktu fundamentu). Brak tokenu = stała z planu.
  var NAZWY = {
    dotyk: '--t-dotyk', szybki: '--t-szybki', sredni: '--t-sredni', panel: '--t-panel', scieg: '--t-scieg',
    wyjscie: '--k-wyjscie', ruch: '--k-ruch', zejscie: '--k-zejscie', sciegK: '--k-scieg',
    sprezyna: '--k-sprezyna', sprezynaZywa: '--k-sprezyna-zywa'
  };
  var STALE_T = { dotyk: 100, szybki: 160, sredni: 240, panel: 360, scieg: 320 };
  var STALE_K = {
    wyjscie: 'cubic-bezier(0.25, 1, 0.5, 1)',
    ruch: 'cubic-bezier(0.65, 0, 0.35, 1)',
    zejscie: 'cubic-bezier(0.32, 0, 0.67, 0)',
    sciegK: 'linear',
    sprezyna: 'linear(0, 0.045, 0.153, 0.289, 0.43, 0.563, 0.68, 0.778, 0.855, 0.914, 0.957, 0.986, 1.005, 1.016, 1.021, 1.023, 1.022, 1.019, 1.016, 1.013, 1.01, 1.007, 1.005, 1.003, 1)',
    sprezynaZywa: 'linear(0, 0.071, 0.237, 0.44, 0.64, 0.812, 0.943, 1.032, 1.083, 1.104, 1.103, 1.089, 1.069, 1.047, 1.027, 1.012, 1, 0.993, 0.99, 0.989, 0.99, 0.992, 0.994, 0.996, 1)'
  };
  // Safari < 17.2 nie zna linear(): sprężyny zastępuje krzywa z małym przerzutem
  var ZAMIENNIK = { sprezyna: 'cubic-bezier(0.34, 1.2, 0.64, 1)', sprezynaZywa: 'cubic-bezier(0.34, 1.56, 0.64, 1)' };
  var maLinear = false;
  try { maLinear = !!(g.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 0.5, 1)')); } catch (e) {}

  function token(nazwa) {
    try { return (getComputedStyle(doc.documentElement).getPropertyValue(nazwa) || '').trim(); } catch (e) { return ''; }
  }
  var T = {}, K = {};
  function wczytajTokeny() {
    Object.keys(STALE_T).forEach(function (k) {
      var v = token(NAZWY[k]), n = parseFloat(v);
      // przy ograniczonym ruchu tokeny mają 0 ms: JS sam decyduje o wersji ograniczonej, więc bierze czas z planu
      T[k] = isFinite(n) && n > 0 ? (/s$/.test(v) && !/ms$/.test(v) ? n * 1000 : n) : STALE_T[k];
    });
    Object.keys(STALE_K).forEach(function (k) {
      var v = token(NAZWY[k]);
      if (!v || (v === 'linear' && k !== 'sciegK')) v = STALE_K[k];
      if (/^linear\(/.test(v) && !maLinear) v = ZAMIENNIK[k] || 'linear';
      K[k] = v;
    });
  }
  wczytajTokeny();
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', wczytajTokeny);
  try { mq.addEventListener('change', wczytajTokeny); } catch (e) { try { mq.addListener(wczytajTokeny); } catch (e2) {} }

  // ---------- pomocnicze ----------
  var maAnimate = !!(g.Element && Element.prototype.animate);
  var biegnace = new WeakMap();   // el → [Animation]: nowe wywołanie przerywa stare

  function przerwij(el) {
    var l = biegnace.get(el);
    if (l) { l.forEach(function (a) { try { a.cancel(); } catch (e) {} }); biegnace.delete(el); }
  }
  function zapamietaj(el, a) {
    var l = biegnace.get(el);
    if (!l) { l = []; biegnace.set(el, l); }
    l.push(a);
  }
  function czekaj(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function koniecAnim(a) { return a && a.finished ? a.finished.catch(function () {}) : Promise.resolve(); }

  // el.animate z will-change na czas ruchu (to samo co Arkusz.animuj). Bez WAAPI: od razu ostatnia klatka (gdy fill).
  // Przy ograniczonym ruchu zostaje samo krycie w 120 ms (gdy klatki nie mają krycia: pojawienie 0 → 1).
  function animuj(el, klatki, opcje) {
    opcje = Object.assign({}, opcje || {});
    if (malo()) {
      var tylkoKrycie = klatki.every(function (k) { return Object.keys(k).every(function (n) { return n === 'opacity' || n === 'offset' || n === 'easing'; }); });
      if (!tylkoKrycie) {
        var kr = klatki.filter(function (k) { return k.opacity != null; });
        klatki = kr.length > 1 ? kr.map(function (k) { return { opacity: k.opacity }; }) : [{ opacity: 0 }, { opacity: 1 }];
        opcje.duration = 120; opcje.delay = 0; opcje.easing = 'linear'; opcje.iterations = 1;
      }
    }
    if (!maAnimate) {
      var ost = klatki[klatki.length - 1];
      if (opcje.fill === 'forwards' || opcje.fill === 'both') Object.keys(ost).forEach(function (k) { if (k !== 'offset') el.style[k] = ost[k]; });
      return { finished: Promise.resolve(), cancel: function () {} };
    }
    var wc = Object.keys(klatki[0]).filter(function (k) { return k === 'transform' || k === 'opacity'; }).join(', ');
    if (wc) el.style.willChange = wc;
    var a = el.animate(klatki, opcje);
    var sprzataj = function () { el.style.willChange = ''; };
    a.finished.then(sprzataj, sprzataj);
    return a;
  }
  // Animacja z fill, po której styl końcowy zostaje wpisany do style, a sama animacja znika (bez kumulacji fill).
  function animujNaStale(el, klatki, opcje, wlasciciel) {
    opcje.fill = opcje.fill || 'both';
    var a = animuj(el, klatki, opcje);
    var ost = klatki[klatki.length - 1];
    zapamietaj(wlasciciel || el, a);
    return a.finished.then(function () {
      Object.keys(ost).forEach(function (k) { if (k !== 'offset' && k !== 'easing') el.style[k] = ost[k]; });
      try { a.cancel(); } catch (e) {}
    }, function () {});
  }

  // ---------- ścieg (M1) ----------
  var SVG = 'http://www.w3.org/2000/svg';
  function igla() {
    var i = doc.createElement('i');
    i.className = 'scieg-igla';
    i.setAttribute('aria-hidden', 'true');
    return i;
  }
  function przygotujOdcinek(el) {
    if (el.querySelector(':scope > .scieg-okno')) return el;
    var okno = doc.createElement('div'); okno.className = 'scieg-okno';
    var nitka = doc.createElement('div'); nitka.className = 'scieg-nitka';
    okno.appendChild(nitka);
    el.appendChild(okno);
    if (!el.closest('.pasek-etapow') && !el.querySelector(':scope > .scieg-igla')) el.appendChild(igla());
    return el;
  }
  function przygotuj(el) {
    if (!el) return el;
    if (el.classList.contains('pasek-etapow')) {
      odcinki(el).forEach(przygotujOdcinek);
      if (!el.querySelector(':scope > .scieg-igla')) el.appendChild(igla());
      return el;
    }
    return przygotujOdcinek(el);
  }
  function odcinki(pasek) { return Array.prototype.filter.call(pasek.children, function (c) { return c.classList.contains('scieg'); }); }
  function warstwy(el) { return { okno: el.querySelector(':scope > .scieg-okno'), nitka: el.querySelector(':scope > .scieg-okno > .scieg-nitka') }; }
  var trOkno = function (u) { return 'translateX(' + ((u - 1) * 100) + '%)'; };
  var trNitka = function (u) { return 'translateX(' + ((1 - u) * 100) + '%)'; };
  var ogranicz = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  function ustawOdcinek(el, u) {
    przygotujOdcinek(el);
    var w = warstwy(el);
    przerwij(el);
    w.okno.style.transform = trOkno(u);
    w.nitka.style.transform = trNitka(u);
    el._ruchU = u;
  }
  // stan bez ruchu
  function ustaw(el, u) {
    if (!el) return;
    if (el.classList.contains('pasek-etapow')) {
      przygotuj(el);
      przerwij(el);
      var ig = el.querySelector(':scope > .scieg-igla'); if (ig) ig.style.opacity = '0';
      odcinki(el).forEach(function (s, i) { ustawOdcinek(s, ogranicz(u - i, 0, 1)); });
      el._ruchU = u;
      return;
    }
    ustawOdcinek(el, ogranicz(u, 0, 1));
  }

  // jeden odcinek od a do b w czasie ms po opóźnieniu; wynik: Promise
  function szyjOdcinek(el, a, b, ms, opoznienie) {
    var w = warstwy(el);
    var o = { duration: ms, delay: opoznienie || 0, easing: 'linear', fill: 'both' };
    el._ruchU = b;
    return Promise.all([
      animujNaStale(w.okno, [{ transform: trOkno(a) }, { transform: trOkno(b) }], Object.assign({}, o), el),
      animujNaStale(w.nitka, [{ transform: trNitka(a) }, { transform: trNitka(b) }], Object.assign({}, o), el)
    ]);
  }
  // igła z px x0 do x1 w ms, gaśnie 80 ms na końcu
  function szyjIgla(ig, x0, x1, ms, opoznienie, wlasciciel) {
    var a = animuj(ig, [
      { transform: 'translateX(' + x0 + 'px)', opacity: 1 },
      { transform: 'translateX(' + x1 + 'px)', opacity: 1, offset: ms / (ms + 80) },
      { transform: 'translateX(' + x1 + 'px)', opacity: 0 }
    ], { duration: ms + 80, delay: opoznienie || 0, easing: 'linear', fill: 'both' });
    zapamietaj(wlasciciel, a);
    return koniecAnim(a).then(function () { ig.style.opacity = '0'; try { a.cancel(); } catch (e) {} });
  }

  function szyj(el, opcje) {
    if (!el) return Promise.resolve();
    opcje = opcje || {};
    przygotuj(el);
    var pasek = el.classList.contains('pasek-etapow');
    var maks = pasek ? odcinki(el).length : 1;
    var od = opcje.od != null ? +opcje.od : 0;   // kontrakt §6: od = 0
    var dp = el.getAttribute('data-postep');
    var cel = opcje.doK != null ? +opcje.doK : opcje['do'] != null ? +opcje['do'] : dp != null && dp !== '' ? +dp : maks;
    od = ogranicz(od, 0, maks); cel = ogranicz(cel, 0, maks);
    var ms = opcje.ms != null ? opcje.ms : T.scieg;
    var opozn = opcje.opoznienie || 0;
    przerwij(el);
    if (pasek) odcinki(el).forEach(przerwij);

    // cofnięcie albo brak zmiany: od razu (plan: przy cofaniu karb jedzie, linia nie szyje wstecz)
    if (cel <= od || !maAnimate) { ustaw(el, cel); return Promise.resolve(); }

    if (malo()) {
      ustaw(el, cel);
      var a0 = animuj(el, [{ opacity: 0 }, { opacity: 1 }], { duration: T.szybki, delay: opozn, easing: 'linear', fill: 'backwards' });
      zapamietaj(el, a0);
      return koniecAnim(a0);
    }

    var ig = el.querySelector(':scope > .scieg-igla');
    var baza = el.getBoundingClientRect();
    if (!pasek) {
      var sz = baza.width;
      return Promise.all([szyjOdcinek(el, od, cel, ms, opozn), szyjIgla(ig, od * sz, cel * sz, ms, opozn, el)]);
    }
    // pasek: igła jedzie równo w pikselach, każdy odcinek szyje się, gdy igła nad nim przechodzi
    var segs = odcinki(el);
    var r = segs.map(function (s) { var b = s.getBoundingClientRect(); return { l: b.left - baza.left, w: b.width }; });
    var x = function (v) { var i = Math.min(Math.floor(v), segs.length - 1); return r[i].l + (v - i) * r[i].w; };
    var x0 = x(od), x1 = x(cel), dx = Math.max(1, x1 - x0);
    var prace = [szyjIgla(ig, x0, x1, ms, opozn, el)];
    segs.forEach(function (s, i) {
      var a = ogranicz(od - i, 0, 1), b = ogranicz(cel - i, 0, 1);
      if (a === b) { ustawOdcinek(s, b); return; }
      var start = (x(i + a) - x0) / dx * ms, czas = (x(i + b) - x(i + a)) / dx * ms;
      prace.push(szyjOdcinek(s, a, b, Math.max(1, czas), opozn + start));
    });
    el._ruchU = cel;
    return Promise.all(prace);
  }

  // ---------- raz dziennie ----------
  function dzis() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function kluczDnia(nazwa) { return PRZEDROSTEK + (nazwa || 'scieg') + '-dzien'; }
  // true przy pierwszym wywołaniu danego dnia (i zapisuje dzień); bez localStorage: true (ruch nie jest danymi)
  function razDziennie(nazwa) {
    var k = kluczDnia(nazwa), d = dzis(), byl = null;
    try { byl = localStorage.getItem(k); } catch (e) {}
    if (byl === d) return false;
    try { localStorage.setItem(k, d); } catch (e) {}
    return true;
  }
  // paski: lista .pasek-etapow z data-postep (liczba etapów 0..6). Zwraca true, gdy szyło.
  function startScieg(paski, opcje) {
    opcje = opcje || {};
    paski = Array.prototype.slice.call(paski || []);
    var szyc = razDziennie(opcje.nazwa || 'scieg') && !malo();
    var odstep = opcje.odstep != null ? opcje.odstep : 60;
    var prace = paski.map(function (p, i) {
      var v = Number(p.getAttribute('data-postep')) || 0;
      if (!szyc) { ustaw(p, v); return Promise.resolve(); }
      return szyj(p, { od: 0, doK: v, opoznienie: i * odstep });
    });
    return Promise.all(prace).then(function () { return szyc; });
  }

  // ---------- karb (M2) ----------
  // Stan karbu to zmienna --karb-x na .karb (CSS: transform translateX(var(--karb-x)) z przejściem
  // --t-sredni / --k-sprezyna). Zwykłe przesunięcie robi więc samo przejście CSS; WAAPI tylko w skoku etapu.
  var ZAZNACZONY = '[aria-current]:not([aria-current="false"]), [aria-checked="true"], [aria-selected="true"], [aria-pressed="true"]';
  function przygotujKarb(el) {
    if (!el) return el;
    var lot = el.querySelector('.karb-lot');
    if (!lot) { lot = doc.createElement('span'); lot.className = 'karb-lot'; el.insertBefore(lot, el.firstChild); }
    if (!lot.querySelector('.karb-ksztalt')) { var k = doc.createElement('span'); k.className = 'karb-ksztalt'; lot.appendChild(k); }
    if (!el.querySelector('.karb-puls')) { var p = doc.createElement('i'); p.className = 'karb-puls'; el.appendChild(p); }
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  function znajdzKarb(el) {
    if (!el) return null;
    if (el.classList.contains('karb')) return el;
    var k = el.querySelector(':scope > .karb');
    if (!k) { k = doc.createElement('span'); k.className = 'karb'; el.appendChild(k); }
    return k;
  }
  // x lewej krawędzi karbu (px względem kontenera), żeby stał pod środkiem celu
  function xKarbu(karbEl, cel) {
    if (typeof cel === 'number') return cel;
    var rodzic = karbEl.offsetParent || karbEl.parentNode;
    var rb = rodzic.getBoundingClientRect(), cb = cel.getBoundingClientRect();
    return Math.round((cb.left - rb.left + cb.width / 2 - (karbEl.offsetWidth || 8) / 2 - (rodzic.clientLeft || 0)) * 10) / 10;
  }
  function biezaceX(k) { var v = parseFloat(k.style.getPropertyValue('--karb-x')); return isFinite(v) ? v : null; }
  // ustawia --karb-x bez przejścia CSS
  function ustawX(k, x) {
    var t = k.style.transition;
    k.style.transition = 'none';
    k.style.setProperty('--karb-x', x + 'px');
    void k.offsetWidth;
    k.style.transition = t;
  }
  // karb(kontener) jak Arkusz.karb: pod zaznaczonym dzieckiem; karb(kontenerAlboKarb, cel, {natychmiast})
  // cel: element albo x w px. Pierwsze ustawienie i ograniczony ruch: bez przejścia.
  function karb(el, cel, opcje) {
    opcje = opcje || {};
    // wywołanie z Arkusz.karb: karb(kontener, {cel, karb})
    if (cel && typeof cel === 'object' && !cel.nodeType) { opcje = Object.assign({}, cel, opcje); cel = opcje.cel; if (opcje.karb && !el.classList.contains('karb')) el = opcje.karb; }
    if (!el) return Promise.resolve();
    var k = znajdzKarb(el);
    if (!k) return Promise.resolve();
    var kontener = el === k ? k.parentNode : el;
    if (cel == null) cel = kontener.querySelector(ZAZNACZONY);
    if (cel == null) return Promise.resolve();
    przygotujKarb(k);
    przerwij(k);
    var x1 = xKarbu(k, cel), x0 = biezaceX(k);
    if (x0 == null || opcje.natychmiast || malo() || x0 === x1) { ustawX(k, x1); return Promise.resolve(); }
    k.style.setProperty('--karb-x', x1 + 'px');   // przejście CSS: --t-sredni, --k-sprezyna
    return czekaj(T.sredni);
  }

  // ---------- etap zaliczony (sekcja 3 planu) ----------
  // pasek: .pasek-etapow; od/do: liczba etapów przed i po (np. 4 → 5); karb + cel: zakładka następnego etapu;
  // etykieta: nazwa etapu w zakładce, dostaje klasę `klasa` (domyślnie 'etap-teraz') i przejście krycia.
  // Dane zapisuj PRZED wywołaniem: animacja tylko pokazuje zmianę, przerwana zostawia stan końcowy.
  var trwaEtap = null;
  function etapZaliczony(o) {
    o = o || {};
    var pasek = o.pasek, k = o.karb, klasa = o.klasa || 'etap-teraz';
    var od = o.od != null ? +o.od : (pasek && pasek._ruchU) || 0;
    var cel = o.doK != null ? +o.doK : o['do'] != null ? +o['do'] : od + 1;
    if (trwaEtap) trwaEtap.przerwij();
    var przerwano = false;
    var zakonczono = function () {
      if (pasek) ustaw(pasek, cel);
      if (k) {
        przygotujKarb(k); przerwij(k);
        var ks = k.querySelector('.karb-ksztalt'), lot = k.querySelector('.karb-lot');
        [ks, lot].forEach(function (n) { przerwij(n); n.style.transform = ''; });
        var pl = k.querySelector('.karb-puls'); przerwij(pl); pl.style.opacity = '';
        k.style.transform = ''; k.style.transition = '';
        if (o.cel != null) ustawX(k, xKarbu(k, o.cel));
        k.style.opacity = '';
      }
      if (o.etykieta) o.etykieta.classList.add(klasa);
    };
    trwaEtap = {
      pasek: pasek, karb: k,
      przerwij: function () { przerwano = true; zakonczono(); },
      // ktoś z zewnątrz zmienia ten pasek albo karb: nowsze polecenie wygrywa, bez stanu końcowego etapu
      oddaj: function () {
        przerwano = true;
        if (k) { przygotujKarb(k); [k, k.querySelector('.karb-lot'), k.querySelector('.karb-ksztalt'), k.querySelector('.karb-puls')].forEach(function (n) { przerwij(n); n.style.transform = ''; n.style.opacity = ''; }); k.style.transition = ''; }
        if (o.etykieta) o.etykieta.classList.add(klasa);
      }
    };
    var moj = trwaEtap;
    var dalej = function () { return !przerwano; };
    var koniec = function () { if (trwaEtap === moj) trwaEtap = null; };

    if (!maAnimate) { zakonczono(); koniec(); return Promise.resolve(); }
    if (!k) return szyj(pasek, { od: od, doK: cel }).then(function () { if (dalej()) zakonczono(); koniec(); });

    if (malo()) {
      // odcinek cały (krycie 160 ms), karb przez krycie 120 ms, bez pierścienia
      return szyj(pasek, { od: od, doK: cel }).then(function () {
        if (!dalej() || !k) return;
        var zn = animuj(k, [{ opacity: 1 }, { opacity: 0 }], { duration: 60, fill: 'forwards' }); zapamietaj(k, zn);
        return koniecAnim(zn).then(function () {
          if (!dalej()) return;
          karb(k, o.cel, { natychmiast: true });
          var po = animuj(k, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 }); zapamietaj(k, po);
          if (o.etykieta) o.etykieta.classList.add(klasa);
          return koniecAnim(po);
        });
      }).then(function () { if (dalej()) zakonczono(); koniec(); });
    }

    przygotujKarb(k);
    var lot = k.querySelector('.karb-lot'), ksz = k.querySelector('.karb-ksztalt'), puls = k.querySelector('.karb-puls');
    var x0 = biezaceX(k); if (x0 == null) x0 = 0;
    var x1 = xKarbu(k, o.cel);
    var zgniot = 'scale(1.18, 0.78)', wyciag = 'scale(0.9, 1.12)', ladowanie = 'scale(1.22, 0.74)';

    // 0-360: ścieg dokańcza odcinek (igła gaśnie w 80 ms po dojściu: 360-440)
    return szyj(pasek, { od: od, doK: cel, ms: 360 }).then(function () {
      if (!dalej()) return;
      // 360-410: karb się zgniata
      var z = animuj(ksz, [{ transform: 'none' }, { transform: zgniot }], { duration: 50, easing: 'ease-out', fill: 'forwards' });
      zapamietaj(ksz, z);
      return koniecAnim(z);
    }).then(function () {
      if (!dalej()) return;
      // 410-710: skok; x liniowo 300 ms, y łuk 10 px (150 w górę, 150 w dół), kształt się wyciąga
      k.style.transition = 'none';
      k.style.setProperty('--karb-x', x1 + 'px');   // stan końcowy od razu, WAAPI tylko go pokazuje
      var ax = animuj(k, [{ transform: 'translateX(' + x0 + 'px)' }, { transform: 'translateX(' + x1 + 'px)' }], { duration: 300, easing: 'linear', fill: 'forwards' });
      var ay = animuj(lot, [{ transform: 'none' }, { transform: 'translateY(-10px)' }], { duration: 150, easing: K.wyjscie, fill: 'forwards' });
      var ay2 = animuj(lot, [{ transform: 'translateY(-10px)' }, { transform: 'none' }], { duration: 150, delay: 150, easing: K.zejscie, fill: 'forwards' });
      var as = animuj(ksz, [{ transform: zgniot }, { transform: wyciag }], { duration: 100, easing: 'ease-out', fill: 'forwards' });
      zapamietaj(k, ax); zapamietaj(lot, ay); zapamietaj(lot, ay2); zapamietaj(ksz, as);
      return koniecAnim(ax).then(function () {
        lot.style.transform = '';
        [ax, ay, ay2, as].forEach(function (a) { try { a.cancel(); } catch (e) {} });
        ksz.style.transform = wyciag;
      });
    }).then(function () {
      if (!dalej()) return;
      // 710-890: lądowanie: zgniot 50 ms, powrót żywą sprężyną 180 ms; nazwa etapu na róż (krycie 160 ms)
      var l1 = animuj(ksz, [{ transform: wyciag }, { transform: ladowanie }], { duration: 50, easing: 'ease-out', fill: 'forwards' });
      zapamietaj(ksz, l1);
      return koniecAnim(l1).then(function () {
        if (!dalej()) return;
        ksz.style.transform = ladowanie; try { l1.cancel(); } catch (e) {}
        var l2 = animujNaStale(ksz, [{ transform: ladowanie }, { transform: 'none' }], { duration: 180, easing: K.sprezynaZywa });
        var et = Promise.resolve();
        if (o.etykieta) {
          o.etykieta.classList.add(klasa);
          var ae = animuj(o.etykieta, [{ opacity: 0.4 }, { opacity: 1 }], { duration: T.szybki, easing: 'linear' });
          zapamietaj(o.etykieta, ae); et = koniecAnim(ae);
        }
        // 760-1260: jeden pierścień pulsu
        var ap = animuj(puls, [{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(3.2)', opacity: 0 }],
          { duration: 500, delay: 50, easing: K.wyjscie, fill: 'both' });
        zapamietaj(puls, ap);
        return Promise.all([l2, et, koniecAnim(ap).then(function () { puls.style.opacity = '0'; try { ap.cancel(); } catch (e) {} })]);
      });
    }).then(function () { if (dalej()) { ksz.style.transform = ''; zakonczono(); } k.style.transition = ''; koniec(); });
  }

  // ---------- look jako wspólny element (M3) ----------
  var maVT = typeof doc.startViewTransition === 'function';
  function nazwij(el, n) { if (el) el.style.viewTransitionName = n || ''; }
  // czasy i krzywe pseudo-elementów przejścia ustawiane z JS, więc moduł działa także bez reguł w CSS
  function strojPrzejscie(vt, msWspolny, nazwy) {
    if (!vt || !vt.ready) return;
    vt.ready.then(function () {
      if (!doc.getAnimations) return;
      doc.getAnimations().forEach(function (a) {
        var pe = a.effect && a.effect.pseudoElement;
        if (!pe || pe.indexOf('::view-transition') !== 0) return;
        var wspolny = nazwy.some(function (n) { return pe.indexOf('(' + n + ')') > 0; });
        try { a.effect.updateTiming(wspolny ? { duration: msWspolny, easing: K.ruch } : { duration: 200, easing: K.wyjscie }); } catch (e) {}
      });
    }).catch(function () {});
  }
  function przejscie(stare, pokaz, noweFn, ms, widokFn) {
    var N = ['look-miniatura', 'look-nazwa'];
    var poWejsciu = function () { return Promise.resolve(); };
    if (!maVT || malo()) {
      pokaz();
      var w = widokFn && widokFn();
      if (w && maAnimate) {
        var a = animuj(w, [{ opacity: 0 }, { opacity: 1 }], { duration: malo() ? 120 : T.szybki, easing: K.wyjscie });
        return koniecAnim(a);
      }
      return poWejsciu();
    }
    nazwij(stare[0], N[0]); nazwij(stare[1], N[1]);
    var nowe = [];
    var vt;
    try {
      vt = doc.startViewTransition(function () {
        nazwij(stare[0]); nazwij(stare[1]);
        pokaz();
        nowe = noweFn() || [];
        nazwij(nowe[0], N[0]); nazwij(nowe[1], N[1]);
      });
    } catch (e) { nazwij(stare[0]); nazwij(stare[1]); pokaz(); return poWejsciu(); }
    strojPrzejscie(vt, ms, N);
    var sprzataj = function () { nazwij(nowe[0]); nazwij(nowe[1]); nazwij(stare[0]); nazwij(stare[1]); };
    return vt.finished.then(sprzataj, sprzataj);
  }
  // wiersz: wiersz listy z miniaturą i nazwą; pokaz(): render widoku looku (synchronicznie);
  // opcje.widok(): korzeń widoku looku po renderze; w nim .pasek-etapow[data-postep] jest przeszywany po wejściu.
  function otworzLook(wiersz, pokaz, opcje) {
    opcje = opcje || {};
    var sm = opcje.miniatura || '.miniatura', sn = opcje.nazwa || '.nazwa';
    var widokFn = opcje.widok || function () { return doc.querySelector('.widok-looku'); };
    var stare = [wiersz && wiersz.querySelector(sm), wiersz && wiersz.querySelector(sn)];
    var pasek = null;
    var pokazIPrzygotuj = function () {
      pokaz();
      var w = widokFn();
      pasek = w && w.querySelector('.pasek-etapow, .scieg');
      if (pasek) ustaw(pasek, 0);   // linia czeka na przeszycie, nie leci w przejściu
    };
    var noweFn = function () { var w = widokFn(); return w ? [w.querySelector(sm), w.querySelector(sn)] : []; };
    return przejscie(stare, pokazIPrzygotuj, noweFn, T.panel, widokFn).then(function () {
      if (!pasek) return;
      var v = Number(pasek.getAttribute('data-postep')) || 0;
      if (malo()) { ustaw(pasek, v); return; }
      return szyj(pasek, { od: 0, doK: v, opoznienie: 200 });
    });
  }
  // pokaz(): render listy; opcje.wiersz(): wiersz tego samego looku po renderze listy
  function wrocDoListy(pokaz, opcje) {
    opcje = opcje || {};
    var sm = opcje.miniatura || '.miniatura', sn = opcje.nazwa || '.nazwa';
    var w = (opcje.widok || function () { return doc.querySelector('.widok-looku'); })();
    var stare = [w && w.querySelector(sm), w && w.querySelector(sn)];
    var noweFn = function () { var r = opcje.wiersz && opcje.wiersz(); return r ? [r.querySelector(sm), r.querySelector(sn)] : []; };
    var lista = function () { var r = opcje.wiersz && opcje.wiersz(); return r && (r.closest('ul, ol, section') || r); };
    return przejscie(stare, pokaz, noweFn, 320, lista);
  }

  // ---------- arkusz (Nowy look) ----------
  // dialog.arkusz-modal (kontrakt, 15.13): showModal / close, zasłona to ::backdrop. Arkusz.modal może tu delegować;
  // animacje CSS z pracownia.css (am-wejscie, am-wyjscie) zostają jako zapas bez ruch.js, WAAPI je przykrywa.
  // Inny element (div): hidden zdejmowany przy otwarciu i wracający po zamknięciu, zasłona jako osobny element `tlo`.
  function zaslona(arkusz, tlo, klatki, opcje) {
    if (tlo) return animujNaStale(tlo, klatki, opcje);
    if (arkusz.tagName !== 'DIALOG' || !maAnimate) return Promise.resolve();
    try {
      var a = arkusz.animate(klatki, Object.assign({ pseudoElement: '::backdrop' }, opcje));
      return koniecAnim(a);
    } catch (e) { return Promise.resolve(); }
  }
  function otworzArkusz(arkusz, tlo) {
    if (!arkusz) return Promise.resolve();
    var dlg = arkusz.tagName === 'DIALOG';
    przerwij(arkusz); if (tlo) przerwij(tlo);
    arkusz.classList.remove('zamyka');
    arkusz.style.animation = 'none';   // animacja CSS (am-wejscie) ustępuje WAAPI, żeby nie grały dwie naraz
    if (dlg) { if (!arkusz.open) { try { arkusz.showModal(); } catch (e) { arkusz.setAttribute('open', ''); } } }
    else arkusz.hidden = false;
    if (tlo) tlo.hidden = false;
    arkusz.style.transform = ''; arkusz.style.opacity = '';
    if (tlo) tlo.style.opacity = '';
    var zasOd = tlo ? 0 : 0, zasDo = tlo ? 0.4 : 1;   // własna zasłona: krycie 0,4; ::backdrop ma kolor --zaslona
    if (!maAnimate) return Promise.resolve();
    if (malo()) {
      return Promise.all([
        animujNaStale(arkusz, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'linear' }),
        zaslona(arkusz, tlo, [{ opacity: zasOd }, { opacity: zasDo }], { duration: 160, easing: 'linear' })
      ]);
    }
    return Promise.all([
      animujNaStale(arkusz, [{ transform: 'translateY(100vh)', opacity: 1 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 400, easing: K.sprezyna }),
      zaslona(arkusz, tlo, [{ opacity: zasOd }, { opacity: zasDo }], { duration: T.sredni, easing: K.wyjscie })
    ]).then(function () { arkusz.style.transform = ''; arkusz.style.opacity = ''; if (tlo) tlo.style.opacity = ''; });
  }
  function zamknijArkusz(arkusz, tlo, wynik) {
    if (!arkusz) return Promise.resolve();
    var dlg = arkusz.tagName === 'DIALOG';
    przerwij(arkusz); if (tlo) przerwij(tlo);
    arkusz.style.animation = 'none';
    var czysc = function () { arkusz.style.animation = ''; arkusz.style.transform = ''; arkusz.style.opacity = ''; };
    var schowaj = function () {
      if (tlo) { tlo.hidden = true; tlo.style.opacity = ''; }
      // dialog zamyka wołający (Arkusz.modal, kontrakt §6) albo `wynik` podany tutaj; do zamknięcia zostaje schowany
      if (dlg) {
        if (wynik !== undefined && arkusz.open) arkusz.close(wynik);
        if (!arkusz.open) czysc(); else arkusz.addEventListener('close', czysc, { once: true });
      } else { arkusz.hidden = true; czysc(); }
    };
    if (!maAnimate) { schowaj(); return Promise.resolve(); }
    var zasOd = tlo ? (parseFloat(getComputedStyle(tlo).opacity) || 0.4) : 1;
    var prace = malo()
      ? [animujNaStale(arkusz, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'linear' }),
         zaslona(arkusz, tlo, [{ opacity: zasOd }, { opacity: 0 }], { duration: 120, easing: 'linear', fill: 'forwards' })]
      : [animujNaStale(arkusz, [{ transform: 'translateY(0)' }, { transform: 'translateY(100vh)' }], { duration: 260, easing: K.zejscie }),
         zaslona(arkusz, tlo, [{ opacity: zasOd }, { opacity: 0 }], { duration: 260, easing: K.zejscie, fill: 'forwards' })];
    return Promise.all(prace).then(schowaj);
  }

  // ---------- postęp eksportu w kapsule ----------
  // przycisk zostaje na miejscu; pod etykietą ścieg na całą szerokość; po końcu znak zgody (200 ms)
  // aria-busy i data-gotowy zostają w rękach Aplikacje.przyciskWysylki (arkusz.js trzyma po nich menu otwarte)
  function postep(przycisk, opcje) {
    opcje = opcje || {};
    var pas = doc.createElement('span');
    pas.className = 'scieg ruch-postep etap-' + (opcje.etap || 3);
    pas.setAttribute('aria-hidden', 'true');
    var bylaPozycja = przycisk.style.position;
    if (getComputedStyle(przycisk).position === 'static') przycisk.style.position = 'relative';
    przycisk.appendChild(pas);
    przygotuj(pas);
    ustaw(pas, 0);
    var petla = null, u = 0, zgoda = null;
    var stopPetla = function () { if (petla) { petla.forEach(function (a) { try { a.cancel(); } catch (e) {} }); petla = null; } };
    var api = {
      // u ∈ [0,1]: postęp znany
      ustaw: function (v) {
        stopPetla();
        v = ogranicz(+v || 0, 0, 1);
        var bylo = u; u = v;
        if (malo()) { ustaw(pas, v); return Promise.resolve(); }
        return szyj(pas, { od: bylo, doK: v, ms: Math.max(80, (v - bylo) * T.scieg * 2) });
      },
      // postęp nieznany: maszyna szyje w kółko (bez udawania liczby); przy ograniczonym ruchu stała linia bez igły
      nieokreslony: function () {
        stopPetla();
        if (malo() || !maAnimate) { ustaw(pas, 1); return; }
        var w = warstwy(pas), ig = pas.querySelector('.scieg-igla'), sz = pas.getBoundingClientRect().width;
        var o = { duration: 1100, iterations: Infinity, easing: 'linear' };
        petla = [
          w.okno.animate([{ transform: trOkno(0) }, { transform: trOkno(1) }], o),
          w.nitka.animate([{ transform: trNitka(0) }, { transform: trNitka(1) }], o),
          ig.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(' + sz + 'px)', opacity: 1 }], o)
        ];
      },
      koniec: function () {
        stopPetla();
        var po = function () {
          zgoda = doc.createElementNS(SVG, 'svg');
          zgoda.setAttribute('class', 'ruch-zgoda'); zgoda.setAttribute('viewBox', '0 0 14 12'); zgoda.setAttribute('aria-hidden', 'true');
          var p = doc.createElementNS(SVG, 'path');
          p.setAttribute('d', 'M1 6.5l4 4L13 1.5'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
          p.setAttribute('stroke-width', '2'); p.setAttribute('pathLength', '1');
          zgoda.appendChild(p);
          przycisk.appendChild(zgoda);
          if (!maAnimate) return;
          // znak zgody „rysuje się” przez odsłanianie warstwą (przesunięcie i krycie), bez stroke-dashoffset
          var a = malo()
            ? animuj(zgoda, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 })
            : animuj(zgoda, [{ opacity: 0, transform: 'translateX(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: K.wyjscie });
          return koniecAnim(a);
        };
        var bylo = pas._ruchU || 0; u = 1;
        var szyte = malo() ? (ustaw(pas, 1), Promise.resolve()) : szyj(pas, { od: bylo, doK: 1, ms: 160 });
        return szyte.then(po).then(function () { return czekaj(700); }).then(function () {
          var a = animuj(pas, [{ opacity: 1 }, { opacity: 0 }], { duration: T.szybki, fill: 'forwards' });
          var b = zgoda ? animuj(zgoda, [{ opacity: 1 }, { opacity: 0 }], { duration: T.szybki, fill: 'forwards' }) : null;
          return Promise.all([koniecAnim(a), koniecAnim(b)]);
        }).then(api.przerwij);
      },
      przerwij: function () {
        stopPetla(); przerwij(pas);
        if (pas.parentNode) pas.parentNode.removeChild(pas);
        if (zgoda && zgoda.parentNode) zgoda.parentNode.removeChild(zgoda);
        przycisk.style.position = bylaPozycja;
      }
    };
    return api;
  }

  // ---------- licznik Teczki ----------
  function podbij(el) {
    if (!el || malo() || !maAnimate) return Promise.resolve();
    przerwij(el);
    var a = animuj(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: T.sredni, easing: 'ease-out' });
    zapamietaj(el, a);
    return koniecAnim(a);
  }

  // wejścia z zewnątrz: zmiana paska albo karbu, który właśnie gra „Etap zaliczony”, przerywa go bez nadpisania
  function oddajEtap(el) {
    if (!trwaEtap || !el) return;
    var e = trwaEtap;
    if (el === e.pasek || el === e.karb || (e.karb && el === e.karb.parentNode) || (e.pasek && e.pasek.contains && e.pasek.contains(el))) {
      trwaEtap = null; e.oddaj();
    }
  }
  function wejscie(fn) { return function (el) { oddajEtap(el); return fn.apply(null, arguments); }; }

  g.Ruch = {
    malo: malo, T: T, K: K, NAZWY: NAZWY, KLUCZ: kluczDnia('scieg'), kluczDnia: kluczDnia, wczytajTokeny: wczytajTokeny,
    animuj: animuj, przygotuj: przygotuj, ustaw: wejscie(ustaw), szyj: wejscie(szyj),
    razDziennie: razDziennie, startScieg: startScieg,
    przygotujKarb: przygotujKarb, karb: wejscie(karb), etapZaliczony: etapZaliczony,
    otworzLook: otworzLook, wrocDoListy: wrocDoListy,
    otworzArkusz: otworzArkusz, zamknijArkusz: zamknijArkusz,
    postep: postep, podbij: podbij
  };
})(window);
